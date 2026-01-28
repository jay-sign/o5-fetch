import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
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
  GroundingMetadata,
  Project
} from '@/types/conversation';

const STORAGE_KEY = 'o5-fetch-conversations';
const PROJECTS_STORAGE_KEY = 'o5-fetch-projects';
const SAVE_DEBOUNCE_MS = 1000;

// ============================================================================
// TREE HELPERS
// ============================================================================

const ROOT_KEY = '__root__';

function getParentKey(parentMessageId: string | null | undefined): string {
  return parentMessageId ?? ROOT_KEY;
}

function buildChildrenMap(messages: Message[]): Record<string, Message[]> {
  const map: Record<string, Message[]> = {};
  for (const m of messages) {
    const key = getParentKey(m.parentMessageId);
    if (!map[key]) map[key] = [];
    map[key].push(m);
  }
  for (const key of Object.keys(map)) {
    map[key].sort((a, b) => a.timestamp - b.timestamp);
  }
  return map;
}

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
    
    const requestedIndex = activeBranches[currentParentKey];
    const index = Math.max(0, Math.min(requestedIndex ?? (siblings.length - 1), siblings.length - 1));
    const chosen = siblings[index];
    
    if (visited.has(chosen.id)) break;
    visited.add(chosen.id);
    
    visible.push({
      ...chosen,
      siblingIds: siblings.map(s => s.id),
      siblingIndex: index,
    });
    
    currentParentKey = chosen.id;
  }
  
  return visible;
}

// ============================================================================
// STORAGE HELPERS
// ============================================================================

function generateTitle(content: string, attachments?: FileAttachment[]): string {
  const trimmedContent = content.trim();
  
  // If there's text content, use it
  if (trimmedContent) {
    const cleaned = trimmedContent.slice(0, 50);
    return cleaned.length < trimmedContent.length ? `${cleaned}...` : cleaned;
  }
  
  // If no text but has attachments, generate title from attachments
  if (attachments && attachments.length > 0) {
    if (attachments.length === 1) {
      // Single attachment: use filename (truncated if needed)
      const filename = attachments[0].name;
      const cleaned = filename.slice(0, 40);
      return cleaned.length < filename.length ? `${cleaned}...` : filename;
    } else {
      // Multiple attachments: show count
      return `${attachments.length} files`;
    }
  }
  
  // Fallback
  return 'New conversation';
}

/**
 * Clean up any incomplete/streaming messages on load.
 * This handles cases where the app was refreshed mid-generation.
 */
function cleanupIncompleteMessages(messages: Message[]): Message[] {
  return messages.map((m, mIdx, arr) => {
    // If parentMessageId is missing after persistence (some backends may drop null),
    // we must be careful not to "rewire" branched messages into a flat chain.
    //
    // Heuristic:
    // - For edited user branches (branchId present), a missing parent should be treated as root (null)
    //   rather than inferred as previous array item (which destroys the tree).
    // - For non-branch messages, keep the legacy sequential inference so old data still loads.
    const inferredParent = m.parentMessageId !== undefined
      ? m.parentMessageId
      : (m.branchId && m.role === 'user')
        ? null
        : (mIdx === 0 ? null : arr[mIdx - 1]?.id ?? null);
    
    // Clean up incomplete assistant messages
    if (m.role === 'assistant' && (m.isStreaming || !m.isComplete)) {
      let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
      if (m.artifacts && m.artifacts.length > 0) failedAt = 'synthesizing';
      else if (m.content && m.content.length > 0) failedAt = 'writing';
      else if (m.sources && m.sources.length > 0) failedAt = 'searching';
      
      // Also clean up any streaming artifacts
      const cleanedArtifacts = (m.artifacts || []).map(a => ({
        ...a,
        isStreaming: false,
      }));
      
      return {
        ...m,
        parentMessageId: inferredParent,
        isStreaming: false,
        isComplete: true,
        isFailed: true,
        failedAt,
        errorMessage: 'Generation was interrupted',
        artifacts: cleanedArtifacts,
      };
    }
    
    // Even for complete messages, ensure artifacts aren't stuck streaming
    if (m.artifacts && m.artifacts.some(a => a.isStreaming)) {
      return {
        ...m,
        parentMessageId: inferredParent,
        artifacts: m.artifacts.map(a => ({ ...a, isStreaming: false })),
      };
    }
    
    return { ...m, parentMessageId: inferredParent };
  });
}

/**
 * Normalize messages coming from persistence/sync WITHOUT mutating active generation state.
 *
 * Why this exists:
 * - cleanupIncompleteMessages() is intentionally aggressive (it marks any incomplete/streaming
 *   assistant message as failed) and is meant for *cold start* recovery after refresh.
 * - During live cloud sync, we may receive our own in-progress streaming messages. If we ran
 *   cleanupIncompleteMessages() on those, the UI would incorrectly flip to "failed" while
 *   generation continues locally.
 */
function normalizeMessagesForSync(messages: Message[]): Message[] {
  return messages.map((m, mIdx, arr) => {
    const inferredParent = m.parentMessageId !== undefined
      ? m.parentMessageId
      : (m.branchId && m.role === 'user')
        ? null
        : (mIdx === 0 ? null : arr[mIdx - 1]?.id ?? null);

    // Keep current streaming / completion flags exactly as stored.
    // Only repair obviously inconsistent states.
    const normalized: Message = {
      ...m,
      parentMessageId: inferredParent,
      // If a message is marked complete, it cannot be streaming.
      ...(m.isComplete ? { isStreaming: false } : {}),
    };

    // Ensure artifacts never remain stuck streaming once the message is complete
    // (or once the message itself is not streaming).
    if (normalized.artifacts && normalized.artifacts.some(a => a.isStreaming)) {
      const shouldStopArtifacts = !!normalized.isComplete || !normalized.isStreaming;
      if (shouldStopArtifacts) {
        return {
          ...normalized,
          artifacts: normalized.artifacts.map(a => ({ ...a, isStreaming: false })),
        };
      }
    }

    return normalized;
  });
}

function loadConversations(): Conversation[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return parsed.map((c: Conversation) => ({
        ...c,
        status: 'idle' as ConversationStatus,
        messages: cleanupIncompleteMessages(c.messages),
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
// CONTEXT TYPE
// ============================================================================

interface ConversationStoreType {
  // State
  conversations: Conversation[];
  activeConversation: Conversation | null;
  activeConversationId: string | null;
  isProcessing: boolean;
  generatingConversationId: string | null;
  messageQueue: QueuedMessage[];
  isActiveConversationGenerating: boolean;
  projects: Project[];
  
  // Actions
  createConversation: () => string;
  selectConversation: (id: string) => void;
  deleteConversation: (id: string) => void;
  sendMessage: (content: string, mode: ResponseMode, attachments?: FileAttachment[]) => {
    conversationId: string;
    assistantMessageId: string;
    abortSignal: AbortSignal;
    messages: Message[];
  };
  sendMessageToConversation: (conversationId: string, content: string, mode: ResponseMode) => {
    conversationId: string;
    assistantMessageId: string;
    abortSignal: AbortSignal;
    messages: Message[];
  };
  stopGeneration: () => void;
  forceStopProcessing: () => void;
  startContinuation: (conversationId: string, messageId: string) => {
    abortSignal: AbortSignal;
    messages: Message[];
  } | null;
  updateAssistantMessage: (conversationId: string, messageId: string, updates: Partial<Message>) => void;
  addThinking: (conversationId: string, messageId: string, topic: string | undefined, thought: string) => void;
  addSource: (conversationId: string, messageId: string, source: Source) => void;
  addImage: (conversationId: string, messageId: string, image: ImageSource) => void;
  setGrounding: (conversationId: string, messageId: string, grounding: GroundingMetadata) => void;
  setSearchQueries: (conversationId: string, messageId: string, queries: string[]) => void;
  startArtifact: (conversationId: string, messageId: string, name: string) => string;
  appendArtifactContent: (conversationId: string, messageId: string, artifactId: string, content: string) => void;
  completeArtifact: (conversationId: string, messageId: string, artifactId: string) => void;
  appendContent: (conversationId: string, messageId: string, content: string) => void;
  completeMessage: (conversationId: string, messageId: string) => void;
  clearCurrentMessages: () => void;
  getMessagesForLLM: () => { role: string; content: string }[];
  getConversationStatus: (conversationId: string) => ConversationStatus;
  replaceConversations: (newConversations: Conversation[]) => void;
  clearConversations: () => void;
  
  // Mode persistence
  setPreferredMode: (conversationId: string, mode: ResponseMode) => void;
  getPreferredMode: (conversationId: string | null) => ResponseMode;
  
  // Research usage tracking
  hasUsedResearch: (conversationId: string | null) => boolean;
  markResearchUsed: (conversationId: string) => void;
  
  // Branching
  editMessageAndBranch: (messageId: string, newContent: string, mode?: ResponseMode, attachments?: FileAttachment[]) => {
    conversationId: string;
    assistantMessageId: string;
    abortSignal: AbortSignal;
    messages: Message[];
    attachments?: FileAttachment[];
  } | null;
  retryMessageAndBranch: (messageId: string, mode?: ResponseMode) => {
    conversationId: string;
    assistantMessageId: string;
    abortSignal: AbortSignal;
    messages: Message[];
    attachments?: FileAttachment[];
  } | null;
  navigateToBranch: (messageId: string, branchIndex: number) => void;
  getVisibleMessages: () => Message[];
  
  // Queue management
  queueMessage: (conversationId: string, content: string, mode: ResponseMode) => string;
  pauseQueuedMessage: (queueId: string) => void;
  resumeQueuedMessage: (queueId: string) => void;
  cancelQueuedMessage: (queueId: string) => void;
  getNextQueuedMessage: () => QueuedMessage | null;
  removeFromQueue: (queueId: string) => void;
  
  // Organization features
  renameConversation: (conversationId: string, newTitle: string) => void;
  togglePinConversation: (conversationId: string) => void;
  moveConversationToProject: (conversationId: string, projectId: string | null) => void;
  
  // Project management
  createProject: (name: string, icon?: import('@/types/conversation').ProjectIcon, color?: import('@/types/conversation').ProjectColor, customColor?: string) => string;
  renameProject: (projectId: string, newName: string) => void;
  deleteProject: (projectId: string) => void;
  updateProject: (projectId: string, updates: Partial<Pick<import('@/types/conversation').Project, 'icon' | 'color' | 'customColor'>>) => void;
  replaceProjects: (newProjects: Project[]) => void;
}

const ConversationContext = createContext<ConversationStoreType | null>(null);

export function useConversationStore(): ConversationStoreType {
  const context = useContext(ConversationContext);
  if (!context) {
    throw new Error('useConversationStore must be used within a ConversationProvider');
  }
  return context;
}

// ============================================================================
// PROVIDER
// ============================================================================

export function ConversationProvider({ children }: { children: React.ReactNode }) {
  // Start with empty conversations - Firebase sync will populate if user is logged in
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0].id : null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [messageQueue, setMessageQueue] = useState<QueuedMessage[]>([]);
  const [generatingConversationId, setGeneratingConversationId] = useState<string | null>(null);
  const [branchSelections, setBranchSelections] = useState<Record<string, Record<string, number>>>({});
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const stored = localStorage.getItem(PROJECTS_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  
  const abortControllerRef = useRef<AbortController | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const projectsSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const didMountCleanupRef = useRef(false);

  // SAFETY: On initial mount, ensure no stale processing state
  // This handles edge cases where the page was refreshed mid-generation
  useEffect(() => {
    if (didMountCleanupRef.current) return;
    didMountCleanupRef.current = true;
    
    // Force clean state on mount
    setIsProcessing(false);
    setGeneratingConversationId(null);
    abortControllerRef.current = null;
    
    // Ensure all loaded conversations have clean message states
    setConversations(prev => prev.map(c => ({
      ...c,
      status: 'idle' as ConversationStatus,
      messages: cleanupIncompleteMessages(c.messages),
    })));
    
    console.log('[ConversationContext] Cleaned up stale generation states on mount');
  }, []);

  // Debounced persist to localStorage (backup)
  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => saveConversations(conversations), SAVE_DEBOUNCE_MS);
    return () => { if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current); };
  }, [conversations]);

  // Debounced persist projects to localStorage
  useEffect(() => {
    if (projectsSaveTimeoutRef.current) clearTimeout(projectsSaveTimeoutRef.current);
    projectsSaveTimeoutRef.current = setTimeout(() => {
      try {
        localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
      } catch (e) {
        console.error('Failed to save projects:', e);
      }
    }, SAVE_DEBOUNCE_MS);
    return () => { if (projectsSaveTimeoutRef.current) clearTimeout(projectsSaveTimeoutRef.current); };
  }, [projects]);
  
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveConversations(conversations);
      if (projectsSaveTimeoutRef.current) clearTimeout(projectsSaveTimeoutRef.current);
      try {
        localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
      } catch { /* ignore */ }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [conversations, projects]);

  // Replace all conversations (used by Firebase sync)
  const replaceConversations = useCallback((newConversations: Conversation[]) => {
    const cleanedConversations = newConversations.map(c => ({
      ...c,
      status: 'idle' as ConversationStatus,
      // IMPORTANT: Do not run cleanupIncompleteMessages() here.
      // That recovery logic is for cold-start refreshes only; during live sync it can
      // incorrectly mark in-progress generations as failed.
      messages: normalizeMessagesForSync(c.messages),
    }));
    
    setConversations(cleanedConversations);
    setActiveConversationId(prev => {
      // Preserve temp IDs (new chat state) - don't override with existing conversation
      if (prev?.startsWith('temp-')) {
        return prev;
      }
      // Keep current selection if it exists in new data, otherwise select first
      if (prev && cleanedConversations.find(c => c.id === prev)) {
        return prev;
      }
      return cleanedConversations.length > 0 ? cleanedConversations[0].id : null;
    });
    // Also save to localStorage as backup
    saveConversations(cleanedConversations);
  }, []);

  // Clear all conversations (used on logout)
  const clearConversations = useCallback(() => {
    setConversations([]);
    setActiveConversationId(null);
    setBranchSelections({});
    setMessageQueue([]);
    setIsProcessing(false);
    setGeneratingConversationId(null);
    // Clear localStorage
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('Failed to clear localStorage:', e);
    }
  }, []);

  const activeConversation = useMemo(() => {
    if (!activeConversationId || activeConversationId.startsWith('temp-')) return null;
    return conversations.find(c => c.id === activeConversationId) || null;
  }, [conversations, activeConversationId]);

  const activeBranches = useMemo(() => {
    return activeConversationId ? (branchSelections[activeConversationId] || {}) : {};
  }, [activeConversationId, branchSelections]);

  const getVisibleMessages = useCallback((): Message[] => {
    if (!activeConversation) return [];
    return computeVisibleThread(activeConversation.messages, activeBranches);
  }, [activeConversation, activeBranches]);

  const navigateToBranch = useCallback((messageId: string, branchIndex: number) => {
    if (!activeConversationId || !activeConversation) return;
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

  const getConversationStatus = useCallback((conversationId: string): ConversationStatus => {
    if (generatingConversationId === conversationId) return 'generating';
    if (messageQueue.some(m => m.conversationId === conversationId && m.status === 'queued')) return 'queued';
    return 'idle';
  }, [generatingConversationId, messageQueue]);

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

  // Mode persistence - save user's preferred mode per conversation
  const setPreferredMode = useCallback((conversationId: string, mode: ResponseMode) => {
    setConversations(prev => prev.map(c => 
      c.id === conversationId ? { ...c, preferredMode: mode, updatedAt: Date.now() } : c
    ));
  }, []);

  /**
   * Get the preferred mode for a conversation.
   * - New chats default to 'research'
   * - If user explicitly set a mode, use it
   * - If research was executed, default to 'chat'
   */
  const getPreferredMode = useCallback((conversationId: string | null): ResponseMode => {
    if (!conversationId || conversationId.startsWith('temp-')) {
      return 'research'; // New chats default to research
    }
    const conversation = conversations.find(c => c.id === conversationId);
    
    // If user has explicitly set a mode, use it
    if (conversation?.preferredMode !== undefined) {
      return conversation.preferredMode;
    }
    
    // If research was executed, default to chat mode
    if (conversation?.researchExecutedAt) {
      return 'chat';
    }
    
    // First time in this chat - default to research
    return 'research';
  }, [conversations]);

  /**
   * Check if research has been executed in a conversation.
   * Uses researchExecutedAt as the single source of truth.
   */
  const hasUsedResearch = useCallback((conversationId: string | null): boolean => {
    if (!conversationId || conversationId.startsWith('temp-')) {
      return false;
    }
    const conversation = conversations.find(c => c.id === conversationId);
    if (!conversation) return false;
    
    // Single source of truth: researchExecutedAt timestamp
    return !!conversation.researchExecutedAt;
  }, [conversations]);

  /**
   * Mark research as executed for a conversation.
   * Called ONLY when the research pipeline actually starts.
   * Sets researchExecutedAt timestamp as proof of execution.
   */
  const markResearchUsed = useCallback((conversationId: string) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      // Only set if not already set (idempotent)
      if (c.researchExecutedAt) return c;
      return { 
        ...c, 
        researchExecutedAt: Date.now(),
        updatedAt: Date.now(),
      };
    }));
  }, []);
  // Queue management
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
    return queuedMessage.id;
  }, []);

  const pauseQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.map(m => m.id === queueId ? { ...m, status: 'paused' as const } : m));
  }, []);

  const resumeQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.map(m => m.id === queueId ? { ...m, status: 'queued' as const } : m));
  }, []);

  const cancelQueuedMessage = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.filter(m => m.id !== queueId));
  }, []);

  const getNextQueuedMessage = useCallback((): QueuedMessage | null => {
    return messageQueue.find(m => m.status === 'queued') || null;
  }, [messageQueue]);

  const removeFromQueue = useCallback((queueId: string) => {
    setMessageQueue(prev => prev.filter(m => m.id !== queueId));
  }, []);

  // ============================================================================
  // ORGANIZATION FEATURES
  // ============================================================================

  const renameConversation = useCallback((conversationId: string, newTitle: string) => {
    setConversations(prev => prev.map(c =>
      c.id === conversationId ? { ...c, customTitle: newTitle, updatedAt: Date.now() } : c
    ));
  }, []);

  const togglePinConversation = useCallback((conversationId: string) => {
    setConversations(prev => prev.map(c =>
      c.id === conversationId ? { ...c, isPinned: !c.isPinned, updatedAt: Date.now() } : c
    ));
  }, []);

  const moveConversationToProject = useCallback((conversationId: string, projectId: string | null) => {
    setConversations(prev => prev.map(c =>
      c.id === conversationId ? { ...c, projectId: projectId ?? undefined, updatedAt: Date.now() } : c
    ));
  }, []);

  // ============================================================================
  // PROJECT MANAGEMENT
  // ============================================================================

  const createProject = useCallback((name: string, icon?: import('@/types/conversation').ProjectIcon, color?: import('@/types/conversation').ProjectColor, customColor?: string) => {
    const newProject: Project = {
      id: crypto.randomUUID(),
      name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      order: projects.length,
      icon: icon || 'folder',
      color: color || 'blue',
      customColor: color === 'custom' ? customColor : undefined,
    };
    setProjects(prev => [...prev, newProject]);
    return newProject.id;
  }, [projects.length]);

  const renameProject = useCallback((projectId: string, newName: string) => {
    setProjects(prev => prev.map(p =>
      p.id === projectId ? { ...p, name: newName, updatedAt: Date.now() } : p
    ));
  }, []);

  const deleteProject = useCallback((projectId: string) => {
    // Remove project but keep conversations (just unassign them)
    setConversations(prev => prev.map(c =>
      c.projectId === projectId ? { ...c, projectId: undefined, updatedAt: Date.now() } : c
    ));
    setProjects(prev => prev.filter(p => p.id !== projectId));
  }, []);

  const updateProject = useCallback((projectId: string, updates: Partial<Pick<Project, 'icon' | 'color'>>) => {
    setProjects(prev => prev.map(p =>
      p.id === projectId ? { ...p, ...updates, updatedAt: Date.now() } : p
    ));
  }, []);

  const replaceProjects = useCallback((newProjects: Project[]) => {
    setProjects(newProjects);
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(newProjects));
    } catch { /* ignore */ }
  }, []);


  // Send message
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
        title: generateTitle(content, attachments),
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        status: 'generating',
        // NOTE: Do NOT set hasUsedResearch here - it should only be set when
        // research pipeline actually runs (via markResearchUsed callback)
        // The model may decide to use chat mode even if user selected research
      };
      setConversations(prev => [newConversation, ...prev]);
      setActiveConversationId(conversationId);
    } else {
      const existing = conversations.find(c => c.id === conversationId);
      existingMessages = existing?.messages || [];
      currentBranches = branchSelections[conversationId!] || {};
    }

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

    const allMessages = [...visibleThread, userMessage];

    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      const isFirstMessage = c.messages.length === 0;
      return {
        ...c,
        title: isFirstMessage ? generateTitle(content, attachments) : c.title,
        messages: [...c.messages, userMessage, assistantMessage],
        updatedAt: Date.now(),
        status: 'generating' as ConversationStatus,
      };
    }));

    setIsProcessing(true);
    setGeneratingConversationId(conversationId);
    
    return { 
      conversationId: conversationId!, 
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

  const stopGeneration = useCallback(() => {
    // Wrap abort in try-catch to suppress 'BodyStreamBuffer was aborted' errors
    // These are expected when the user intentionally stops generation
    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch (e) {
        // Suppress abort-related errors - they're expected
        console.debug('[stopGeneration] Abort signal sent');
      }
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

  // Force stop processing state without affecting messages
  // Used by useChat's finally block to ensure we never get stuck
  const forceStopProcessing = useCallback(() => {
    // IMPORTANT:
    // Do NOT abort here.
    // This AbortController ref is shared across generations. If a generation completes
    // (or is marked complete) and the user quickly starts a new one, the new generation
    // will replace abortControllerRef.current. Aborting here can then cancel the NEW
    // request, causing the "signal is aborted without reason" / broken edit & retry.
    //
    // Explicit user stop uses stopGeneration(), which DOES abort.
    abortControllerRef.current = null;
    setIsProcessing(false);
    setGeneratingConversationId(null);
  }, []);
  
  // Start a continuation - sets up abort controller and processing state for continuing a failed message
  const startContinuation = useCallback((conversationId: string, messageId: string): { abortSignal: AbortSignal; messages: Message[] } | null => {
    const conversation = conversations.find(c => c.id === conversationId);
    if (!conversation) return null;
    
    const messageIndex = conversation.messages.findIndex(m => m.id === messageId);
    if (messageIndex <= 0) return null;
    
    // Set up new abort controller
    abortControllerRef.current = new AbortController();
    
    // Get the visible thread up to the user message before this assistant message
    const currentBranches = branchSelections[conversationId] || {};
    const visibleThread = computeVisibleThread(conversation.messages, currentBranches);
    const assistantIdx = visibleThread.findIndex(m => m.id === messageId);
    const messagesForContext = assistantIdx > 0 ? visibleThread.slice(0, assistantIdx) : [];
    
    // Update conversation status
    setConversations(prev => prev.map(c => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        status: 'generating' as ConversationStatus,
        updatedAt: Date.now(),
      };
    }));
    
    setIsProcessing(true);
    setGeneratingConversationId(conversationId);
    
    return {
      abortSignal: abortControllerRef.current.signal,
      messages: messagesForContext,
    };
  }, [conversations, branchSelections]);

  // Message update functions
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

  // Branching functions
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
    
    const parentId = originalMessage.parentMessageId ?? null;
    const branchId = crypto.randomUUID();
    
    const newUserMessageId = crypto.randomUUID();
    const newAssistantMessageId = crypto.randomUUID();
    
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
    
    const currentBranches = branchSelections[activeConversationId] || {};
    const visibleThread = computeVisibleThread(conversation.messages, currentBranches);
    const parentIdx = visibleThread.findIndex(m => m.id === parentId);
    const historyMessages = parentIdx >= 0 ? visibleThread.slice(0, parentIdx + 1) : [];
    
    const contextMessages = [...historyMessages, editedUserMessage];
    
    const childrenMap = buildChildrenMap(conversation.messages);
    const parentKey = getParentKey(parentId);
    const existingSiblings = childrenMap[parentKey] || [];
    const newChildIndex = existingSiblings.length;
    
    setBranchSelections(prev => ({
      ...prev,
      [activeConversationId]: {
        ...(prev[activeConversationId] || {}),
        [parentKey]: newChildIndex,
      },
    }));
    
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
      attachments: finalAttachments,
    };
  }, [activeConversationId, conversations, branchSelections]);

  const retryMessageAndBranch = useCallback((messageId: string, mode?: ResponseMode) => {
    if (!activeConversationId) return null;
    
    abortControllerRef.current = new AbortController();
    
    const conversation = conversations.find(c => c.id === activeConversationId);
    if (!conversation) return null;
    
    const originalMessage = conversation.messages.find(m => m.id === messageId);
    if (!originalMessage || originalMessage.role !== 'assistant') return null;
    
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
    
    const currentBranches = branchSelections[activeConversationId] || {};
    const visibleThread = computeVisibleThread(conversation.messages, currentBranches);
    const userIdx = visibleThread.findIndex(m => m.id === userMessageId);
    const historyMessages = userIdx >= 0 ? visibleThread.slice(0, userIdx + 1) : [userMessage];
    
    const childrenMap = buildChildrenMap(conversation.messages);
    const parentKey = getParentKey(userMessageId);
    const existingSiblings = childrenMap[parentKey] || [];
    const newChildIndex = existingSiblings.length;
    
    setBranchSelections(prev => ({
      ...prev,
      [activeConversationId]: {
        ...(prev[activeConversationId] || {}),
        [parentKey]: newChildIndex,
      },
    }));
    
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
      attachments: userMessage?.attachments,
    };
  }, [activeConversationId, conversations, branchSelections]);

  const value = useMemo(() => ({
    conversations,
    activeConversation,
    activeConversationId,
    isProcessing,
    generatingConversationId,
    messageQueue,
    isActiveConversationGenerating,
    projects,
    createConversation,
    selectConversation,
    deleteConversation,
    sendMessage,
    sendMessageToConversation,
    stopGeneration,
    forceStopProcessing,
    startContinuation,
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
    replaceConversations,
    clearConversations,
    setPreferredMode,
    getPreferredMode,
    hasUsedResearch,
    markResearchUsed,
    editMessageAndBranch,
    retryMessageAndBranch,
    navigateToBranch,
    getVisibleMessages,
    queueMessage,
    pauseQueuedMessage,
    resumeQueuedMessage,
    cancelQueuedMessage,
    getNextQueuedMessage,
    removeFromQueue,
    renameConversation,
    togglePinConversation,
    moveConversationToProject,
    createProject,
    renameProject,
    deleteProject,
    updateProject,
    replaceProjects,
  }), [
    conversations,
    activeConversation,
    activeConversationId,
    isProcessing,
    generatingConversationId,
    messageQueue,
    isActiveConversationGenerating,
    projects,
    createConversation,
    selectConversation,
    deleteConversation,
    sendMessage,
    sendMessageToConversation,
    stopGeneration,
    forceStopProcessing,
    startContinuation,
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
    replaceConversations,
    clearConversations,
    setPreferredMode,
    getPreferredMode,
    hasUsedResearch,
    markResearchUsed,
    editMessageAndBranch,
    retryMessageAndBranch,
    navigateToBranch,
    getVisibleMessages,
    queueMessage,
    pauseQueuedMessage,
    resumeQueuedMessage,
    cancelQueuedMessage,
    getNextQueuedMessage,
    removeFromQueue,
    renameConversation,
    togglePinConversation,
    moveConversationToProject,
    createProject,
    renameProject,
    deleteProject,
    updateProject,
    replaceProjects,
  ]);

  return (
    <ConversationContext.Provider value={value}>
      {children}
    </ConversationContext.Provider>
  );
}
