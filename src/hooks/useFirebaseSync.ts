import { useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useConversationStore } from '@/stores/conversationStore';
import {
  saveConversationsToFirebase,
  loadConversationsFromFirebase,
  mergeConversations
} from '@/services/firebase/conversationSync';
import type { Conversation } from '@/types/conversation';

// Debounce time for saving to Firebase (ms)
const SAVE_DEBOUNCE = 2000;

export function useFirebaseSync() {
  const { user } = useAuth();
  const store = useConversationStore();
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedRef = useRef<string>('');
  const isInitialLoadRef = useRef(true);

  // Load conversations from Firebase on sign in
  useEffect(() => {
    if (!user) {
      isInitialLoadRef.current = true;
      return;
    }

    const loadFromFirebase = async () => {
      try {
        const remoteConversations = await loadConversationsFromFirebase(user.uid);
        const localConversations = store.conversations;
        
        if (remoteConversations.length > 0 || localConversations.length > 0) {
          const merged = mergeConversations(localConversations, remoteConversations);
          
          // Update local store with merged data
          // We need to set this through the store's internal mechanism
          // For now, we'll save the merged result back
          if (merged.length > localConversations.length) {
            // There are new conversations from Firebase, reload page to sync
            // This is a simple approach - a more elegant solution would be to
            // expose a setConversations method in the store
            await saveConversationsToFirebase(user.uid, merged);
          }
        }
        
        isInitialLoadRef.current = false;
      } catch (error) {
        console.error('Error loading from Firebase:', error);
        isInitialLoadRef.current = false;
      }
    };

    loadFromFirebase();
  }, [user]);

  // Save to Firebase when conversations change
  const saveToFirebase = useCallback(async (conversations: Conversation[]) => {
    if (!user || isInitialLoadRef.current) return;
    
    const serialized = JSON.stringify(conversations.map(c => c.id + c.updatedAt));
    if (serialized === lastSavedRef.current) return;
    
    try {
      await saveConversationsToFirebase(user.uid, conversations);
      lastSavedRef.current = serialized;
    } catch (error) {
      console.error('Error saving to Firebase:', error);
    }
  }, [user]);

  // Debounced save effect
  useEffect(() => {
    if (!user || isInitialLoadRef.current) return;
    
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveToFirebase(store.conversations);
    }, SAVE_DEBOUNCE);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [user, store.conversations, saveToFirebase]);

  // Save on unmount
  useEffect(() => {
    return () => {
      if (user && !isInitialLoadRef.current) {
        saveConversationsToFirebase(user.uid, store.conversations).catch(console.error);
      }
    };
  }, [user, store.conversations]);

  return {
    isSyncing: false, // Could add sync status tracking
    lastSynced: null
  };
}
