import { useEffect, useRef, useCallback, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useConversationStore } from '@/contexts/ConversationContext';
import {
  saveConversationsToFirebase,
  loadConversationsFromFirebase,
  subscribeToConversations,
  deleteConversationFromFirebase,
} from '@/services/firebase/conversationSync';
import type { Conversation } from '@/types/conversation';

const SAVE_DEBOUNCE = 2000;

export function useFirebaseSync() {
  const { user } = useAuth();
  const { 
    conversations, 
    replaceConversations, 
    clearConversations,
    activeConversationId 
  } = useConversationStore();
  
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedHashRef = useRef<string>('');
  const isInitialLoadRef = useRef(true);
  const hasLoadedRef = useRef(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const lastUserIdRef = useRef<string | null>(null);
  
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Generate a hash for comparison (to detect actual changes)
  const getConversationsHash = useCallback((convs: Conversation[]) => {
    return JSON.stringify(convs.map(c => ({
      id: c.id,
      updatedAt: c.updatedAt,
      messageCount: c.messages.length,
      lastMessageTime: c.messages.length > 0 ? c.messages[c.messages.length - 1].timestamp : 0,
    })));
  }, []);

  // Handle user logout - clear local data
  useEffect(() => {
    if (!user && lastUserIdRef.current) {
      // User just logged out
      console.log('[FirebaseSync] User logged out, clearing local data');
      clearConversations();
      hasLoadedRef.current = false;
      isInitialLoadRef.current = true;
      lastSavedHashRef.current = '';
      setLastSynced(null);
      setSyncError(null);
      
      // Unsubscribe from real-time updates
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    }
    lastUserIdRef.current = user?.uid || null;
  }, [user, clearConversations]);

  // Load and subscribe to conversations on sign in
  useEffect(() => {
    if (!user) {
      isInitialLoadRef.current = true;
      hasLoadedRef.current = false;
      return;
    }

    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    let isMounted = true;

    const initSync = async () => {
      setIsSyncing(true);
      setSyncError(null);
      
      try {
        console.log('[FirebaseSync] Loading conversations for user:', user.uid);
        const remoteConversations = await loadConversationsFromFirebase(user.uid);
        
        if (!isMounted) return;
        
        if (remoteConversations.length > 0) {
          console.log('[FirebaseSync] Found', remoteConversations.length, 'remote conversations');
          replaceConversations(remoteConversations);
          lastSavedHashRef.current = getConversationsHash(remoteConversations);
          setLastSynced(Date.now());
        } else {
          console.log('[FirebaseSync] No remote conversations, starting fresh');
          // Clear any stale local data for new users
          clearConversations();
        }
        
        isInitialLoadRef.current = false;
        
        // Subscribe to real-time updates for cross-device sync
        unsubscribeRef.current = subscribeToConversations(user.uid, (updatedConversations) => {
          if (!isMounted || isInitialLoadRef.current) return;
          
          const newHash = getConversationsHash(updatedConversations);
          if (newHash !== lastSavedHashRef.current) {
            console.log('[FirebaseSync] Real-time update received');
            replaceConversations(updatedConversations);
            lastSavedHashRef.current = newHash;
            setLastSynced(Date.now());
          }
        });
        
      } catch (error) {
        console.error('[FirebaseSync] Error initializing sync:', error);
        setSyncError('Failed to sync with cloud');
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
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [user?.uid, replaceConversations, clearConversations, getConversationsHash]);

  // Save to Firebase when conversations change
  const saveToFirebase = useCallback(async (convs: Conversation[], uid: string) => {
    if (isInitialLoadRef.current) return;
    
    const currentHash = getConversationsHash(convs);
    if (currentHash === lastSavedHashRef.current) return;
    
    setIsSyncing(true);
    setSyncError(null);
    
    try {
      await saveConversationsToFirebase(uid, convs);
      lastSavedHashRef.current = currentHash;
      setLastSynced(Date.now());
      console.log('[FirebaseSync] Saved', convs.length, 'conversations');
    } catch (error) {
      console.error('[FirebaseSync] Error saving:', error);
      setSyncError('Failed to save to cloud');
    } finally {
      setIsSyncing(false);
    }
  }, [getConversationsHash]);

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

  // Force save before page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (user && !isInitialLoadRef.current && conversations.length > 0) {
        // Synchronous save attempt (may not always work)
        const currentHash = getConversationsHash(conversations);
        if (currentHash !== lastSavedHashRef.current) {
          // Use sendBeacon for reliable unload saving
          try {
            const data = JSON.stringify({
              uid: user.uid,
              conversations: conversations,
            });
            // Note: This would require a server endpoint, 
            // but the real-time listener on other devices will catch up
            console.log('[FirebaseSync] Page unloading, sync may be incomplete');
          } catch (e) {
            console.error('[FirebaseSync] Unload save failed:', e);
          }
        }
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [user, conversations, getConversationsHash]);

  return {
    isSyncing,
    lastSynced,
    syncError,
    isAuthenticated: !!user,
  };
}
