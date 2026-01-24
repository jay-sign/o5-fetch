import { ref, set, get, onValue, off, update, remove } from 'firebase/database';
import { database } from '@/lib/firebase';
import type { Conversation } from '@/types/conversation';

const CONVERSATIONS_PATH = (uid: string) => `users/${uid}/conversations`;

// Save all conversations to Firebase
export async function saveConversationsToFirebase(
  uid: string, 
  conversations: Conversation[]
): Promise<void> {
  try {
    const conversationsRef = ref(database, CONVERSATIONS_PATH(uid));
    const conversationsMap: Record<string, Conversation> = {};
    
    conversations.forEach(conv => {
      conversationsMap[conv.id] = conv;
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
    await set(convRef, conversation);
  } catch (error) {
    console.error('Error saving conversation:', error);
    throw error;
  }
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
    return Object.values(data).sort((a, b) => b.updatedAt - a.updatedAt);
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
      const conversations = Object.values(data).sort((a, b) => b.updatedAt - a.updatedAt);
      onUpdate(conversations);
    } else {
      onUpdate([]);
    }
  });

  // Return unsubscribe function
  return () => off(conversationsRef, 'value', callback);
}

// Merge local and remote conversations
export function mergeConversations(
  local: Conversation[],
  remote: Conversation[]
): Conversation[] {
  const merged = new Map<string, Conversation>();
  
  // Add all local conversations
  local.forEach(conv => merged.set(conv.id, conv));
  
  // Merge with remote (remote wins if newer)
  remote.forEach(remoteConv => {
    const localConv = merged.get(remoteConv.id);
    if (!localConv || remoteConv.updatedAt > localConv.updatedAt) {
      merged.set(remoteConv.id, remoteConv);
    }
  });
  
  return Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}
