import { ref, set, get, onValue, off, update, remove } from 'firebase/database';
import { database } from '@/lib/firebase';
import type { Conversation, Message, FileAttachment } from '@/types/conversation';

const CONVERSATIONS_PATH = (uid: string) => `users/${uid}/conversations`;

// Firebase RTDB treats `null` as a delete marker in some write paths.
// We store root parents as a sentinel to avoid losing parentMessageId on reload
// (which would flatten edit/retry branches into a linear chain).
const ROOT_PARENT_SENTINEL = '__root__';

/**
 * Deep clean an object to remove undefined values (Firebase doesn't accept them)
 * Also removes File objects and other non-serializable data
 */
function cleanForFirebase<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return null as T;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => cleanForFirebase(item)) as T;
  }
  
  if (typeof obj === 'object') {
    // Skip File objects and other browser-specific types
    if (obj instanceof File || obj instanceof Blob || obj instanceof ArrayBuffer) {
      return undefined as T;
    }
    
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      // Skip undefined values and File objects
      if (value === undefined) continue;
      if (value instanceof File || value instanceof Blob) continue;
      
      const cleanedValue = cleanForFirebase(value);
      if (cleanedValue !== undefined) {
        cleaned[key] = cleanedValue;
      }
    }
    return cleaned as T;
  }
  
  return obj;
}

// Serialize attachments for Firebase (remove File objects which can't be serialized)
function serializeAttachment(attachment: FileAttachment): Omit<FileAttachment, 'file'> {
  const { file, ...rest } = attachment;
  return cleanForFirebase(rest);
}

// Serialize a message for Firebase storage
function serializeMessage(message: Message): Message {
  const cleaned = cleanForFirebase(message);

  // Preserve root parent relationships across Firebase round-trips.
  // If parentMessageId is null (valid root), store a sentinel instead of null.
  const normalized: Message = {
    ...cleaned,
    parentMessageId: cleaned.parentMessageId === null ? ROOT_PARENT_SENTINEL : cleaned.parentMessageId,
  };

  if (normalized.attachments && normalized.attachments.length > 0) {
    return {
      ...normalized,
      attachments: normalized.attachments.map(serializeAttachment) as FileAttachment[],
    };
  }
  return normalized;
}

function normalizeConversationFromFirebase(conv: Conversation): Conversation {
  return {
    ...conv,
    messages: (conv.messages || []).map((m) => ({
      ...m,
      parentMessageId:
        (m as unknown as { parentMessageId?: unknown }).parentMessageId === ROOT_PARENT_SENTINEL
          ? null
          : m.parentMessageId,
    })),
  };
}

// Serialize a conversation for Firebase storage
function serializeConversation(conv: Conversation): Conversation {
  return cleanForFirebase({
    ...conv,
    messages: conv.messages.map(serializeMessage),
  });
}

// Save all conversations to Firebase
export async function saveConversationsToFirebase(
  uid: string, 
  conversations: Conversation[]
): Promise<void> {
  try {
    const conversationsRef = ref(database, CONVERSATIONS_PATH(uid));
    const conversationsMap: Record<string, Conversation> = {};
    
    conversations.forEach(conv => {
      conversationsMap[conv.id] = serializeConversation(conv);
    });
    
    await set(conversationsRef, conversationsMap);
  } catch (error) {
    console.error('Error saving conversations to Firebase:', error);
    throw error;
  }
}

// Save single conversation
export async function saveConversationToFirebase(
  uid: string,
  conversation: Conversation
): Promise<void> {
  try {
    const convRef = ref(database, `${CONVERSATIONS_PATH(uid)}/${conversation.id}`);
    await set(convRef, serializeConversation(conversation));
  } catch (error) {
    console.error('Error saving conversation:', error);
    throw error;
  }
}

/**
 * Recover interrupted streaming messages - mark them as failed
 * This handles the case where page was refreshed during generation
 */
function recoverInterruptedMessages(conv: Conversation): Conversation {
  const hasInterrupted = conv.messages.some(
    m => m.role === 'assistant' && m.isStreaming && !m.isComplete
  );
  
  if (!hasInterrupted) return conv;
  
  return {
    ...conv,
    status: 'idle',
    messages: conv.messages.map(m => {
      if (m.role === 'assistant' && m.isStreaming && !m.isComplete) {
        // Determine what stage the message failed at
        let failedAt: 'thinking' | 'searching' | 'writing' | 'synthesizing' = 'thinking';
        if (m.artifacts && m.artifacts.length > 0) failedAt = 'synthesizing';
        else if (m.content && m.content.length > 0) failedAt = 'writing';
        else if (m.sources && m.sources.length > 0) failedAt = 'searching';
        else if (m.thinking && m.thinking.length > 0) failedAt = 'thinking';
        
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
  };
}

// Load all conversations from Firebase
export async function loadConversationsFromFirebase(uid: string): Promise<Conversation[]> {
  try {
    const conversationsRef = ref(database, CONVERSATIONS_PATH(uid));
    const snapshot = await get(conversationsRef);
    
    if (!snapshot.exists()) {
      return [];
    }
    
    const data = snapshot.val() as Record<string, Conversation>;
    // Apply recovery for interrupted streaming messages
    return Object.values(data)
      .map(normalizeConversationFromFirebase)
      .map(recoverInterruptedMessages)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    console.error('Error loading conversations from Firebase:', error);
    return [];
  }
}

// Delete conversation from Firebase
export async function deleteConversationFromFirebase(
  uid: string,
  conversationId: string
): Promise<void> {
  try {
    const convRef = ref(database, `${CONVERSATIONS_PATH(uid)}/${conversationId}`);
    await remove(convRef);
  } catch (error) {
    console.error('Error deleting conversation:', error);
    throw error;
  }
}

// Subscribe to real-time conversation updates
export function subscribeToConversations(
  uid: string,
  onUpdate: (conversations: Conversation[]) => void
): () => void {
  const conversationsRef = ref(database, CONVERSATIONS_PATH(uid));
  
  const callback = onValue(conversationsRef, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.val() as Record<string, Conversation>;
      // IMPORTANT:
      // Do NOT run recoverInterruptedMessages() on live subscription updates.
      // This subscription will often receive our own in-progress streaming messages
      // (because we persist them while generating). Marking them as "interrupted"
      // would incorrectly flip the UI into a failed state while generation is
      // still running locally.
      const conversations = Object.values(data)
        .map(normalizeConversationFromFirebase)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      onUpdate(conversations);
    } else {
      onUpdate([]);
    }
  });

  // Return unsubscribe function
  return () => off(conversationsRef, 'value', callback);
}

// Merge local and remote conversations
// CRITICAL: Preserves local in-progress generations from being overwritten by remote sync
export function mergeConversations(
  local: Conversation[],
  remote: Conversation[]
): Conversation[] {
  const merged = new Map<string, Conversation>();
  
  // Add all local conversations
  local.forEach(conv => merged.set(conv.id, conv));
  
  // Merge with remote - but NEVER overwrite a local conversation that has an in-progress generation
  remote.forEach(remoteConv => {
    const localConv = merged.get(remoteConv.id);
    
    if (!localConv) {
      // New conversation from remote - add it
      merged.set(remoteConv.id, remoteConv);
      return;
    }
    
    // Check if local conversation has any in-progress streaming messages
    // If so, NEVER overwrite with remote data (local is authoritative during generation)
    //
    // CRITICAL: Use explicit === checks to avoid false negatives with undefined values.
    // A message in early generation (intent classification) may have:
    // - isStreaming: true (set immediately when assistant message created)
    // - isComplete: undefined (not yet set)
    // - isFailed: undefined (not yet set)
    // 
    // Without explicit checks, (!m.isComplete && !m.isFailed) would pass when both are undefined,
    // but we need to protect ANY message where isStreaming===true OR where the message
    // is clearly incomplete (isComplete is explicitly false or undefined while not failed).
    const hasLocalStreaming = localConv.messages?.some(m => {
      if (m.role !== 'assistant') return false;
      
      // Explicit streaming check
      if (m.isStreaming === true) return true;
      
      // Message is in-progress if not explicitly complete AND not explicitly failed
      // This protects messages during intent classification and early setup
      if (m.isComplete !== true && m.isFailed !== true) return true;
      
      return false;
    });
    
    if (hasLocalStreaming) {
      // Keep local version - it has in-progress generation
      // This prevents the UI from incorrectly showing "failed" while generation runs
      return;
    }
    
    // No local streaming - safe to use remote if it's newer
    if (remoteConv.updatedAt > localConv.updatedAt) {
      merged.set(remoteConv.id, remoteConv);
    }
  });
  
  return Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}
