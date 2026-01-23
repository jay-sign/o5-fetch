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
const SAVE_DEBOUNCE_MS = 1000; // Debounce localStorage writes

// Generates a title from the first user message
function generateTitle(content: string): string {
  const cleaned = content.trim().slice(0, 50);
  return cleaned.length < content.trim().length ? `${cleaned}...` : cleaned;
}

// Load conversations from localStorage
function loadConversations(): Conversation[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Reset all statuses on load and mark any streaming messages as failed
      return parsed.map((c: Conversation) => ({
        ...c,
        status: 'idle' as ConversationStatus,
        messages: c.messages.map((m: Message) => {
          // If message was streaming when page was closed/refreshed, mark as failed
          if (m.role === 'assistant' && m.isStreaming && !m.isComplete) {
            // Determine what stage it failed at
            let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
            const hasArtifacts = m.artifacts && m.artifacts.length > 0;
            const hasContent = m.content && m.content.length > 0;
            const hasSources = m.sources && m.sources.length > 0;
            
            if (hasArtifacts) failedAt = 'synthesizing';
            else if (hasContent) failedAt = 'writing';
            else if (hasSources) failedAt = 'searching';
            
            return {
              ...m,
              isStreaming: false,
              isComplete: true,
              isFailed: true,
              failedAt,
              errorMessage: 'Generation was interrupted',
            };
          }
          return m;
        }),
      }));
    }
  } catch (e) {
    console.error('Failed to load conversations:', e);
  }
  return [];
}

// Save conversations to localStorage (with error handling for quota)
function saveConversations(conversations: Conversation[]) {
  try {
    const serialized = JSON.stringify(conversations);
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (e) {
    const err = e as Error;
    console.error('Failed to save conversations:', err);
    
    // If quota exceeded, try to trim old conversations
    if (err.name === 'QuotaExceededError' || err.message.includes('quota')) {
      console.warn('Storage quota exceeded. Trimming old conversations...');
      try {
        // Keep only the 20 most recent conversations
        const trimmed = conversations.slice(0, 20);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        console.error('Failed to save even after trimming');
      }
    }
  }
}

export function useConversationStore() {
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0].id : null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Message queue for cross-chat queueing
  const [messageQueue, setMessageQueue] = useState<QueuedMessage[]>([]);
  
  // Track which conversation is currently generating
  const [generatingConversationId, setGeneratingConversationId] = useState<string | null>(null);
  
  // Abort controller for stopping generation
  const abortControllerRef = useRef<AbortController | null>(null);
  
  // Debounce timer for localStorage persistence
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Debounced persist to localStorage
  useEffect(() => {
    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    // Schedule debounced save
    saveTimeoutRef.current = setTimeout(() => {
      saveConversations(conversations);
    }, SAVE_DEBOUNCE_MS);
    
    // Cleanup
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [conversations]);
  
  // Save immediately on unmount (before page closes)
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      saveConversations(conversations);
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [conversations]);

  // Get current conversation (returns null for temp IDs - new chat state)
  const activeConversation = useMemo(() => {
    if (!activeConversationId || activeConversationId.startsWith('temp-')) return null;
    return conversations.find(c => c.id === activeConversationId) || null;
  }, [conversations, activeConversationId]);

  // Get conversation status helper
  const getConversationStatus = useCallback((conversationId: string): ConversationStatus => {
    if (generatingConversationId === conversationId) return 'generating';
    if (messageQueue.some(m => m.conversationId === conversationId && m.status === 'queued')) return 'queued';
    return 'idle';
  }, [generatingConversationId, messageQueue]);

  // Update conversation status
  const updateConversationStatus = useCallback((conversationId: string, status: ConversationStatus) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return { ...c, status };
    }));
  }, []);

  // Create new conversation - now just sets up a temporary ID without persisting
  // The actual conversation is only created when the first message is sent
  const createConversation = useCallback(() => {
    // Just generate an ID for the new conversation view
    // Don't add to conversations list yet
    const tempId = `temp-${crypto.randomUUID()}`;
    setActiveConversationId(tempId);
    return tempId;
  }, []);

  // Select a conversation
  const selectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
  }, []);

  // Delete a conversation
  const deleteConversation = useCallback((id: string) => {
    // Remove any queued messages for this conversation
    setMessageQueue(prev => prev.filter(m => m.conversationId !== id));
    
    setConversations(prev => {
      const filtered = prev.filter(c => c.id !== id);
      // If deleting active, select the next one
      if (activeConversationId === id) {
        setActiveConversationId(filtered.length > 0 ? filtered[0].id : null);
      }
      return filtered;
    });
  }, [activeConversationId]);

  // Add message to queue (for cross-chat scenarios)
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

  // Pause a queued message
  const pauseQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.map(m => 
      m.id === queueId ? { ...m, status: 'paused' as const } : m
    ));
  }, []);

  // Resume a paused message
  const resumeQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.map(m => 
      m.id === queueId ? { ...m, status: 'queued' as const } : m
    ));
  }, []);

  // Cancel a queued message
  const cancelQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => {
      const updated = prev.filter(m => m.id !== queueId);
      // Update conversation status if no more queued messages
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

  // Get next queued message to process
  const getNextQueuedMessage = useCallback((): QueuedMessage | null => {
    return messageQueue.find(m => m.status === 'queued') || null;
  }, [messageQueue]);

  // Remove processed message from queue
  const removeFromQueue = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.filter(m => m.id !== queueId));
  }, []);

  // Add user message and create assistant placeholder
  const sendMessage = useCallback((content: string, mode: ResponseMode = 'chat', attachments?: FileAttachment[]) => {
    // Create new abort controller for this generation
    abortControllerRef.current = new AbortController();
    
    let conversationId = activeConversationId;
    let existingMessages: Message[] = [];
    
    // Create new conversation if none active OR if it's a temp ID (new chat clicked but no message sent yet)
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
      // Get existing messages for context
      const existing = conversations.find(c => c.id === conversationId);
      existingMessages = existing?.messages || [];
    }

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: Date.now(),
      attachments,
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
    };

    // Build the full messages array for LLM context (includes the new user message)
    const allMessages = [...existingMessages, userMessage];

    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      
      // Update title if this is the first message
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
  }, [activeConversationId, conversations]);

  // Send message to a specific conversation (for queue processing)
  const sendMessageToConversation = useCallback((conversationId: string, content: string, mode: ResponseMode = 'chat') => {
    // Create new abort controller for this generation
    abortControllerRef.current = new AbortController();

    // Get existing messages for context
    const existing = conversations.find(c => c.id === conversationId);
    const existingMessages = existing?.messages || [];

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: Date.now(),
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
    };

    // Build the full messages array for LLM context
    const allMessages = [...existingMessages, userMessage];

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
  }, [conversations]);

  // Stop generation - CRITICAL: Must reset ALL processing state immediately
  const stopGeneration = useCallback(() => {
    // 1. Abort the signal first (stops async operations)
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    
    // 2. Clear processing flags IMMEDIATELY (this controls the UI button)
    setIsProcessing(false);
    const stoppingConvoId = generatingConversationId;
    setGeneratingConversationId(null);
    
    // 3. Then update the conversation state
    if (stoppingConvoId) {
      setConversations(prev => prev.map(c => {
        if (c.id !== stoppingConvoId) return c;
        return {
          ...c,
          status: 'idle' as ConversationStatus,
          messages: c.messages.map(m => {
            if (m.isStreaming) {
              // Determine what stage we stopped at
              let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
              const hasArtifacts = m.artifacts && m.artifacts.length > 0;
              const hasContent = m.content && m.content.length > 0;
              const hasSources = m.sources && m.sources.length > 0;
              
              if (hasArtifacts) failedAt = 'synthesizing';
              else if (hasContent) failedAt = 'writing';
              else if (hasSources) failedAt = 'searching';
              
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

  // Update assistant message during streaming
  const updateAssistantMessage = useCallback((
    conversationId: string,
    messageId: string,
    updates: Partial<Message>
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return { ...m, ...updates };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  // Add or update thinking step - streams content to existing topic or creates new
  // Handles empty content gracefully - only creates entry when there's content OR when topic changes
  const addThinking = useCallback((
    conversationId: string,
    messageId: string,
    topic: string | undefined,
    thought: string
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          
          const existingThinking = m.thinking || [];
          const lastThought = existingThinking[existingThinking.length - 1];
          
          // If same topic as last thought, append content (streaming update)
          if (lastThought && lastThought.topic === topic) {
            // Only update if there's content to add
            if (thought) {
              return {
                ...m,
                thinking: [
                  ...existingThinking.slice(0, -1),
                  { ...lastThought, content: lastThought.content + thought }
                ],
              };
            }
            // Empty content with same topic - no change needed
            return m;
          }
          
          // New topic - create new entry (even if content is empty, to show the stage label)
          // But if content is empty and we already have a thought, just update the last topic
          if (!thought && lastThought && !lastThought.content) {
            // Update the topic of the last empty thought instead of creating another empty one
            return {
              ...m,
              thinking: [
                ...existingThinking.slice(0, -1),
                { ...lastThought, topic, timestamp: Date.now() }
              ],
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

  // Add source
  const addSource = useCallback((
    conversationId: string,
    messageId: string,
    source: Source
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            sources: [...(m.sources || []), source],
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  // Add image
  const addImage = useCallback((
    conversationId: string,
    messageId: string,
    image: ImageSource
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            images: [...(m.images || []), image],
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  // Set grounding metadata on a message
  const setGrounding = useCallback((
    conversationId: string,
    messageId: string,
    grounding: GroundingMetadata
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            grounding,
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  // Set search queries (part of grounding, shown during research phase)
  const setSearchQueries = useCallback((
    conversationId: string,
    messageId: string,
    queries: string[]
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          const existingGrounding = m.grounding || {
            webSearchQueries: [],
            groundingChunks: [],
            groundingSupports: [],
          };
          return {
            ...m,
            grounding: {
              ...existingGrounding,
              webSearchQueries: queries,
            },
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);
  const startArtifact = useCallback((
    conversationId: string,
    messageId: string,
    name: string
  ): string => {
    const artifactId = crypto.randomUUID();
    const artifact: Artifact = {
      id: artifactId,
      name,
      content: '',
      createdAt: Date.now(),
      isStreaming: true,
    };

    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            artifacts: [...(m.artifacts || []), artifact],
          };
        }),
        updatedAt: Date.now(),
      };
    }));

    return artifactId;
  }, []);

  // Append content to artifact
  const appendArtifactContent = useCallback((
    conversationId: string,
    messageId: string,
    artifactId: string,
    content: string
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            artifacts: (m.artifacts || []).map(a => {
              if (a.id !== artifactId) return a;
              return { ...a, content: a.content + content };
            }),
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  // Complete artifact streaming
  const completeArtifact = useCallback((
    conversationId: string,
    messageId: string,
    artifactId: string
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            artifacts: (m.artifacts || []).map(a => {
              if (a.id !== artifactId) return a;
              return { ...a, isStreaming: false };
            }),
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  // Stream content to assistant message (for chat mode)
  const appendContent = useCallback((
    conversationId: string,
    messageId: string,
    content: string
  ) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          return { ...m, content: m.content + content };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  // Complete the message - ensures all generating state is cleared
  const completeMessage = useCallback((
    conversationId: string,
    messageId: string
  ) => {
    // Clear abort controller first
    abortControllerRef.current = null;
    
    // Clear processing state immediately (before conversation update)
    setIsProcessing(false);
    setGeneratingConversationId(null);
    
    // Then update conversation state
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      
      // Find the message and check if already complete (prevent double completion)
      const message = c.messages.find(m => m.id === messageId);
      if (message?.isComplete) return c;
      
      return {
        ...c,
        status: 'idle' as ConversationStatus,
        messages: c.messages.map(m => {
          if (m.id !== messageId) return m;
          // Mark all artifacts as complete too
          const completedArtifacts = (m.artifacts || []).map(a => ({
            ...a,
            isStreaming: false,
          }));
          return { 
            ...m, 
            isStreaming: false, 
            isComplete: true,
            artifacts: completedArtifacts,
          };
        }),
        updatedAt: Date.now(),
      };
    }));
  }, []);

  // Clear current conversation messages (for retry)
  const clearCurrentMessages = useCallback(() => {
    if (!activeConversationId) return;
    setConversations(prev => prev.map(c => {
      if (c.id !== activeConversationId) return c;
      return { ...c, messages: [], updatedAt: Date.now(), status: 'idle' as ConversationStatus };
    }));
    setIsProcessing(false);
  }, [activeConversationId]);

  // Get messages formatted for LLM context with artifact awareness
  const getMessagesForLLM = useCallback(() => {
    if (!activeConversation) return [];
    
    return activeConversation.messages.map(m => {
      // For user messages, just return content
      if (m.role === 'user') {
        return { role: m.role, content: m.content };
      }
      
      // For assistant messages, include artifact content as first-class context
      let content = m.content || '';
      
      if (m.artifacts && m.artifacts.length > 0) {
        const artifactContext = m.artifacts
          .map(a => `\n📄 [ARTIFACT: ${a.name}]\n${a.content}`)
          .join('\n\n');
        content = content + artifactContext;
      }
      
      return { role: m.role, content };
    });
  }, [activeConversation]);

  // Check if the active conversation is currently generating
  // Both must be non-null AND equal - prevents false positive when both are null
  const isActiveConversationGenerating = useMemo(() => {
    return generatingConversationId !== null && generatingConversationId === activeConversationId;
  }, [generatingConversationId, activeConversationId]);

  // ============================================================================
  // BRANCHING FUNCTIONS
  // ============================================================================

  /**
   * Edit a user message and create a new branch.
   * This copies the conversation history up to the edited message,
   * replaces the message content, and prepares for a new response.
   */
  const editMessageAndBranch = useCallback((
    messageId: string,
    newContent: string,
    mode: ResponseMode = 'chat',
    attachments?: FileAttachment[]
  ) => {
    if (!activeConversationId) return null;
    
    // Create new abort controller for this generation
    abortControllerRef.current = new AbortController();
    
    const conversation = conversations.find(c => c.id === activeConversationId);
    if (!conversation) return null;
    
    const messageIndex = conversation.messages.findIndex(m => m.id === messageId);
    if (messageIndex === -1) return null;
    
    const originalMessage = conversation.messages[messageIndex];
    if (originalMessage.role !== 'user') return null; // Only user messages can be edited
    
    // Generate new IDs for the branched messages
    const newUserMessageId = crypto.randomUUID();
    const newAssistantMessageId = crypto.randomUUID();
    const branchId = crypto.randomUUID();
    
    // Get all messages BEFORE the edited one (the history to keep)
    const historyMessages = conversation.messages.slice(0, messageIndex);
    
    // Create the new edited user message
    const editedUserMessage: Message = {
      id: newUserMessageId,
      role: 'user',
      content: newContent,
      timestamp: Date.now(),
      attachments,
      branchId,
      parentMessageId: originalMessage.parentMessageId,
      siblingIds: [originalMessage.id, newUserMessageId], // Will be updated
      siblingIndex: 1, // This is the second version
    };
    
    // Create a placeholder assistant message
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
    
    // Update the original message's sibling info
    const updatedOriginalMessage: Message = {
      ...originalMessage,
      siblingIds: [originalMessage.id, newUserMessageId],
      siblingIndex: 0,
    };
    
    // Build context messages for LLM (history + edited message)
    const contextMessages = [...historyMessages, editedUserMessage];
    
    // Update conversations - we keep the old branch and add the new one
    // The visible messages will be: history + new user message + new assistant placeholder
    setConversations(prev => prev.map(c => {
      if (c.id !== activeConversationId) return c;
      
      // Update all messages, inserting the branch data
      const updatedMessages = [
        ...historyMessages,
        updatedOriginalMessage, // Update original with sibling info
        editedUserMessage,
        assistantMessage,
      ];
      
      return {
        ...c,
        messages: updatedMessages,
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
    };
  }, [activeConversationId, conversations]);

  /**
   * Retry an assistant message by creating a new branch.
   * Keeps the original response and generates a new alternative.
   */
  const retryMessageAndBranch = useCallback((
    messageId: string,
    mode?: ResponseMode
  ) => {
    if (!activeConversationId) return null;
    
    // Create new abort controller for this generation
    abortControllerRef.current = new AbortController();
    
    const conversation = conversations.find(c => c.id === activeConversationId);
    if (!conversation) return null;
    
    const messageIndex = conversation.messages.findIndex(m => m.id === messageId);
    if (messageIndex === -1) return null;
    
    const originalMessage = conversation.messages[messageIndex];
    if (originalMessage.role !== 'assistant') return null;
    
    // Find the preceding user message to get context
    let userMessageIndex = -1;
    for (let i = messageIndex - 1; i >= 0; i--) {
      if (conversation.messages[i].role === 'user') {
        userMessageIndex = i;
        break;
      }
    }
    
    if (userMessageIndex === -1) return null;
    
    const userMessage = conversation.messages[userMessageIndex];
    const responseMode = mode || originalMessage.mode || 'chat';
    
    // Generate new IDs
    const newAssistantMessageId = crypto.randomUUID();
    const branchId = crypto.randomUUID();
    
    // Get history up to and including the user message
    const historyMessages = conversation.messages.slice(0, userMessageIndex + 1);
    
    // Create new assistant message placeholder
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
      parentMessageId: userMessage.id,
      siblingIds: [originalMessage.id, newAssistantMessageId],
      siblingIndex: 1,
    };
    
    // Update original message's sibling info
    const updatedOriginalMessage: Message = {
      ...originalMessage,
      siblingIds: [originalMessage.id, newAssistantMessageId],
      siblingIndex: 0,
    };
    
    // Context for LLM
    const contextMessages = historyMessages;
    
    // Update conversations
    setConversations(prev => prev.map(c => {
      if (c.id !== activeConversationId) return c;
      
      const updatedMessages = [
        ...historyMessages,
        updatedOriginalMessage,
        newAssistantMessage,
      ];
      
      return {
        ...c,
        messages: updatedMessages,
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
    };
  }, [activeConversationId, conversations]);

  /**
   * Navigate to a specific branch at a message point.
   * Updates the visible message thread to follow the selected branch.
   */
  const navigateToBranch = useCallback((
    messageId: string,
    branchIndex: number
  ) => {
    if (!activeConversationId) return;
    
    const conversation = conversations.find(c => c.id === activeConversationId);
    if (!conversation) return;
    
    // Find the message
    const message = conversation.messages.find(m => m.id === messageId);
    if (!message || !message.siblingIds || branchIndex >= message.siblingIds.length) return;
    
    const targetSiblingId = message.siblingIds[branchIndex];
    if (targetSiblingId === messageId) return; // Already viewing this branch
    
    // Find the target sibling message
    const targetMessage = conversation.messages.find(m => m.id === targetSiblingId);
    if (!targetMessage) return;
    
    // We need to reorder messages to show the selected branch as the "active" one
    // Get the parent message index to understand where in the tree we are
    const parentId = message.parentMessageId;
    
    setConversations(prev => prev.map(c => {
      if (c.id !== activeConversationId) return c;
      
      // Find all messages at this branch point
      const siblingMessages = c.messages.filter(m => 
        message.siblingIds?.includes(m.id)
      );
      
      // Update sibling indices to reflect the new active branch
      const updatedMessages = c.messages.map(m => {
        if (message.siblingIds?.includes(m.id)) {
          const newIndex = message.siblingIds.indexOf(m.id);
          return {
            ...m,
            siblingIndex: newIndex,
          };
        }
        return m;
      });
      
      // For now, we keep all messages but update the indices
      // A more sophisticated implementation would filter to show only the active branch path
      
      return {
        ...c,
        messages: updatedMessages,
        updatedAt: Date.now(),
      };
    }));
  }, [activeConversationId, conversations]);

  /**
   * Get the visible message thread following the active branch at each point.
   * This filters the full message array to show only the active branch path.
   */
  const getVisibleMessages = useCallback((): Message[] => {
    if (!activeConversation) return [];
    
    const messages = activeConversation.messages;
    const visible: Message[] = [];
    const seenParents = new Set<string>();
    
    // For now, show messages that are either:
    // 1. The first in their sibling group (index 0)
    // 2. Or the most recently active branch
    // This is a simplified implementation - full implementation would track active branch per node
    
    for (const message of messages) {
      // If message has siblings, only show if it's the active one (highest index for now)
      if (message.siblingIds && message.siblingIds.length > 1) {
        const maxIndex = message.siblingIds.length - 1;
        // Show the latest branch (most recently created)
        if (message.siblingIndex === maxIndex) {
          visible.push(message);
        }
      } else {
        visible.push(message);
      }
    }
    
    return visible;
  }, [activeConversation]);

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
