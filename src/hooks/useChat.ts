import { useCallback, useRef, useState, useEffect } from 'react';
import { useConversationStore } from '@/contexts/ConversationContext';
import { agentService, buildPartialGenerationContext } from '@/services/agent';
import type { ResponseMode, Artifact, FileAttachment, Message } from '@/types/conversation';
import type { FileData } from '@/services/agent/types';
import { toast } from 'sonner';

const sanitizeMimeForGemini = (mime?: string) => {
  const base = (mime || '').split(';')[0].trim();
  const lower = base.toLowerCase();
  // Gemini doesn't accept application/json (and a few related types) for inlineData
  if (lower === 'application/json' || lower === 'text/json') return 'text/plain';
  if (lower === 'application/xml') return 'text/plain';
  if (lower === 'text/csv') return 'text/plain';
  if (lower === 'text/yaml' || lower === 'application/x-yaml') return 'text/plain';
  return base;
};

/**
 * Convert a File to base64 data
 */
async function fileToBase64(file: File): Promise<FileData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove the data:mime;base64, prefix
      const base64 = result.split(',')[1];
      resolve({
        data: base64,
        mimeType: sanitizeMimeForGemini(file.type) || 'application/octet-stream',
        name: file.name,
      });
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Convert FileAttachments to FileData for the agent
 * Attachments are now pre-uploaded to Firebase, so we fetch from URLs
 */
async function convertAttachments(attachments?: FileAttachment[]): Promise<FileData[] | undefined> {
  if (!attachments || attachments.length === 0) return undefined;
  
  const fileDataPromises = attachments.map(async (att) => {
    // If file object still exists (e.g., non-authenticated user), use it directly
    if (att.file && att.file instanceof Blob) {
      return fileToBase64(att.file);
    }
    
    // Attachments are pre-uploaded to Firebase, fetch from URL
    if (att.url && att.url.startsWith('http')) {
      try {
        const response = await fetch(att.url);
        const blob = await response.blob();
        const safeType = sanitizeMimeForGemini(att.type) || att.type || '';
        const file = new File([blob], att.name, { type: safeType });
        return fileToBase64(file);
      } catch (error) {
        console.warn(`Failed to fetch attachment "${att.name}" from URL:`, error);
        return null;
      }
    }
    
    // Skip attachments that can't be converted (expired blob URLs, etc.)
    console.warn(`Skipping attachment "${att.name}" - no valid source available`);
    return null;
  });
  
  const results = await Promise.all(fileDataPromises);
  return results.filter((f): f is FileData => f !== null);
}

/**
 * useChat - Main hook for chat and research interactions
 * 
 * Features:
 * - Per-conversation message queuing
 * - Queue messages even in active chat while generating
 * - Cross-chat support (queue messages in other chats while one is generating)
 * - Automatic queue processing when generation completes
 * - Auto mode switching: research → chat after artifact generated
 * - Toast notifications for queue status
 * - File/image attachment support for multimodal input
 */
export function useChat() {
  const store = useConversationStore();
  const isRunningRef = useRef(false);
  const processingQueueRef = useRef(false);
  
  // Track artifact for auto-opening
  const [streamingArtifact, setStreamingArtifact] = useState<Artifact | null>(null);
  
  // Track current mode - default to research, will sync from stored preference via effect
  const [currentMode, setCurrentModeState] = useState<ResponseMode>('research');
  
  // Wrapper to persist mode changes
  const setCurrentMode = useCallback((mode: ResponseMode) => {
    setCurrentModeState(mode);
    // Persist to conversation if we have an active one
    if (store.activeConversationId && !store.activeConversationId.startsWith('temp-')) {
      store.setPreferredMode(store.activeConversationId, mode);
    }
  }, [store]);

  // Process a message (either directly or from queue)
  const processMessage = useCallback(async (
    conversationId: string, 
    content: string, 
    mode: ResponseMode,
    isFromQueue: boolean = false,
    attachments?: FileAttachment[]
  ) => {
    if (isRunningRef.current) {
      return;
    }
    
    isRunningRef.current = true;
    setStreamingArtifact(null);
    
    let convoId = '';
    let assistantMessageId = '';
    
    try {
      // Use appropriate send method - now returns messages directly to avoid race condition
      const result = isFromQueue 
        ? store.sendMessageToConversation(conversationId, content.trim(), mode)
        : store.sendMessage(content.trim(), mode, attachments);
      
      convoId = result.conversationId;
      assistantMessageId = result.assistantMessageId;
      const { abortSignal, messages } = result;

      // Check if research has already been used in this conversation
      // NOTE: We do NOT mark research as used here - that happens in onResearchStarted callback
      // This ensures we only count it when the orchestrator ACTUALLY runs research,
      // not when the user just selects research mode (model may decide to use chat instead)
      const conversationHasUsedResearch = store.hasUsedResearch(convoId);

      // Attachments are now pre-uploaded in MessageInput via useImmediateUpload
      // No need to upload here - they already have Firebase URLs

      // Convert attachments to base64 for the agent (required for multimodal input)
      const files = await convertAttachments(attachments);
      
      await agentService.run(
        { messages, mode, abortSignal, files, hasUsedResearch: conversationHasUsedResearch },
        {
            onResolvedMode: (resolvedMode) => {
              if (abortSignal.aborted) return;
              // Keep message UI truthful: if the orchestrator downgrades research -> chat,
              // switch the assistant bubble styling to normal chat.
              store.updateAssistantMessage(convoId, assistantMessageId, { mode: resolvedMode });
            },
          onThinking: (topic, thought) => {
            if (abortSignal.aborted) return;
            store.addThinking(convoId, assistantMessageId, topic, thought);
          },
          onSearchQueries: (queries) => {
            if (abortSignal.aborted) return;
            store.setSearchQueries(convoId, assistantMessageId, queries);
          },
          onSource: (source) => {
            if (abortSignal.aborted) return;
            store.addSource(convoId, assistantMessageId, source);
          },
          onImage: (image) => {
            if (abortSignal.aborted) return;
            store.addImage(convoId, assistantMessageId, image);
          },
          onContent: (text) => {
            if (abortSignal.aborted) return;
            store.appendContent(convoId, assistantMessageId, text);
          },
          onGrounding: (grounding) => {
            if (abortSignal.aborted) return;
            store.setGrounding(convoId, assistantMessageId, grounding);
          },
          onResearchStarted: () => {
            // Only mark research as used when the orchestrator ACTUALLY starts research
            // This ensures we don't count it when model decides to use chat mode instead
            if (convoId && !convoId.startsWith('temp-')) {
              store.markResearchUsed(convoId);
            }
          },
          onArtifactStart: (name) => {
            if (abortSignal.aborted) return '';
            const artifactId = store.startArtifact(convoId, assistantMessageId, name);
            // Set streaming artifact for auto-open
            setStreamingArtifact({
              id: artifactId,
              name,
              content: '',
              createdAt: Date.now(),
              isStreaming: true,
            });
            return artifactId;
          },
          onArtifactContent: (artifactId, text) => {
            if (abortSignal.aborted) return;
            store.appendArtifactContent(convoId, assistantMessageId, artifactId, text);
            // Update streaming artifact content
            setStreamingArtifact(prev => prev ? { ...prev, content: prev.content + text } : null);
          },
          onArtifactComplete: (artifactId) => {
            if (abortSignal.aborted) return;
            store.completeArtifact(convoId, assistantMessageId, artifactId);
            setStreamingArtifact(prev => prev ? { ...prev, isStreaming: false } : null);
            // Auto-switch to chat mode after artifact is generated
            setCurrentMode('chat');
          },
          onComplete: () => {
            if (abortSignal.aborted) return;
            store.completeMessage(convoId, assistantMessageId);
            // CRITICAL: Reset running ref immediately for UI update
            isRunningRef.current = false;
            // IMPORTANT: Do NOT clear streamingArtifact here.
            // We need the final artifact payload (content + isStreaming:false) to remain available
            // long enough for the ArtifactViewer to render the completed document.
          },
          onError: (error) => {
            console.error('Agent error:', error);
            // Ensure any open artifact viewer stops showing "Generating..." on errors.
            setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
            // Determine what stage we failed at
            const conversation = store.conversations.find(c => c.id === convoId);
            const message = conversation?.messages.find(m => m.id === assistantMessageId);
            let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
            
            if (message) {
              const hasArtifacts = message.artifacts && message.artifacts.length > 0;
              const hasContent = message.content && message.content.length > 0;
              const hasSources = message.sources && message.sources.length > 0;
              
              if (hasArtifacts) failedAt = 'synthesizing';
              else if (hasContent) failedAt = 'writing';
              else if (hasSources) failedAt = 'searching';
            }
            
            // Check if it's a rate limit error and provide user-friendly message
            const isRateLimit = error.toLowerCase().includes('429') || 
                               error.toLowerCase().includes('exhausted') ||
                               error.toLowerCase().includes('quota') ||
                               error.toLowerCase().includes('rate');
            
            const userMessage = isRateLimit 
              ? 'API rate limit reached. Please wait a moment and try again.'
              : error;
            
            store.updateAssistantMessage(convoId, assistantMessageId, {
              isStreaming: false,
              isComplete: true,
              isFailed: true,
              failedAt,
              errorMessage: userMessage,
            });
            
            // CRITICAL: Reset generation state immediately on error
            // This ensures retry button works without "wait for current generation" warning
            isRunningRef.current = false;
            store.completeMessage(convoId, assistantMessageId);
            
            if (isRateLimit) {
              toast.error('Rate limit reached', { 
                description: 'The API is temporarily unavailable. Please wait a moment and try again.',
                duration: 5000,
              });
            } else {
              toast.error('Generation failed', { description: error });
            }
          },
        }
      );
    } catch (error) {
      // Determine fail state for any error
      const determineFailedAt = (): 'thinking' | 'searching' | 'writing' | 'synthesizing' => {
        const conversation = store.conversations.find(c => c.id === convoId);
        const message = conversation?.messages.find(m => m.id === assistantMessageId);
        if (message) {
          if (message.artifacts && message.artifacts.length > 0) return 'synthesizing';
          if (message.content && message.content.length > 0) return 'writing';
          if (message.sources && message.sources.length > 0) return 'searching';
        }
        return 'thinking';
      };
      
      if (error instanceof Error && error.name === 'AbortError') {
        if (convoId && assistantMessageId) {
          store.updateAssistantMessage(convoId, assistantMessageId, {
            isStreaming: false,
            isComplete: true,
            isFailed: true,
            failedAt: determineFailedAt(),
            errorMessage: 'Generation was stopped',
          });
        }
        // IMPORTANT: Don't clear the artifact object; just stop the streaming flag.
        // Otherwise the ArtifactViewer falls back to a stale `activeArtifact` that still has `isStreaming: true`.
        setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
      } else {
        toast.error('An error occurred', {
          description: error instanceof Error ? error.message : 'Please try again' 
        });
        if (convoId && assistantMessageId) {
          store.updateAssistantMessage(convoId, assistantMessageId, {
            isStreaming: false,
            isComplete: true,
            isFailed: true,
            failedAt: determineFailedAt(),
            errorMessage: error instanceof Error ? error.message : 'Unknown error',
          });
        }
        // Same reasoning as AbortError: keep the artifact, stop streaming.
        setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
      }
    } finally {
      // ALWAYS ensure these are reset, regardless of success/failure
      isRunningRef.current = false;
      
      // CRITICAL: Always force-clear processing state on any exit
      // This ensures we never get stuck in "processing" state even if onComplete wasn't called
      store.forceStopProcessing();
      
      // CRITICAL: Ensure artifact UI stops animating even if we exited via AbortError.
      // Keep content so the viewer can show partial output, but stop the streaming flag.
      setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
    }
  }, [store]);

  // Process queue - called after each message completes
  const processQueue = useCallback(() => {
    // Prevent concurrent queue processing
    if (processingQueueRef.current || isRunningRef.current) {
      return;
    }
    
    const nextQueued = store.getNextQueuedMessage();
    if (nextQueued) {
      processingQueueRef.current = true;
      
      // Remove from queue first
      store.removeFromQueue(nextQueued.id);
      
      // Small delay to ensure state updates propagate
      setTimeout(() => {
        processingQueueRef.current = false;
        processMessage(nextQueued.conversationId, nextQueued.content, nextQueued.mode, true);
      }, 100);
    }
  }, [store, processMessage]);

  // Watch for processing completion to trigger queue processing
  useEffect(() => {
    if (!store.isProcessing && !isRunningRef.current) {
      processQueue();
    }
  }, [store.isProcessing, processQueue]);

  // Send message - handles queueing ONLY for other chats
  const send = useCallback(async (content: string, mode: ResponseMode = 'chat', attachments?: FileAttachment[]) => {
    if (!content.trim() && (!attachments || attachments.length === 0)) return;
    
    const activeId = store.activeConversationId;
    const generatingId = store.generatingConversationId;
    
    // Check if we're currently generating
    if (store.isProcessing || isRunningRef.current) {
      // If generating in the CURRENT chat, just block - no queuing allowed here
      if (generatingId === activeId || activeId?.startsWith('temp-')) {
        toast.warning('Please wait', {
          description: 'Wait for the current response to complete before sending another message.',
          duration: 3000,
        });
        return;
      }
      
      // Only queue for OTHER chats (not the active one)
      let targetId = activeId;
      if (!targetId || targetId.startsWith('temp-')) {
        // Create a new conversation for queueing
        targetId = store.createConversation();
      }
      
      // Queue the message for this OTHER conversation
      store.queueMessage(targetId, content.trim(), mode);
      
      const queuePosition = store.messageQueue.length;
      toast.info('Message queued', {
        description: `Will process after current generation (position ${queuePosition})`,
        duration: 3000,
      });
      return;
    }
    
    // Normal send
    await processMessage(activeId || '', content, mode, false, attachments);
  }, [store, processMessage]);

  // Load stored mode preference when switching conversations
  useEffect(() => {
    const storedMode = store.getPreferredMode(store.activeConversationId);
    setCurrentModeState(storedMode);
  }, [store.activeConversationId, store.getPreferredMode]);

  // SAFETY: Sync isRunningRef with store's isProcessing state
  // This prevents the stop button from getting stuck if there's a state mismatch
  useEffect(() => {
    if (!store.isProcessing && !store.generatingConversationId && isRunningRef.current) {
      isRunningRef.current = false;
    }
  }, [store.isProcessing, store.generatingConversationId]);

  // SAFETY WATCHDOG: If the store thinks we're processing but no messages are actually
  // streaming, the generation is stale/orphaned. This can happen when the background
  // async work keeps running (or never rejects) while the chat bubble is already marked
  // as failed/stopped. Force-unlock the UI so user can send/retry immediately.
  // 
  // IMPORTANT: Use a debounce to avoid race conditions during edit/retry operations.
  // When editMessageAndBranch or retryMessageAndBranch create new streaming messages,
  // React may not have batched the state update before this effect runs, causing
  // premature abortion of legitimate requests.
  //
  // CRITICAL: Also skip if isRunningRef is true - this means the async agent work is 
  // actively running and hasn't completed yet. The streaming message may not exist yet
  // during intent classification or early async setup phases.
  const watchdogTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  useEffect(() => {
    // Clear any pending watchdog timer
    if (watchdogTimeoutRef.current) {
      clearTimeout(watchdogTimeoutRef.current);
      watchdogTimeoutRef.current = null;
    }
    
    // Skip if not processing
    if (!store.isProcessing && !store.generatingConversationId) return;

    // Use a longer debounce (2s) to account for:
    // 1. Intent classification time (LLM call)
    // 2. Initial async setup before streaming starts
    // 3. React state batching
    watchdogTimeoutRef.current = setTimeout(() => {
      // CRITICAL: Check if async agent work is still actively running
      // If isRunningRef is true, the agent is still processing - don't interfere
      if (isRunningRef.current) {
        console.log('[useChat] Watchdog: isRunningRef still true, agent is actively running. Skipping...');
        return;
      }
      
      const genId = store.generatingConversationId;
      const genConversation = genId ? store.conversations.find(c => c.id === genId) : null;
      
      // Check if there's ANY streaming assistant message in the generating conversation
      const hasStreamingAssistant = !!genConversation?.messages?.some(
        m => m.role === 'assistant' && m.isStreaming
      );

      // If no streaming message exists AND isRunningRef is false, the generation is truly orphaned
      if (!hasStreamingAssistant && store.isProcessing && !isRunningRef.current) {
        console.log('[useChat] Watchdog: No streaming message AND isRunningRef=false. Force unlocking...');
        processingQueueRef.current = false;
        store.forceStopProcessing();
      }
    }, 2000); // 2s debounce - allows for intent classification and initial setup
    
    return () => {
      if (watchdogTimeoutRef.current) {
        clearTimeout(watchdogTimeoutRef.current);
        watchdogTimeoutRef.current = null;
      }
    };
  }, [store.isProcessing, store.generatingConversationId, store.conversations, store.forceStopProcessing]);

  // Get queue count for current conversation
  const getQueueCount = useCallback((conversationId?: string | null) => {
    const targetId = conversationId || store.activeConversationId;
    if (!targetId) return 0;
    return store.messageQueue.filter(m => m.conversationId === targetId && m.status === 'queued').length;
  }, [store.messageQueue, store.activeConversationId]);

  // Retry a message - creates a new branch instead of replacing
  const retry = useCallback(async (messageId: string) => {
    const activeId = store.activeConversationId;
    if (!activeId) return;
    
    // If currently generating, show warning
    if (store.isProcessing || isRunningRef.current) {
      toast.warning('Please wait for current generation to complete');
      return;
    }
    
    // Use the branching retry
    const result = store.retryMessageAndBranch(messageId, currentMode);
    if (!result) {
      toast.error('Could not retry this message');
      return;
    }
    
    const { conversationId, assistantMessageId, abortSignal, messages, attachments } = result;
    
    // Guaranteed cleanup helper - ensures ALL processing state is reset
    const cleanup = (failed: boolean = false, error?: string) => {
      isRunningRef.current = false;
      processingQueueRef.current = false;
      setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
      
      if (failed) {
        // Determine failure stage
        const conversation = store.conversations.find(c => c.id === conversationId);
        const message = conversation?.messages.find(m => m.id === assistantMessageId);
        let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
        if (message) {
          if (message.artifacts && message.artifacts.length > 0) failedAt = 'synthesizing';
          else if (message.content && message.content.length > 0) failedAt = 'writing';
          else if (message.sources && message.sources.length > 0) failedAt = 'searching';
        }
        
        store.updateAssistantMessage(conversationId, assistantMessageId, {
          isStreaming: false, isComplete: true, isFailed: true, failedAt, errorMessage: error,
        });
      }
      
      // Always reset processing state - use forceStopProcessing to guarantee cleanup
      store.forceStopProcessing();
      store.completeMessage(conversationId, assistantMessageId);
    };
    
    try {
      // Set processing state
      isRunningRef.current = true;
      setStreamingArtifact(null);
      
      // Convert attachments to base64 for the agent
      const files = await convertAttachments(attachments);
      
      // Run the agent with the context - must await to catch errors
      const retryHasUsedResearch = store.hasUsedResearch(conversationId);
      await agentService.run(
        { messages, mode: currentMode, abortSignal, files, hasUsedResearch: retryHasUsedResearch },
        {
          onResolvedMode: (resolvedMode) => {
            if (abortSignal.aborted) return;
            store.updateAssistantMessage(conversationId, assistantMessageId, { mode: resolvedMode });
          },
          onResearchStarted: () => {
            if (conversationId && !conversationId.startsWith('temp-')) {
              store.markResearchUsed(conversationId);
            }
          },
          onThinking: (topic, thought) => {
            if (abortSignal.aborted) return;
            store.addThinking(conversationId, assistantMessageId, topic, thought);
          },
          onSearchQueries: (queries) => {
            if (abortSignal.aborted) return;
            store.setSearchQueries(conversationId, assistantMessageId, queries);
          },
          onSource: (source) => {
            if (abortSignal.aborted) return;
            store.addSource(conversationId, assistantMessageId, source);
          },
          onImage: (image) => {
            if (abortSignal.aborted) return;
            store.addImage(conversationId, assistantMessageId, image);
          },
          onContent: (text) => {
            if (abortSignal.aborted) return;
            store.appendContent(conversationId, assistantMessageId, text);
          },
          onGrounding: (grounding) => {
            if (abortSignal.aborted) return;
            store.setGrounding(conversationId, assistantMessageId, grounding);
          },
          onArtifactStart: (name) => {
            if (abortSignal.aborted) return '';
            const artifactId = store.startArtifact(conversationId, assistantMessageId, name);
            setStreamingArtifact({ id: artifactId, name, content: '', createdAt: Date.now(), isStreaming: true });
            return artifactId;
          },
          onArtifactContent: (artifactId, text) => {
            if (abortSignal.aborted) return;
            store.appendArtifactContent(conversationId, assistantMessageId, artifactId, text);
            setStreamingArtifact(prev => prev ? { ...prev, content: prev.content + text } : null);
          },
          onArtifactComplete: (artifactId) => {
            if (abortSignal.aborted) return;
            store.completeArtifact(conversationId, assistantMessageId, artifactId);
            setStreamingArtifact(prev => prev ? { ...prev, isStreaming: false } : null);
            setCurrentMode('chat');
          },
          onComplete: () => {
            if (abortSignal.aborted) return;
            cleanup(false);
          },
          onError: (error) => {
            console.error('Retry error:', error);
            cleanup(true, error);
            toast.error('Retry failed', { description: error });
          },
        }
      );
    } catch (error) {
      // Catch any unhandled errors (e.g., attachment conversion, initialization)
      console.error('Retry exception:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      cleanup(true, errorMsg);
      toast.error('Retry failed', { description: errorMsg });
    }
  }, [store, currentMode]);

  // Edit a user message and create a new branch
  const editMessage = useCallback(async (messageId: string, newContent: string) => {
    if (!newContent.trim()) return;
    
    if (store.isProcessing || isRunningRef.current) {
      toast.warning('Please wait for current generation to complete');
      return;
    }
    
    const result = store.editMessageAndBranch(messageId, newContent, currentMode);
    if (!result) {
      toast.error('Could not edit this message');
      return;
    }
    
    const { conversationId, assistantMessageId, abortSignal, messages, attachments } = result;
    
    // Guaranteed cleanup helper - ensures ALL processing state is reset
    const cleanup = (failed: boolean = false, error?: string) => {
      isRunningRef.current = false;
      processingQueueRef.current = false;
      setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
      
      if (failed) {
        // Determine failure stage
        const conversation = store.conversations.find(c => c.id === conversationId);
        const message = conversation?.messages.find(m => m.id === assistantMessageId);
        let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
        if (message) {
          if (message.artifacts && message.artifacts.length > 0) failedAt = 'synthesizing';
          else if (message.content && message.content.length > 0) failedAt = 'writing';
          else if (message.sources && message.sources.length > 0) failedAt = 'searching';
        }
        
        store.updateAssistantMessage(conversationId, assistantMessageId, {
          isStreaming: false, isComplete: true, isFailed: true, failedAt, errorMessage: error,
        });
      }
      
      // Always reset processing state - use forceStopProcessing to guarantee cleanup
      store.forceStopProcessing();
      store.completeMessage(conversationId, assistantMessageId);
    };
    
    try {
      // Set processing state
      isRunningRef.current = true;
      setStreamingArtifact(null);
      
      // Convert attachments to base64 for the agent
      const files = await convertAttachments(attachments);
      
      // Run the agent with the context - must await to catch errors
      const editHasUsedResearch = store.hasUsedResearch(conversationId);
      await agentService.run(
        { messages, mode: currentMode, abortSignal, files, hasUsedResearch: editHasUsedResearch },
        {
          onResolvedMode: (resolvedMode) => {
            if (abortSignal.aborted) return;
            store.updateAssistantMessage(conversationId, assistantMessageId, { mode: resolvedMode });
          },
          onResearchStarted: () => {
            if (conversationId && !conversationId.startsWith('temp-')) {
              store.markResearchUsed(conversationId);
            }
          },
          onThinking: (topic, thought) => { if (!abortSignal.aborted) store.addThinking(conversationId, assistantMessageId, topic, thought); },
          onSearchQueries: (queries) => { if (!abortSignal.aborted) store.setSearchQueries(conversationId, assistantMessageId, queries); },
          onSource: (source) => { if (!abortSignal.aborted) store.addSource(conversationId, assistantMessageId, source); },
          onImage: (image) => { if (!abortSignal.aborted) store.addImage(conversationId, assistantMessageId, image); },
          onContent: (text) => { if (!abortSignal.aborted) store.appendContent(conversationId, assistantMessageId, text); },
          onGrounding: (grounding) => { if (!abortSignal.aborted) store.setGrounding(conversationId, assistantMessageId, grounding); },
          onArtifactStart: (name) => {
            if (abortSignal.aborted) return '';
            const artifactId = store.startArtifact(conversationId, assistantMessageId, name);
            setStreamingArtifact({ id: artifactId, name, content: '', createdAt: Date.now(), isStreaming: true });
            return artifactId;
          },
          onArtifactContent: (artifactId, text) => {
            if (abortSignal.aborted) return;
            store.appendArtifactContent(conversationId, assistantMessageId, artifactId, text);
            setStreamingArtifact(prev => prev ? { ...prev, content: prev.content + text } : null);
          },
          onArtifactComplete: (artifactId) => {
            if (!abortSignal.aborted) { 
              store.completeArtifact(conversationId, assistantMessageId, artifactId); 
              setStreamingArtifact(prev => prev ? { ...prev, isStreaming: false } : null); 
              setCurrentMode('chat'); 
            }
          },
          onComplete: () => { 
            if (!abortSignal.aborted) cleanup(false); 
          },
          onError: (error) => {
            console.error('Edit error:', error);
            cleanup(true, error);
            toast.error('Edit failed', { description: error });
          },
        }
      );
    } catch (error) {
      // Catch any unhandled errors (e.g., attachment conversion, initialization)
      console.error('Edit exception:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      cleanup(true, errorMsg);
      toast.error('Edit failed', { description: errorMsg });
    }
  }, [store, currentMode]);

  // Navigate between branches
  const navigateBranch = useCallback((messageId: string, branchIndex: number) => {
    store.navigateToBranch(messageId, branchIndex);
  }, [store]);

  return {
    // Conversation state
    conversations: store.conversations,
    activeConversation: store.activeConversation,
    activeConversationId: store.activeConversationId,
    isProcessing: store.isProcessing,
    streamingArtifact,
    generatingConversationId: store.generatingConversationId,
    messageQueue: store.messageQueue,
    isActiveConversationGenerating: store.isActiveConversationGenerating,
    
    // Mode state
    currentMode,
    setCurrentMode,
    
    // Queue helpers
    getQueueCount,
    
    // Actions
    send,
    retry,
    editMessage,
    continueGeneration: useCallback(async (messageId: string) => {
      const activeId = store.activeConversationId;
      if (!activeId) return;
      
      // If currently generating, show warning
      if (store.isProcessing || isRunningRef.current) {
        toast.warning('Please wait for current generation to complete');
        return;
      }
      
      // Find the failed message to continue from
      const conversation = store.conversations.find(c => c.id === activeId);
      const failedMessage = conversation?.messages.find(m => m.id === messageId);
      
      if (!failedMessage || failedMessage.role !== 'assistant') {
        toast.error('Could not continue from this message');
        return;
      }
      
      // Build continuation context from the failed message
      const continuationContext = buildPartialGenerationContext({
        content: failedMessage.content,
        thinking: failedMessage.thinking,
        sources: failedMessage.sources,
        artifacts: failedMessage.artifacts,
        failedAt: failedMessage.failedAt,
      });
      
      // Determine mode from the failed message
      const mode = failedMessage.mode || currentMode;
      
      // Start continuation - this sets up abort controller and processing state
      const continuationSetup = store.startContinuation(activeId, messageId);
      if (!continuationSetup) {
        toast.error('Could not find original query');
        return;
      }
      
      const { abortSignal, messages: messagesForContext } = continuationSetup;
      
      // Reset the failed message to streaming state for continuation
      store.updateAssistantMessage(activeId, messageId, {
        isStreaming: true,
        isComplete: false,
        isFailed: false,
        errorMessage: undefined,
      });
      
      // Set processing state
      isRunningRef.current = true;
      setStreamingArtifact(null);
      
      // Guaranteed cleanup helper
      const cleanup = (failed: boolean = false, error?: string) => {
        isRunningRef.current = false;
        processingQueueRef.current = false;
        setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
        
        if (failed) {
          store.updateAssistantMessage(activeId, messageId, {
            isStreaming: false, isComplete: true, isFailed: true, errorMessage: error,
          });
        }
        
        store.forceStopProcessing();
        store.completeMessage(activeId, messageId);
      };
      
      try {
        // Get research usage status
        const hasResearch = store.hasUsedResearch(activeId);
        
        await agentService.run(
          { 
            messages: messagesForContext, 
            mode, 
            abortSignal, 
            hasUsedResearch: hasResearch,
            continuationContext, // Pass the continuation context
          },
          {
            onResolvedMode: (resolvedMode) => {
              if (abortSignal.aborted) return;
              store.updateAssistantMessage(activeId, messageId, { mode: resolvedMode });
            },
            onResearchStarted: () => {
              if (activeId && !activeId.startsWith('temp-')) {
                store.markResearchUsed(activeId);
              }
            },
            onThinking: (topic, thought) => {
              if (abortSignal.aborted) return;
              store.addThinking(activeId, messageId, topic, thought);
            },
            onSearchQueries: (queries) => {
              if (abortSignal.aborted) return;
              store.setSearchQueries(activeId, messageId, queries);
            },
            onSource: (source) => {
              if (abortSignal.aborted) return;
              store.addSource(activeId, messageId, source);
            },
            onImage: (image) => {
              if (abortSignal.aborted) return;
              store.addImage(activeId, messageId, image);
            },
            onContent: (text) => {
              if (abortSignal.aborted) return;
              store.appendContent(activeId, messageId, text);
            },
            onGrounding: (grounding) => {
              if (abortSignal.aborted) return;
              store.setGrounding(activeId, messageId, grounding);
            },
            onArtifactStart: (name) => {
              if (abortSignal.aborted) return '';
              // Check if there's already an artifact being continued
              const existingArtifact = failedMessage.artifacts?.[0];
              if (existingArtifact) {
                setStreamingArtifact({ ...existingArtifact, isStreaming: true });
                return existingArtifact.id;
              }
              const artifactId = store.startArtifact(activeId, messageId, name);
              setStreamingArtifact({ id: artifactId, name, content: '', createdAt: Date.now(), isStreaming: true });
              return artifactId;
            },
            onArtifactContent: (artifactId, text) => {
              if (abortSignal.aborted) return;
              store.appendArtifactContent(activeId, messageId, artifactId, text);
              setStreamingArtifact(prev => prev ? { ...prev, content: prev.content + text } : null);
            },
            onArtifactComplete: (artifactId) => {
              if (abortSignal.aborted) return;
              store.completeArtifact(activeId, messageId, artifactId);
              setStreamingArtifact(prev => prev ? { ...prev, isStreaming: false } : null);
              setCurrentMode('chat');
            },
            onComplete: () => {
              if (abortSignal.aborted) return;
              cleanup(false);
            },
            onError: (error) => {
              console.error('Continue error:', error);
              cleanup(true, error);
              toast.error('Continue failed', { description: error });
            },
          }
        );
      } catch (error) {
        console.error('Continue exception:', error);
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        cleanup(true, errorMsg);
        toast.error('Continue failed', { description: errorMsg });
      }
    }, [store, currentMode]),
    navigateBranch,
    stop: () => {
      // Stop artifact animations immediately if the panel is open
      setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
      
      // CRITICAL: Also unlock local running flags immediately.
      // The agent may keep running in the background (or take time to abort),
      // but the user should be able to send/retry once they hit Stop.
      isRunningRef.current = false;
      processingQueueRef.current = false;
      
      // Then call store's stop function (which resets global state)
      store.stopGeneration();
    },
    createConversation: store.createConversation,
    selectConversation: store.selectConversation,
    deleteConversation: store.deleteConversation,
    clearMessages: store.clearCurrentMessages,
    getMessagesForLLM: store.getMessagesForLLM,
    getConversationStatus: store.getConversationStatus,
    getVisibleMessages: store.getVisibleMessages,
    
    // Research usage tracking
    hasUsedResearch: store.hasUsedResearch(store.activeConversationId),
    
    // Queue management
    pauseQueuedMessage: store.pauseQueuedMessage,
    resumeQueuedMessage: store.resumeQueuedMessage,
    cancelQueuedMessage: store.cancelQueuedMessage,
    
    // Organization features
    projects: store.projects,
    renameConversation: store.renameConversation,
    togglePinConversation: store.togglePinConversation,
    moveConversationToProject: store.moveConversationToProject,
    createProject: store.createProject,
    renameProject: store.renameProject,
    deleteProject: store.deleteProject,
    updateProject: store.updateProject,
  };
}
