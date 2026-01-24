import { useEffect, useRef, useCallback, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useConversationStore } from '@/stores/conversationStore';
import {
  saveConversationsToFirebase,
  loadConversationsFromFirebase,
} from '@/services/firebase/conversationSync';
import type { Conversation } from '@/types/conversation';

// Debounce time for saving to Firebase (ms)
const SAVE_DEBOUNCE = 2000;

export function useFirebaseSync() {
  const { user } = useAuth();
  const { conversations, replaceConversations } = useConversationStore();
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedRef = useRef<string>('');
  const isInitialLoadRef = useRef(true);
  const hasLoadedRef = useRef(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<number | null>(null);

  // Load conversations from Firebase on sign in
  useEffect(() => {
    if (!user) {
      isInitialLoadRef.current = true;
      hasLoadedRef.current = false;
      return;
    }

    // Prevent duplicate loads
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    let isMounted = true;

    const initSync = async () => {
      setIsSyncing(true);
      try {
        const remoteConversations = await loadConversationsFromFirebase(user.uid);
        
        if (!isMounted) return;
        
        if (remoteConversations.length > 0) {
          replaceConversations(remoteConversations);
          setLastSynced(Date.now());
        } else if (conversations.length > 0) {
          await saveConversationsToFirebase(user.uid, conversations);
          setLastSynced(Date.now());
        }
        
        isInitialLoadRef.current = false;
      } catch (error) {
        console.error('Error initializing Firebase sync:', error);
        isInitialLoadRef.current = false;
      } finally {
        if (isMounted) {
          setIsSyncing(false);
        }
      }
    };

    initSync();

    return () => {
      isMounted = false;
    };
  }, [user?.uid]); // Only depend on user.uid, not the full user object

  // Save to Firebase when conversations change
  const saveToFirebase = useCallback(async (convs: Conversation[], uid: string) => {
    if (isInitialLoadRef.current) return;
    
    const serialized = JSON.stringify(convs.map(c => c.id + c.updatedAt));
    if (serialized === lastSavedRef.current) return;
    
    setIsSyncing(true);
    try {
      await saveConversationsToFirebase(uid, convs);
      lastSavedRef.current = serialized;
      setLastSynced(Date.now());
    } catch (error) {
      console.error('Error saving to Firebase:', error);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Debounced save effect
  useEffect(() => {
    if (!user || isInitialLoadRef.current) return;
    
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    const uid = user.uid;
    saveTimeoutRef.current = setTimeout(() => {
      saveToFirebase(conversations, uid);
    }, SAVE_DEBOUNCE);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [user?.uid, conversations, saveToFirebase]);

  return {
    isSyncing,
    lastSynced
  };
}
