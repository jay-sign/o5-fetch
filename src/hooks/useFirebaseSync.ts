import { useEffect, useRef, useCallback, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useConversationStore } from '@/contexts/ConversationContext';
import {
  saveConversationToFirebase,
  loadConversationsFromFirebase,
  subscribeToConversations,
  deleteConversationFromFirebase,
  mergeConversations,
  saveProjectToFirebase,
  loadProjectsFromFirebase,
  subscribeToProjects,
  deleteProjectFromFirebase,
  mergeProjects,
} from '@/services/firebase';
import type { Conversation, Project } from '@/types/conversation';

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
    projects,
    replaceProjects,
  } = useConversationStore();

  // Keep latest conversations and projects available to subscription callbacks without re-subscribing.
  const conversationsRef = useRef<Conversation[]>(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const projectsRef = useRef<Project[]>(projects);
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);
  
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const projectsSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoadRef = useRef(true);
  const hasLoadedRef = useRef(false);
  const unsubscribeConvsRef = useRef<(() => void) | null>(null);
  const unsubscribeProjectsRef = useRef<(() => void) | null>(null);
  const lastUserIdRef = useRef<string | null>(null);

  // Track last saved updatedAt per conversation and project (incremental saves)
  const lastSavedConvUpdatedAtRef = useRef<Record<string, number>>({});
  const lastSavedProjectUpdatedAtRef = useRef<Record<string, number>>({});
  const lastAppliedRemoteConvHashRef = useRef<string>('');
  const lastAppliedRemoteProjectHashRef = useRef<string>('');
  
  const [isSyncing, setIsSyncing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const getConvListHash = useCallback((convs: Conversation[]) => {
    return JSON.stringify(convs.map(c => `${c.id}:${c.updatedAt}`));
  }, []);

  const getProjectListHash = useCallback((projs: Project[]) => {
    return JSON.stringify(projs.map(p => `${p.id}:${p.updatedAt}`));
  }, []);

  // Handle user logout - clear local data
  useEffect(() => {
    if (!user && lastUserIdRef.current) {
      // User just logged out - clear local data
      clearConversations();
      hasLoadedRef.current = false;
      isInitialLoadRef.current = true;
      lastSavedConvUpdatedAtRef.current = {};
      lastSavedProjectUpdatedAtRef.current = {};
      lastAppliedRemoteConvHashRef.current = '';
      lastAppliedRemoteProjectHashRef.current = '';
      setLastSynced(null);
      setSyncError(null);
      
      // Unsubscribe from real-time updates
      if (unsubscribeConvsRef.current) {
        unsubscribeConvsRef.current();
        unsubscribeConvsRef.current = null;
      }
      if (unsubscribeProjectsRef.current) {
        unsubscribeProjectsRef.current();
        unsubscribeProjectsRef.current = null;
      }
    }
    lastUserIdRef.current = user?.uid || null;
  }, [user, clearConversations]);

  // Load and subscribe to conversations + projects on sign in
  useEffect(() => {
    if (!user) {
      isInitialLoadRef.current = true;
      hasLoadedRef.current = false;
      // Not logged in - no initial loading needed
      setIsInitialLoading(false);
      return;
    }

    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    let isMounted = true;

    const initSync = async () => {
      setIsSyncing(true);
      setSyncError(null);
      
      try {
        // Load both conversations and projects in parallel
        const [remoteConversations, remoteProjects] = await Promise.all([
          loadConversationsFromFirebase(user.uid),
          loadProjectsFromFirebase(user.uid),
        ]);
        
        if (!isMounted) return;
        
        // Handle conversations
        if (remoteConversations.length > 0) {
          replaceConversations(remoteConversations);
          lastAppliedRemoteConvHashRef.current = getConvListHash(remoteConversations);
          lastSavedConvUpdatedAtRef.current = Object.fromEntries(
            remoteConversations.map(c => [c.id, c.updatedAt])
          );
        } else {
          clearConversations();
          lastSavedConvUpdatedAtRef.current = {};
          lastAppliedRemoteConvHashRef.current = '[]';
        }

        // Handle projects
        if (remoteProjects.length > 0) {
          replaceProjects(remoteProjects);
          lastAppliedRemoteProjectHashRef.current = getProjectListHash(remoteProjects);
          lastSavedProjectUpdatedAtRef.current = Object.fromEntries(
            remoteProjects.map(p => [p.id, p.updatedAt])
          );
        } else {
          replaceProjects([]);
          lastSavedProjectUpdatedAtRef.current = {};
          lastAppliedRemoteProjectHashRef.current = '[]';
        }

        setLastSynced(Date.now());
        isInitialLoadRef.current = false;
        setIsInitialLoading(false);
        
        // Subscribe to real-time conversation updates
        unsubscribeConvsRef.current = subscribeToConversations(user.uid, (updatedConversations) => {
          if (!isMounted || isInitialLoadRef.current) return;

          const localNow = conversationsRef.current;
          const merged = mergeConversations(localNow, updatedConversations);
          const mergedHash = getConvListHash(merged);
          const localHash = getConvListHash(localNow);

          if (mergedHash === localHash || mergedHash === lastAppliedRemoteConvHashRef.current) return;

          replaceConversations(merged);
          lastAppliedRemoteConvHashRef.current = mergedHash;

          for (const c of updatedConversations) {
            lastSavedConvUpdatedAtRef.current[c.id] = Math.max(lastSavedConvUpdatedAtRef.current[c.id] || 0, c.updatedAt);
          }
          setLastSynced(Date.now());
        });

        // Subscribe to real-time project updates
        unsubscribeProjectsRef.current = subscribeToProjects(user.uid, (updatedProjects) => {
          if (!isMounted || isInitialLoadRef.current) return;

          const localNow = projectsRef.current;
          const merged = mergeProjects(localNow, updatedProjects);
          const mergedHash = getProjectListHash(merged);
          const localHash = getProjectListHash(localNow);

          if (mergedHash === localHash || mergedHash === lastAppliedRemoteProjectHashRef.current) return;

          replaceProjects(merged);
          lastAppliedRemoteProjectHashRef.current = mergedHash;

          for (const p of updatedProjects) {
            lastSavedProjectUpdatedAtRef.current[p.id] = Math.max(lastSavedProjectUpdatedAtRef.current[p.id] || 0, p.updatedAt);
          }
          setLastSynced(Date.now());
        });
        
      } catch (error) {
        console.error('[FirebaseSync] Error initializing sync:', error);
        setSyncError('Failed to sync with cloud');
        isInitialLoadRef.current = false;
        setIsInitialLoading(false);
      } finally {
        if (isMounted) {
          setIsSyncing(false);
        }
      }
    };

    initSync();

    return () => {
      isMounted = false;
      if (unsubscribeConvsRef.current) {
        unsubscribeConvsRef.current();
        unsubscribeConvsRef.current = null;
      }
      if (unsubscribeProjectsRef.current) {
        unsubscribeProjectsRef.current();
        unsubscribeProjectsRef.current = null;
      }
    };
  }, [user?.uid, replaceConversations, replaceProjects, clearConversations, getConvListHash, getProjectListHash]);

  // Incremental save for conversations
  const saveConversationsToFirebase = useCallback(async (convs: Conversation[], uid: string) => {
    if (isInitialLoadRef.current) return;

    const toSave = convs.filter(c => (lastSavedConvUpdatedAtRef.current[c.id] || 0) < c.updatedAt);
    const currentIds = new Set(convs.map(c => c.id));
    const toDelete = Object.keys(lastSavedConvUpdatedAtRef.current).filter(id => !currentIds.has(id));

    if (toSave.length === 0 && toDelete.length === 0) return;

    setIsSyncing(true);
    setSyncError(null);

    try {
      if (toSave.length > 0) {
        await Promise.all(toSave.map(c => saveConversationToFirebase(uid, c)));
        for (const c of toSave) {
          lastSavedConvUpdatedAtRef.current[c.id] = c.updatedAt;
        }
      }

      if (toDelete.length > 0) {
        await Promise.all(toDelete.map(id => deleteConversationFromFirebase(uid, id)));
        for (const id of toDelete) {
          delete lastSavedConvUpdatedAtRef.current[id];
        }
      }

      setLastSynced(Date.now());
    } catch (error) {
      console.error('[FirebaseSync] Error saving conversations:', error);
      setSyncError('Failed to save to cloud');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Incremental save for projects
  const saveProjectsToFirebase = useCallback(async (projs: Project[], uid: string) => {
    if (isInitialLoadRef.current) return;

    const toSave = projs.filter(p => (lastSavedProjectUpdatedAtRef.current[p.id] || 0) < p.updatedAt);
    const currentIds = new Set(projs.map(p => p.id));
    const toDelete = Object.keys(lastSavedProjectUpdatedAtRef.current).filter(id => !currentIds.has(id));

    if (toSave.length === 0 && toDelete.length === 0) return;

    setIsSyncing(true);
    setSyncError(null);

    try {
      if (toSave.length > 0) {
        await Promise.all(toSave.map(p => saveProjectToFirebase(uid, p)));
        for (const p of toSave) {
          lastSavedProjectUpdatedAtRef.current[p.id] = p.updatedAt;
        }
      }

      if (toDelete.length > 0) {
        await Promise.all(toDelete.map(id => deleteProjectFromFirebase(uid, id)));
        for (const id of toDelete) {
          delete lastSavedProjectUpdatedAtRef.current[id];
        }
      }

      setLastSynced(Date.now());
    } catch (error) {
      console.error('[FirebaseSync] Error saving projects:', error);
      setSyncError('Failed to save to cloud');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Debounced save effect for conversations
  useEffect(() => {
    if (!user || isInitialLoadRef.current) return;
    
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    const uid = user.uid;
    const delay = isProcessing ? SAVE_DEBOUNCE_GENERATING : SAVE_DEBOUNCE_IDLE;
    saveTimeoutRef.current = setTimeout(() => {
      saveConversationsToFirebase(conversations, uid);
    }, delay);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [user?.uid, conversations, saveConversationsToFirebase, isProcessing]);

  // Debounced save effect for projects
  useEffect(() => {
    if (!user || isInitialLoadRef.current) return;
    
    if (projectsSaveTimeoutRef.current) {
      clearTimeout(projectsSaveTimeoutRef.current);
    }

    const uid = user.uid;
    projectsSaveTimeoutRef.current = setTimeout(() => {
      saveProjectsToFirebase(projects, uid);
    }, SAVE_DEBOUNCE_IDLE);

    return () => {
      if (projectsSaveTimeoutRef.current) {
        clearTimeout(projectsSaveTimeoutRef.current);
      }
    };
  }, [user?.uid, projects, saveProjectsToFirebase]);

  // Force save before page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      // Firebase client writes are not guaranteed during unload.
      // This handler exists for best-effort state cleanup.
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [user]);

  return {
    isSyncing,
    isInitialLoading: isInitialLoading && !!user, // Only show loading if user is logged in
    lastSynced,
    syncError,
    isAuthenticated: !!user,
  };
}
