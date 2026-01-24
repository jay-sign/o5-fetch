import { useCallback, useRef, useState, useEffect } from 'react';
import { useConversationStore } from '@/contexts/ConversationContext';
import { useAuth } from '@/contexts/AuthContext';
import { agentService } from '@/services/agent';
import { uploadFile } from '@/services/firebase/storageService';
import type { ResponseMode, Artifact, FileAttachment } from '@/types/conversation';
import type { FileData } from '@/services/agent/types';
import { toast } from 'sonner';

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
        mimeType: file.type || 'application/octet-stream',
        name: file.name,
      });
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Convert FileAttachments to FileData for the agent
 * Works with both local files (with File object) and persisted attachments (with URLs)
 */
async function convertAttachments(attachments?: FileAttachment[]): Promise<FileData[] | undefined> {
  if (!attachments || attachments.length === 0) return undefined;
  
  const fileDataPromises = attachments.map(async (att) => {
    // First try: use the File object if available
    if (att.file && att.file instanceof Blob) {
      return fileToBase64(att.file);
    }
    
    // Second try: fetch from URL if it's a Firebase Storage URL
    if (att.url && att.url.startsWith('http')) {
      try {
        const response = await fetch(att.url);
        const blob = await response.blob();
        const file = new File([blob], att.name, { type: att.type });
        return fileToBase64(file);
      } catch (error) {
        console.warn(`Failed to fetch attachment "${att.name}" from URL:`, error);
        return null;
      }
    }
    
    // Skip attachments that can't be converted
    console.warn(`Skipping attachment "${att.name}" - no valid source available`);
    return null;
  });
  
  const results = await Promise.all(fileDataPromises);
  return results.filter((f): f is FileData => f !== null);
}

/**
 * Upload attachments to Firebase Storage
 * Returns updated attachments with persistent URLs
 */
async function uploadAttachmentsToStorage(
  attachments: FileAttachment[],
  userId: string,
  conversationId: string
): Promise<FileAttachment[]> {
  const uploadPromises = attachments.map(async (attachment) => {
    // Skip if already uploaded or no file object available
    if (attachment.isUploaded || !attachment.file) {
      return attachment;
    }

    try {
      const path = `chats/${conversationId}/attachments`;
      const result = await uploadFile(userId, attachment.file, path);
      
      // Revoke the old ObjectURL to prevent memory leaks
      if (attachment.url.startsWith('blob:')) {
        URL.revokeObjectURL(attachment.url);
      }

      return {
        ...attachment,
        url: result.url,
        storagePath: result.path,
        isUploaded: true,
        file: undefined, // Remove File object (can't be serialized)
      };
    } catch (error) {
      console.error(`Failed to upload attachment ${attachment.name}:`, error);
      return attachment;
    }
  });

  return Promise.all(uploadPromises);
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
  const { user } = useAuth();
  const isRunningRef = useRef(false);
  const processingQueueRef = useRef(false);
  
  // Track artifact for auto-opening
  const [streamingArtifact, setStreamingArtifact] = useState<Artifact | null>(null);
  
  // Track current mode per conversation (defaults to research for new chats)
  const [currentMode, setCurrentMode] = useState<ResponseMode>('research');

  // Process a message (either directly or from queue)
  const processMessage = useCallback(async (
    conversationId: string, 
    content: string, 
    mode: ResponseMode,
    isFromQueue: boolean = false,
    attachments?: FileAttachment[]
  ) => {
    if (isRunningRef.current) {
      console.log('[useChat] Already running, skipping processMessage');
      return;
    }
    
    isRunningRef.current = true;
    setStreamingArtifact(null);
    
    let convoId = '';
    let assistantMessageId = '';
    
    try {
      // Upload attachments to Firebase Storage if user is authenticated
      let processedAttachments = attachments;
      if (user && attachments && attachments.length > 0) {
        // We need the conversation ID first, so we'll get it from the send result
        // and update attachments afterward
      }
      
      // Convert attachments to base64 for the agent
      const files = await convertAttachments(attachments);
      
      // Use appropriate send method - now returns messages directly to avoid race condition
      const result = isFromQueue 
        ? store.sendMessageToConversation(conversationId, content.trim(), mode)
        : store.sendMessage(content.trim(), mode, attachments);
      
      convoId = result.conversationId;
      assistantMessageId = result.assistantMessageId;
      const { abortSignal, messages } = result;
      
      // Upload attachments to Firebase Storage after we have the conversation ID
      if (user && attachments && attachments.length > 0) {
        const uploadedAttachments = await uploadAttachmentsToStorage(
          attachments,
          user.uid,
          convoId
        );
        
        // Update the user message with uploaded attachment URLs
        const userMessageId = messages[messages.length - 1]?.id;
        if (userMessageId) {
          store.updateAssistantMessage(convoId, userMessageId, {
            attachments: uploadedAttachments,
          });
        }
      }

      await agentService.run(
        { messages, mode, abortSignal, files },
        {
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
        console.log('Generation stopped by user');
        if (convoId && assistantMessageId) {
          store.updateAssistantMessage(convoId, assistantMessageId, {
            isStreaming: false,
            isComplete: true,
            isFailed: true,
            failedAt: determineFailedAt(),
            errorMessage: 'Generation was stopped',
          });
        }
      } else {
        console.error('Agent error:', error);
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
      }
    } finally {
      // ALWAYS ensure these are reset, regardless of success/failure
      isRunningRef.current = false;
      // IMPORTANT: Do NOT clear streamingArtifact here.
      // It is cleared at the start of the next run (processMessage) to avoid racing the UI.
      
      // Ensure processing state is cleared if not already done by onComplete
      // This handles edge cases where onComplete wasn't called
      if (convoId && assistantMessageId) {
        const conversation = store.conversations.find(c => c.id === convoId);
        const message = conversation?.messages.find(m => m.id === assistantMessageId);
        if (message && !message.isComplete) {
          // Message wasn't completed properly - force completion
          console.warn('[useChat] Force completing message that wasn\'t properly completed');
          store.completeMessage(convoId, assistantMessageId);
        }
      }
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
    
    // Log attachments for now (will be passed to LLM in real integration)
    if (attachments && attachments.length > 0) {
      console.log('Attachments to send to agent:', attachments.map(a => ({
        name: a.name,
        type: a.type,
        size: a.size,
      })));
    }
    
    // Normal send
    await processMessage(activeId || '', content, mode, false, attachments);
  }, [store, processMessage]);

  // Reset mode to research when switching conversations or creating new chat
  useEffect(() => {
    setCurrentMode('research');
  }, [store.activeConversationId]);

  // SAFETY: Sync isRunningRef with store's isProcessing state
  // This prevents the stop button from getting stuck if there's a state mismatch
  useEffect(() => {
    if (!store.isProcessing && !store.generatingConversationId && isRunningRef.current) {
      console.warn('[useChat] Detected stale isRunningRef, resetting');
      isRunningRef.current = false;
    }
  }, [store.isProcessing, store.generatingConversationId]);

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
    
    // Process the retry
    isRunningRef.current = true;
    setStreamingArtifact(null);
    
    const { conversationId, assistantMessageId, abortSignal, messages, attachments } = result;
    
    // Convert attachments to base64 for the agent
    const files = await convertAttachments(attachments);
    
    // Run the agent with the context
    agentService.run(
      { messages, mode: currentMode, abortSignal, files },
      {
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
          store.completeMessage(conversationId, assistantMessageId);
          isRunningRef.current = false;
        },
        onError: (error) => {
          console.error('Retry error:', error);
          setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
          store.updateAssistantMessage(conversationId, assistantMessageId, {
            isStreaming: false, isComplete: true, isFailed: true, failedAt: 'thinking', errorMessage: error,
          });
          toast.error('Retry failed', { description: error });
        },
      }
    ).finally(() => { isRunningRef.current = false; });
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
    
    // Process similar to retry
    isRunningRef.current = true;
    setStreamingArtifact(null);
    
    const { conversationId, assistantMessageId, abortSignal, messages, attachments } = result;
    
    // Convert attachments to base64 for the agent
    const files = await convertAttachments(attachments);
    
    agentService.run(
      { messages, mode: currentMode, abortSignal, files },
      {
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
          if (!abortSignal.aborted) { store.completeArtifact(conversationId, assistantMessageId, artifactId); setStreamingArtifact(prev => prev ? { ...prev, isStreaming: false } : null); setCurrentMode('chat'); }
        },
        onComplete: () => { if (!abortSignal.aborted) { store.completeMessage(conversationId, assistantMessageId); isRunningRef.current = false; } },
        onError: (error) => {
          setStreamingArtifact(prev => (prev ? { ...prev, isStreaming: false } : null));
          store.updateAssistantMessage(conversationId, assistantMessageId, { isStreaming: false, isComplete: true, isFailed: true, failedAt: 'thinking', errorMessage: error });
          toast.error('Edit failed', { description: error });
        },
      }
    ).finally(() => { isRunningRef.current = false; });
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
    navigateBranch,
    stop: store.stopGeneration,
    createConversation: store.createConversation,
    selectConversation: store.selectConversation,
    deleteConversation: store.deleteConversation,
    clearMessages: store.clearCurrentMessages,
    getMessagesForLLM: store.getMessagesForLLM,
    getConversationStatus: store.getConversationStatus,
    getVisibleMessages: store.getVisibleMessages,
    
    // Queue management
    pauseQueuedMessage: store.pauseQueuedMessage,
    resumeQueuedMessage: store.resumeQueuedMessage,
    cancelQueuedMessage: store.cancelQueuedMessage,
  };
}
