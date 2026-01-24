import { useEffect, useRef, useCallback, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useConversationStore } from '@/stores/conversationStore';
import {
  saveConversationsToFirebase,
  loadConversationsFromFirebase,
  subscribeToConversations,
  deleteConversationFromFirebase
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
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<number | null>(null);

  // Load and subscribe to Firebase conversations on sign in
  useEffect(() => {
    if (!user) {
      isInitialLoadRef.current = true;
      // Unsubscribe from Firebase when signing out
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      return;
    }

    const initSync = async () => {
      setIsSyncing(true);
      try {
        // Load initial data
        const remoteConversations = await loadConversationsFromFirebase(user.uid);
        
        if (remoteConversations.length > 0) {
          // Replace local with remote data
          store.replaceConversations(remoteConversations);
          setLastSynced(Date.now());
        } else if (store.conversations.length > 0) {
          // No remote data, push local to Firebase
          await saveConversationsToFirebase(user.uid, store.conversations);
          setLastSynced(Date.now());
        }
        
        isInitialLoadRef.current = false;
      } catch (error) {
        console.error('Error initializing Firebase sync:', error);
        isInitialLoadRef.current = false;
      } finally {
        setIsSyncing(false);
      }
    };

    initSync();

    // Cleanup
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [user]);

  // Save to Firebase when conversations change
  const saveToFirebase = useCallback(async (conversations: Conversation[]) => {
    if (!user || isInitialLoadRef.current) return;
    
    const serialized = JSON.stringify(conversations.map(c => c.id + c.updatedAt));
    if (serialized === lastSavedRef.current) return;
    
    setIsSyncing(true);
    try {
      await saveConversationsToFirebase(user.uid, conversations);
      lastSavedRef.current = serialized;
      setLastSynced(Date.now());
    } catch (error) {
      console.error('Error saving to Firebase:', error);
    } finally {
      setIsSyncing(false);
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
    isSyncing,
    lastSynced
  };
}
