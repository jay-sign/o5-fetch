import { useEffect, useRef, useCallback, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useConversationStore } from '@/contexts/ConversationContext';
import {
  saveConversationToFirebase,
  loadConversationsFromFirebase,
  subscribeToConversations,
  deleteConversationFromFirebase,
  mergeConversations,
} from '@/services/firebase/conversationSync';
import type { Conversation } from '@/types/conversation';

// Faster baseline now that we do incremental saves (per-conversation),
// but keep slower during streaming to avoid churn.
const SAVE_DEBOUNCE_IDLE = 1200;
const SAVE_DEBOUNCE_GENERATING = 3500;

export function useFirebaseSync() {
  const { user } = useAuth();
  const { 
    conversations, 
    replaceConversations, 
    clearConversations,
    isProcessing,
  } = useConversationStore();

  // Keep latest conversations available to subscription callbacks without re-subscribing.
  const conversationsRef = useRef<Conversation[]>(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoadRef = useRef(true);
  const hasLoadedRef = useRef(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const lastUserIdRef = useRef<string | null>(null);

  // Track last saved updatedAt per conversation (incremental saves)
  const lastSavedUpdatedAtRef = useRef<Record<string, number>>({});
  const lastAppliedRemoteHashRef = useRef<string>('');
  
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const getListHash = useCallback((convs: Conversation[]) => {
    // Cheap hash: ids + updatedAt only
    return JSON.stringify(convs.map(c => `${c.id}:${c.updatedAt}`));
  }, []);

  // Handle user logout - clear local data
  useEffect(() => {
    if (!user && lastUserIdRef.current) {
      // User just logged out
      console.log('[FirebaseSync] User logged out, clearing local data');
      clearConversations();
      hasLoadedRef.current = false;
      isInitialLoadRef.current = true;
      lastSavedUpdatedAtRef.current = {};
      lastAppliedRemoteHashRef.current = '';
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
          lastAppliedRemoteHashRef.current = getListHash(remoteConversations);
          lastSavedUpdatedAtRef.current = Object.fromEntries(
            remoteConversations.map(c => [c.id, c.updatedAt])
          );
          setLastSynced(Date.now());
        } else {
          console.log('[FirebaseSync] No remote conversations, starting fresh');
          // Clear any stale local data for new users
          clearConversations();
          lastSavedUpdatedAtRef.current = {};
          lastAppliedRemoteHashRef.current = '[]';
        }
        
        isInitialLoadRef.current = false;
        
        // Subscribe to real-time updates for cross-device sync
        unsubscribeRef.current = subscribeToConversations(user.uid, (updatedConversations) => {
          if (!isMounted || isInitialLoadRef.current) return;

          // Merge local + remote to avoid clobbering in-progress streaming updates.
          // Local wins if it has newer updatedAt.
          const localNow = conversationsRef.current;
          const merged = mergeConversations(localNow, updatedConversations);
          const mergedHash = getListHash(merged);
          const localHash = getListHash(localNow);

          // Avoid re-applying the same remote snapshot repeatedly
          if (mergedHash === localHash || mergedHash === lastAppliedRemoteHashRef.current) return;

          // If currently generating, still allow merge (local should win if newer), but avoid spam.
          console.log('[FirebaseSync] Real-time update received');
          replaceConversations(merged);
          lastAppliedRemoteHashRef.current = mergedHash;

          // Keep lastSavedUpdatedAt in sync with remote snapshot too
          for (const c of updatedConversations) {
            lastSavedUpdatedAtRef.current[c.id] = Math.max(lastSavedUpdatedAtRef.current[c.id] || 0, c.updatedAt);
          }
          setLastSynced(Date.now());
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
  }, [user?.uid, replaceConversations, clearConversations, getListHash]);

  // Incremental save (only conversations that changed)
  const saveToFirebase = useCallback(async (convs: Conversation[], uid: string) => {
    if (isInitialLoadRef.current) return;

    // Determine changed conversations
    const toSave = convs.filter(c => (lastSavedUpdatedAtRef.current[c.id] || 0) < c.updatedAt);
    const currentIds = new Set(convs.map(c => c.id));
    const toDelete = Object.keys(lastSavedUpdatedAtRef.current).filter(id => !currentIds.has(id));

    if (toSave.length === 0 && toDelete.length === 0) return;

    setIsSyncing(true);
    setSyncError(null);

    try {
      // Save changed conversations in parallel
      if (toSave.length > 0) {
        await Promise.all(toSave.map(c => saveConversationToFirebase(uid, c)));
        for (const c of toSave) {
          lastSavedUpdatedAtRef.current[c.id] = c.updatedAt;
        }
      }

      // Delete removed conversations
      if (toDelete.length > 0) {
        await Promise.all(toDelete.map(id => deleteConversationFromFirebase(uid, id)));
        for (const id of toDelete) {
          delete lastSavedUpdatedAtRef.current[id];
        }
      }

      setLastSynced(Date.now());
      console.log('[FirebaseSync] Incremental sync: saved', toSave.length, 'deleted', toDelete.length);
    } catch (error) {
      console.error('[FirebaseSync] Error saving:', error);
      setSyncError('Failed to save to cloud');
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
    const delay = isProcessing ? SAVE_DEBOUNCE_GENERATING : SAVE_DEBOUNCE_IDLE;
    saveTimeoutRef.current = setTimeout(() => {
      saveToFirebase(conversations, uid);
    }, delay);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [user?.uid, conversations, saveToFirebase, isProcessing]);

  // Force save before page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      // Firebase client writes are not guaranteed during unload.
      // We keep this handler only for best-effort logging.
      if (user && !isInitialLoadRef.current) {
        console.log('[FirebaseSync] Page unloading (best-effort sync)');
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [user]);

  return {
    isSyncing,
    lastSynced,
    syncError,
    isAuthenticated: !!user,
  };
}
