import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { 
  Conversation, 
  Message, 
  Artifact, 
  Source,
  ImageSource, 
  ThinkingStep, 
  ResponseMode,
  QueuedMessage,
  ConversationStatus,
  FileAttachment,
  GroundingMetadata
} from '@/types/conversation';

const STORAGE_KEY = 'o5-fetch-conversations';
const SAVE_DEBOUNCE_MS = 1000;

// ============================================================================
// TREE HELPERS - Messages form a tree via parentMessageId
// ============================================================================

const ROOT_KEY = '__root__';

function getParentKey(parentMessageId: string | null | undefined): string {
  return parentMessageId ?? ROOT_KEY;
}

/**
 * Build a map of parentKey -> children (sorted by timestamp)
 */
function buildChildrenMap(messages: Message[]): Record<string, Message[]> {
  const map: Record<string, Message[]> = {};
  for (const m of messages) {
    const key = getParentKey(m.parentMessageId);
    if (!map[key]) map[key] = [];
    map[key].push(m);
  }
  // Sort children by timestamp for stable ordering
  for (const key of Object.keys(map)) {
    map[key].sort((a, b) => a.timestamp - b.timestamp);
  }
  return map;
}

/**
 * Walk from root following active branch selections to produce visible thread.
 * activeBranches: parentKey -> index of child to follow
 */
function computeVisibleThread(
  messages: Message[], 
  activeBranches: Record<string, number>
): Message[] {
  const childrenMap = buildChildrenMap(messages);
  const visible: Message[] = [];
  const visited = new Set<string>();
  
  let currentParentKey = ROOT_KEY;
  
  while (true) {
    const siblings = childrenMap[currentParentKey];
    if (!siblings || siblings.length === 0) break;
    
    // Get active index (default to last = most recent branch)
    const requestedIndex = activeBranches[currentParentKey];
    const index = Math.max(0, Math.min(requestedIndex ?? (siblings.length - 1), siblings.length - 1));
    const chosen = siblings[index];
    
    // Prevent infinite loops
    if (visited.has(chosen.id)) break;
    visited.add(chosen.id);
    
    // Add to visible with computed branch metadata
    visible.push({
      ...chosen,
      siblingIds: siblings.map(s => s.id),
      siblingIndex: index,
    });
    
    // Move to next level
    currentParentKey = chosen.id;
  }
  
  return visible;
}

// ============================================================================
// STORAGE HELPERS
// ============================================================================

function generateTitle(content: string): string {
  const cleaned = content.trim().slice(0, 50);
  return cleaned.length < content.trim().length ? `${cleaned}...` : cleaned;
}

function loadConversations(): Conversation[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return parsed.map((c: Conversation, cIdx: number) => ({
        ...c,
        status: 'idle' as ConversationStatus,
        messages: c.messages.map((m: Message, mIdx: number, arr: Message[]) => {
          // Infer parentMessageId for older conversations that don't have it
          const inferredParent = m.parentMessageId !== undefined 
            ? m.parentMessageId 
            : mIdx === 0 ? null : arr[mIdx - 1]?.id ?? null;
          
          // If message was streaming when page closed, mark as failed
          if (m.role === 'assistant' && m.isStreaming && !m.isComplete) {
            let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
            if (m.artifacts && m.artifacts.length > 0) failedAt = 'synthesizing';
            else if (m.content && m.content.length > 0) failedAt = 'writing';
            else if (m.sources && m.sources.length > 0) failedAt = 'searching';
            
            return {
              ...m,
              parentMessageId: inferredParent,
              isStreaming: false,
              isComplete: true,
              isFailed: true,
              failedAt,
              errorMessage: 'Generation was interrupted',
            };
          }
          return { ...m, parentMessageId: inferredParent };
        }),
      }));
    }
  } catch (e) {
    console.error('Failed to load conversations:', e);
  }
  return [];
}

function saveConversations(conversations: Conversation[]) {
  try {
    const serialized = JSON.stringify(conversations);
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (e) {
    const err = e as Error;
    console.error('Failed to save conversations:', err);
    if (err.name === 'QuotaExceededError' || err.message.includes('quota')) {
      console.warn('Storage quota exceeded. Trimming old conversations...');
      try {
        const trimmed = conversations.slice(0, 20);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        console.error('Failed to save even after trimming');
      }
    }
  }
}

// ============================================================================
// MAIN STORE HOOK
// ============================================================================

export function useConversationStore() {
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0].id : null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [messageQueue, setMessageQueue] = useState<QueuedMessage[]>([]);
  const [generatingConversationId, setGeneratingConversationId] = useState<string | null>(null);
  
  // Per-conversation branch selections: conversationId -> { parentKey -> childIndex }
  const [branchSelections, setBranchSelections] = useState<Record<string, Record<string, number>>>({});
  
  const abortControllerRef = useRef<AbortController | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Debounced persist
  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => saveConversations(conversations), SAVE_DEBOUNCE_MS);
    return () => { if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current); };
  }, [conversations]);
  
  // Save immediately on unmount
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveConversations(conversations);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [conversations]);

  // SAFETY: Watchdog to auto-recover stuck generating states
  // If isProcessing is true but no generatingConversationId exists, something went wrong
  useEffect(() => {
    if (isProcessing && !generatingConversationId) {
      console.warn('[ConversationStore] Detected stuck processing state, auto-recovering');
      setIsProcessing(false);
    }
  }, [isProcessing, generatingConversationId]);

  // SAFETY: Auto-complete any messages stuck in streaming state for too long (5 minutes)
  useEffect(() => {
    const STUCK_TIMEOUT = 5 * 60 * 1000; // 5 minutes
    
    const checkStuckMessages = () => {
      const now = Date.now();
      let hasStuck = false;
      
      setConversations(prev => prev.map(c => {
        const stuckMessages = c.messages.filter(m => 
          m.isStreaming && 
          !m.isComplete && 
          (now - m.timestamp) > STUCK_TIMEOUT
        );
        
        if (stuckMessages.length === 0) return c;
        
        hasStuck = true;
        console.warn(`[ConversationStore] Auto-recovering ${stuckMessages.length} stuck message(s) in conversation ${c.id}`);
        
        return {
          ...c,
          status: 'idle' as ConversationStatus,
          messages: c.messages.map(m => {
            if (!m.isStreaming || m.isComplete) return m;
            if ((now - m.timestamp) <= STUCK_TIMEOUT) return m;
            
            let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
            if (m.artifacts && m.artifacts.length > 0) failedAt = 'synthesizing';
            else if (m.content && m.content.length > 0) failedAt = 'writing';
            else if (m.sources && m.sources.length > 0) failedAt = 'searching';
            
            return {
              ...m,
              isStreaming: false,
              isComplete: true,
              isFailed: true,
              failedAt,
              errorMessage: 'Generation timed out',
              artifacts: (m.artifacts || []).map(a => ({ ...a, isStreaming: false })),
            };
          }),
        };
      }));
      
      if (hasStuck) {
        setIsProcessing(false);
        setGeneratingConversationId(null);
      }
    };
    
    // Check every 30 seconds
    const interval = setInterval(checkStuckMessages, 30000);
    return () => clearInterval(interval);
  }, []);

  // Get current conversation
  const activeConversation = useMemo(() => {
    if (!activeConversationId || activeConversationId.startsWith('temp-')) return null;
    return conversations.find(c => c.id === activeConversationId) || null;
  }, [conversations, activeConversationId]);

  // Get branch selections for active conversation
  const activeBranches = useMemo(() => {
    return activeConversationId ? (branchSelections[activeConversationId] || {}) : {};
  }, [activeConversationId, branchSelections]);

  // ============================================================================
  // VISIBLE MESSAGES - The core of branching
  // ============================================================================
  
  const getVisibleMessages = useCallback((): Message[] => {
    if (!activeConversation) return [];
    return computeVisibleThread(activeConversation.messages, activeBranches);
  }, [activeConversation, activeBranches]);

  // ============================================================================
  // NAVIGATION
  // ============================================================================

  const navigateToBranch = useCallback((messageId: string, branchIndex: number) => {
    if (!activeConversationId || !activeConversation) return;
    
    // Find the message to get its parent
    const message = activeConversation.messages.find(m => m.id === messageId);
    if (!message) return;
    
    const parentKey = getParentKey(message.parentMessageId);
    
    setBranchSelections(prev => ({
      ...prev,
      [activeConversationId]: {
        ...(prev[activeConversationId] || {}),
        [parentKey]: branchIndex,
      },
    }));
  }, [activeConversationId, activeConversation]);

  // ============================================================================
  // CONVERSATION CRUD
  // ============================================================================

  const getConversationStatus = useCallback((conversationId: string): ConversationStatus => {
    if (generatingConversationId === conversationId) return 'generating';
    if (messageQueue.some(m => m.conversationId === conversationId && m.status === 'queued')) return 'queued';
    return 'idle';
  }, [generatingConversationId, messageQueue]);

  const updateConversationStatus = useCallback((conversationId: string, status: ConversationStatus) => {
    setConversations(prev => prev.map(c => c.id !== conversationId ? c : { ...c, status }));
  }, []);

  const createConversation = useCallback(() => {
    const tempId = `temp-${crypto.randomUUID()}`;
    setActiveConversationId(tempId);
    return tempId;
  }, []);

  const selectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
  }, []);

  const deleteConversation = useCallback((id: string) => {
    setMessageQueue(prev => prev.filter(m => m.conversationId !== id));
    setConversations(prev => {
      const filtered = prev.filter(c => c.id !== id);
      if (activeConversationId === id) {
        setActiveConversationId(filtered.length > 0 ? filtered[0].id : null);
      }
      return filtered;
    });
  }, [activeConversationId]);

  // ============================================================================
  // QUEUE MANAGEMENT
  // ============================================================================

  const queueMessage = useCallback((conversationId: string, content: string, mode: ResponseMode) => {
    const queuedMessage: QueuedMessage = {
      id: crypto.randomUUID(),
      conversationId,
      content,
      mode,
      status: 'queued',
      createdAt: Date.now(),
    };
    setMessageQueue(prev => [...prev, queuedMessage]);
    updateConversationStatus(conversationId, 'queued');
    return queuedMessage.id;
  }, [updateConversationStatus]);

  const pauseQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.map(m => m.id === queueId ? { ...m, status: 'paused' as const } : m));
  }, []);

  const resumeQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.map(m => m.id === queueId ? { ...m, status: 'queued' as const } : m));
  }, []);

  const cancelQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => {
      const updated = prev.filter(m => m.id !== queueId);
      const cancelled = prev.find(m => m.id === queueId);
      if (cancelled) {
        const stillQueued = updated.some(m => m.conversationId === cancelled.conversationId && m.status === 'queued');
        if (!stillQueued && generatingConversationId !== cancelled.conversationId) {
          updateConversationStatus(cancelled.conversationId, 'idle');
        }
      }
      return updated;
    });
  }, [generatingConversationId, updateConversationStatus]);

  const getNextQueuedMessage = useCallback((): QueuedMessage | null => {
    return messageQueue.find(m => m.status === 'queued') || null;
  }, [messageQueue]);

  const removeFromQueue = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.filter(m => m.id !== queueId));
  }, []);

  // ============================================================================
  // SEND MESSAGE
  // ============================================================================

  const sendMessage = useCallback((content: string, mode: ResponseMode = 'chat', attachments?: FileAttachment[]) => {
    abortControllerRef.current = new AbortController();
    
    let conversationId = activeConversationId;
    let existingMessages: Message[] = [];
    let currentBranches: Record<string, number> = {};
    
    const isTemp = !conversationId || conversationId.startsWith('temp-');
    if (isTemp) {
      conversationId = crypto.randomUUID();
      const newConversation: Conversation = {
        id: conversationId,
        title: generateTitle(content),
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        status: 'generating',
      };
      setConversations(prev => [newConversation, ...prev]);
      setActiveConversationId(conversationId);
    } else {
      const existing = conversations.find(c => c.id === conversationId);
      existingMessages = existing?.messages || [];
      currentBranches = branchSelections[conversationId!] || {};
    }

    // Get the visible thread to find the leaf (last message in active branch)
    const visibleThread = computeVisibleThread(existingMessages, currentBranches);
    const leafId = visibleThread.length > 0 ? visibleThread[visibleThread.length - 1].id : null;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: Date.now(),
      attachments,
      parentMessageId: leafId,
    };

    const assistantMessage: Message = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      mode,
      thinking: [],
      sources: [],
      artifacts: [],
      isStreaming: true,
      isComplete: false,
      parentMessageId: userMessage.id,
    };

    // LLM context = visible thread + new user message
    const allMessages = [...visibleThread, userMessage];

    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      const isFirstMessage = c.messages.length === 0;
      return {
        ...c,
        title: isFirstMessage ? generateTitle(content) : c.title,
        messages: [...c.messages, userMessage, assistantMessage],
        updatedAt: Date.now(),
        status: 'generating' as ConversationStatus,
      };
    }));

    setIsProcessing(true);
    setGeneratingConversationId(conversationId);
    
    return { 
      conversationId, 
      assistantMessageId: assistantMessage.id,
      abortSignal: abortControllerRef.current.signal,
      messages: allMessages,
    };
  }, [activeConversationId, conversations, branchSelections]);

  const sendMessageToConversation = useCallback((conversationId: string, content: string, mode: ResponseMode = 'chat') => {
    abortControllerRef.current = new AbortController();

    const existing = conversations.find(c => c.id === conversationId);
    const existingMessages = existing?.messages || [];
    const currentBranches = branchSelections[conversationId] || {};
    
    const visibleThread = computeVisibleThread(existingMessages, currentBranches);
    const leafId = visibleThread.length > 0 ? visibleThread[visibleThread.length - 1].id : null;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: Date.now(),
      parentMessageId: leafId,
    };

    const assistantMessage: Message = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      mode,
      thinking: [],
      sources: [],
      artifacts: [],
      isStreaming: true,
      isComplete: false,
      parentMessageId: userMessage.id,
    };

    const allMessages = [...visibleThread, userMessage];

    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: [...c.messages, userMessage, assistantMessage],
        updatedAt: Date.now(),
        status: 'generating' as ConversationStatus,
      };
    }));

    setIsProcessing(true);
    setGeneratingConversationId(conversationId);
    
    return { 
      conversationId, 
      assistantMessageId: assistantMessage.id,
      abortSignal: abortControllerRef.current.signal,
      messages: allMessages,
    };
  }, [conversations, branchSelections]);

  // ============================================================================
  // STOP GENERATION
  // ============================================================================

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    
    setIsProcessing(false);
    const stoppingConvoId = generatingConversationId;
    setGeneratingConversationId(null);
    
    if (stoppingConvoId) {
      setConversations(prev => prev.map(c => {
        if (c.id !== stoppingConvoId) return c;
        return {
          ...c,
          status: 'idle' as ConversationStatus,
          messages: c.messages.map(m => {
            if (m.isStreaming) {
              let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
              if (m.artifacts && m.artifacts.length > 0) failedAt = 'synthesizing';
              else if (m.content && m.content.length > 0) failedAt = 'writing';
              else if (m.sources && m.sources.length > 0) failedAt = 'searching';
              
              return { 
                ...m, 
                isStreaming: false, 
                isComplete: true,
                isFailed: true,
                failedAt,
                errorMessage: 'Generation was stopped',
              };
            }
            return m;
          }),
          updatedAt: Date.now(),
        };
      }));
    }
  }, [generatingConversationId]);

  // ============================================================================
  // MESSAGE UPDATES (streaming)
  // ============================================================================

  const updateAssistantMessage = useCallback((conversationId: string, messageId: string, updates: Partial<Message>) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => m.id !== messageId ? m : { ...m, ...updates }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const addThinking = useCallback((conversationId: string, messageId: string, topic: string | undefined, thought: string) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          const existingThinking = m.thinking || [];
          const lastThought = existingThinking[existingThinking.length - 1];
          
          if (lastThought && lastThought.topic === topic) {
            if (thought) {
              return {
                ...m,
                thinking: [...existingThinking.slice(0, -1), { ...lastThought, content: lastThought.content + thought }],
              };
            }
            return m;
          }
          
          if (!thought && lastThought && !lastThought.content) {
            return {
              ...m,
              thinking: [...existingThinking.slice(0, -1), { ...lastThought, topic, timestamp: Date.now() }],
            };
          }
          
          return {
            ...m,
            thinking: [...existingThinking, { topic, content: thought, timestamp: Date.now() }],
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const addSource = useCallback((conversationId: string, messageId: string, source: Source) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => m.id !== messageId ? m : { ...m, sources: [...(m.sources || []), source] }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const addImage = useCallback((conversationId: string, messageId: string, image: ImageSource) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => m.id !== messageId ? m : { ...m, images: [...(m.images || []), image] }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const setGrounding = useCallback((conversationId: string, messageId: string, grounding: GroundingMetadata) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => m.id !== messageId ? m : { ...m, grounding }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const setSearchQueries = useCallback((conversationId: string, messageId: string, queries: string[]) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          const existingGrounding = m.grounding || { webSearchQueries: [], groundingChunks: [], groundingSupports: [] };
          return { ...m, grounding: { ...existingGrounding, webSearchQueries: queries } };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const startArtifact = useCallback((conversationId: string, messageId: string, name: string): string => {
    const artifactId = crypto.randomUUID();
    const artifact: Artifact = { id: artifactId, name, content: '', createdAt: Date.now(), isStreaming: true };

    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => m.id !== messageId ? m : { ...m, artifacts: [...(m.artifacts || []), artifact] }),
        updatedAt: Date.now(),
      };
    }));

    return artifactId;
  }, []);

  const appendArtifactContent = useCallback((conversationId: string, messageId: string, artifactId: string, content: string) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            artifacts: (m.artifacts || []).map(a => a.id !== artifactId ? a : { ...a, content: a.content + content }),
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const completeArtifact = useCallback((conversationId: string, messageId: string, artifactId: string) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            artifacts: (m.artifacts || []).map(a => a.id !== artifactId ? a : { ...a, isStreaming: false }),
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const appendContent = useCallback((conversationId: string, messageId: string, content: string) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => m.id !== messageId ? m : { ...m, content: m.content + content }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const completeMessage = useCallback((conversationId: string, messageId: string) => {
    abortControllerRef.current = null;
    setIsProcessing(false);
    setGeneratingConversationId(null);
    
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      const message = c.messages.find(m => m.id === messageId);
      if (message?.isComplete) return c;
      
      return {
        ...c,
        status: 'idle' as ConversationStatus,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return { 
            ...m, 
            isStreaming: false, 
            isComplete: true,
            artifacts: (m.artifacts || []).map(a => ({ ...a, isStreaming: false })),
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const clearCurrentMessages = useCallback(() => {
    if (!activeConversationId) return;
    setConversations(prev => prev.map(c => {
      if (c.id !== activeConversationId) return c;
      return { ...c, messages: [], updatedAt: Date.now(), status: 'idle' as ConversationStatus };
    }));
    setIsProcessing(false);
  }, [activeConversationId]);

  const getMessagesForLLM = useCallback(() => {
    if (!activeConversation) return [];
    
    const thread = computeVisibleThread(activeConversation.messages, activeBranches);
    
    return thread.map(m => {
      if (m.role === 'user') {
        return { role: m.role, content: m.content };
      }
      let content = m.content || '';
      if (m.artifacts && m.artifacts.length > 0) {
        const artifactContext = m.artifacts.map(a => `\n📄 [ARTIFACT: ${a.name}]\n${a.content}`).join('\n\n');
        content = content + artifactContext;
      }
      return { role: m.role, content };
    });
  }, [activeConversation, activeBranches]);

  const isActiveConversationGenerating = useMemo(() => {
    return generatingConversationId !== null && generatingConversationId === activeConversationId;
  }, [generatingConversationId, activeConversationId]);

  // ============================================================================
  // BRANCHING: EDIT & RETRY
  // ============================================================================

  /**
   * Edit a user message - creates a new branch by appending a new message
   * with the same parent as the original.
   */
  const editMessageAndBranch = useCallback((
    messageId: string,
    newContent: string,
    mode: ResponseMode = 'chat',
    attachments?: FileAttachment[]
  ) => {
    if (!activeConversationId) return null;
    
    abortControllerRef.current = new AbortController();
    
    const conversation = conversations.find(c => c.id === activeConversationId);
    if (!conversation) return null;
    
    const originalMessage = conversation.messages.find(m => m.id === messageId);
    if (!originalMessage || originalMessage.role !== 'user') return null;
    
    // The new edited message shares the same parent as the original
    const parentId = originalMessage.parentMessageId ?? null;
    const branchId = crypto.randomUUID();
    
    const newUserMessageId = crypto.randomUUID();
    const newAssistantMessageId = crypto.randomUUID();
    
    // Use provided attachments, or preserve original attachments if none provided
    const finalAttachments = attachments ?? originalMessage.attachments;
    
    const editedUserMessage: Message = {
      id: newUserMessageId,
      role: 'user',
      content: newContent,
      timestamp: Date.now(),
      attachments: finalAttachments,
      branchId,
      parentMessageId: parentId,
    };
    
    const assistantMessage: Message = {
      id: newAssistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      mode,
      thinking: [],
      sources: [],
      artifacts: [],
      isStreaming: true,
      isComplete: false,
      branchId,
      parentMessageId: newUserMessageId,
    };
    
    // Get visible thread up to the parent (not including the original message)
    const currentBranches = branchSelections[activeConversationId] || {};
    const visibleThread = computeVisibleThread(conversation.messages, currentBranches);
    const parentIdx = visibleThread.findIndex(m => m.id === parentId);
    const historyMessages = parentIdx >= 0 ? visibleThread.slice(0, parentIdx + 1) : [];
    
    // Context for LLM = history + new edited message
    const contextMessages = [...historyMessages, editedUserMessage];
    
    // Calculate the new child index for the edited message (appending to siblings)
    const childrenMap = buildChildrenMap(conversation.messages);
    const parentKey = getParentKey(parentId);
    const existingSiblings = childrenMap[parentKey] || [];
    const newChildIndex = existingSiblings.length;
    
    // Make this new branch active
    setBranchSelections(prev => ({
      ...prev,
      [activeConversationId]: {
        ...(prev[activeConversationId] || {}),
        [parentKey]: newChildIndex,
      },
    }));
    
    // Append new messages (keep all existing)
    setConversations(prev => prev.map(c => {
      if (c.id !== activeConversationId) return c;
      return {
        ...c,
        messages: [...c.messages, editedUserMessage, assistantMessage],
        updatedAt: Date.now(),
        status: 'generating' as ConversationStatus,
      };
    }));
    
    setIsProcessing(true);
    setGeneratingConversationId(activeConversationId);
    
    return {
      conversationId: activeConversationId,
      assistantMessageId: newAssistantMessageId,
      abortSignal: abortControllerRef.current.signal,
      messages: contextMessages,
      // Include attachments for agent processing
      attachments: finalAttachments,
    };
  }, [activeConversationId, conversations, branchSelections]);

  /**
   * Retry an assistant message - creates a new branch by appending a new
   * assistant message with the same parent (the user message) as the original.
   */
  const retryMessageAndBranch = useCallback((messageId: string, mode?: ResponseMode) => {
    if (!activeConversationId) return null;
    
    abortControllerRef.current = new AbortController();
    
    const conversation = conversations.find(c => c.id === activeConversationId);
    if (!conversation) return null;
    
    const originalMessage = conversation.messages.find(m => m.id === messageId);
    if (!originalMessage || originalMessage.role !== 'assistant') return null;
    
    // The parent of an assistant message is the user message
    const userMessageId = originalMessage.parentMessageId;
    const userMessage = conversation.messages.find(m => m.id === userMessageId);
    if (!userMessage) return null;
    
    const responseMode = mode || originalMessage.mode || 'chat';
    const branchId = crypto.randomUUID();
    const newAssistantMessageId = crypto.randomUUID();
    
    const newAssistantMessage: Message = {
      id: newAssistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      mode: responseMode,
      thinking: [],
      sources: [],
      artifacts: [],
      isStreaming: true,
      isComplete: false,
      branchId,
      parentMessageId: userMessageId,
    };
    
    // Get visible thread up to and including the user message
    const currentBranches = branchSelections[activeConversationId] || {};
    const visibleThread = computeVisibleThread(conversation.messages, currentBranches);
    const userIdx = visibleThread.findIndex(m => m.id === userMessageId);
    const historyMessages = userIdx >= 0 ? visibleThread.slice(0, userIdx + 1) : [userMessage];
    
    // Calculate the new child index
    const childrenMap = buildChildrenMap(conversation.messages);
    const parentKey = getParentKey(userMessageId);
    const existingSiblings = childrenMap[parentKey] || [];
    const newChildIndex = existingSiblings.length;
    
    // Make this new branch active
    setBranchSelections(prev => ({
      ...prev,
      [activeConversationId]: {
        ...(prev[activeConversationId] || {}),
        [parentKey]: newChildIndex,
      },
    }));
    
    // Append new message (keep all existing)
    setConversations(prev => prev.map(c => {
      if (c.id !== activeConversationId) return c;
      return {
        ...c,
        messages: [...c.messages, newAssistantMessage],
        updatedAt: Date.now(),
        status: 'generating' as ConversationStatus,
      };
    }));
    
    setIsProcessing(true);
    setGeneratingConversationId(activeConversationId);
    
    return {
      conversationId: activeConversationId,
      assistantMessageId: newAssistantMessageId,
      abortSignal: abortControllerRef.current.signal,
      messages: historyMessages,
      // Include user message attachments for agent processing
      attachments: userMessage.attachments,
    };
  }, [activeConversationId, conversations, branchSelections]);

  return {
    // State
    conversations,
    activeConversation,
    activeConversationId,
    isProcessing,
    generatingConversationId,
    messageQueue,
    isActiveConversationGenerating,
    
    // Actions
    createConversation,
    selectConversation,
    deleteConversation,
    sendMessage,
    sendMessageToConversation,
    stopGeneration,
    updateAssistantMessage,
    addThinking,
    addSource,
    addImage,
    setGrounding,
    setSearchQueries,
    startArtifact,
    appendArtifactContent,
    completeArtifact,
    appendContent,
    completeMessage,
    clearCurrentMessages,
    getMessagesForLLM,
    getConversationStatus,
    
    // Branching
    editMessageAndBranch,
    retryMessageAndBranch,
    navigateToBranch,
    getVisibleMessages,
    
    // Queue management
    queueMessage,
    pauseQueuedMessage,
    resumeQueuedMessage,
    cancelQueuedMessage,
    getNextQueuedMessage,
    removeFromQueue,
  };
}
