import { useState, useEffect, useCallback, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { useChat } from '@/hooks/useChat';
import { useArtifactViewer } from '@/hooks/useArtifactViewer';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useIsMobile } from '@/hooks/use-mobile';
import { usePanelLayout } from '@/hooks/usePanelLayout';
import { useFirebaseSync } from '@/hooks/useFirebaseSync';
import { useAuth } from '@/contexts/AuthContext';
import { ChatSidebar, MessageInput, MessageList, ArtifactViewer } from '@/components/chat';
import { ConversationSearch } from '@/components/chat/ConversationSearch';
import { SourcesPanel } from '@/components/chat/SourcesPanel';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Menu } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { createArtifactShareLink, getArtifactShareUrl } from '@/services/firebase/artifactSharingService';
import type { Source, ImageSource, Artifact } from '@/types/conversation';

// Helper to guess source type from URL
function guessSourceType(url: string): Source['type'] {
  const lowerUrl = url.toLowerCase();
  
  if (lowerUrl.includes('arxiv') || lowerUrl.includes('scholar') || 
      lowerUrl.includes('.edu') || lowerUrl.includes('pubmed') ||
      lowerUrl.includes('researchgate') || lowerUrl.includes('ieee')) {
    return 'academic';
  }
  if (lowerUrl.includes('news') || lowerUrl.includes('cnn') || 
      lowerUrl.includes('bbc') || lowerUrl.includes('reuters') ||
      lowerUrl.includes('nytimes') || lowerUrl.includes('theguardian') ||
      lowerUrl.includes('aljazeera') || lowerUrl.includes('washingtonpost')) {
    return 'news';
  }
  if (lowerUrl.includes('.gov') || lowerUrl.includes('who.int') ||
      lowerUrl.includes('statista') || lowerUrl.includes('report')) {
    return 'report';
  }
  if (lowerUrl.includes('twitter') || lowerUrl.includes('reddit') || 
      lowerUrl.includes('linkedin') || lowerUrl.includes('facebook') ||
      lowerUrl.includes('x.com')) {
    return 'social';
  }
  
  return 'article';
}

export function ChatApp() {
  const isMobile = useIsMobile();
  const { user, profile } = useAuth();
  
  const {
    conversations,
    activeConversation,
    isProcessing,
    streamingArtifact,
    generatingConversationId,
    messageQueue,
    isActiveConversationGenerating,
    currentMode,
    setCurrentMode,
    getQueueCount,
    hasUsedResearch,
    send,
    retry,
    editMessage,
    navigateBranch,
    stop,
    createConversation,
    selectConversation,
    deleteConversation,
    getConversationStatus,
    pauseQueuedMessage,
    resumeQueuedMessage,
    cancelQueuedMessage,
    getVisibleMessages,
    // Organization features
    projects,
    renameConversation,
    togglePinConversation,
    moveConversationToProject,
    createProject,
    renameProject,
    deleteProject,
    updateProject,
  } = useChat();

  const artifactViewer = useArtifactViewer();
  const panelLayout = usePanelLayout(isMobile);
  
  // Firebase sync for authenticated users
  const { isInitialLoading } = useFirebaseSync();
  
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // Mobile sidebar state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  
  // Sources panel state
  const [isSourcesPanelExpanded, setIsSourcesPanelExpanded] = useState(false);
  const [viewingSources, setViewingSources] = useState<Source[]>([]);
  const [viewingImages, setViewingImages] = useState<ImageSource[]>([]);
  const [isSourcesLive, setIsSourcesLive] = useState(false);
  
  // Track if user manually closed the panel during this generation session
  const [userClosedDuringSession, setUserClosedDuringSession] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  
  // Artifact sharing state
  const [isSharing, setIsSharing] = useState(false);

  // Use visible messages (filtered for active branch) - memoized via store
  const messages = useMemo(() => getVisibleMessages(), [getVisibleMessages]);
  const isEmpty = messages.length === 0;

  // Close mobile sidebar when switching to desktop
  useEffect(() => {
    if (!isMobile) {
      setSidebarOpen(false);
    }
  }, [isMobile]);

  // Listen for search rate limit events and show toast
  useEffect(() => {
    const handleRateLimit = (event: CustomEvent<{ message: string }>) => {
      toast({
        title: "Search limit reached",
        description: "Some web searches were skipped. Research continues with available sources.",
      });
    };

    window.addEventListener('search-rate-limited', handleRateLimit as EventListener);
    return () => {
      window.removeEventListener('search-rate-limited', handleRateLimit as EventListener);
    };
  }, []);

  // Auto-collapse sidebar when both panels are open (desktop only)
  useEffect(() => {
    if (!isMobile && panelLayout.isArtifactOpen && panelLayout.isSourcesOpen) {
      setSidebarCollapsed(true);
    }
  }, [isMobile, panelLayout.isArtifactOpen, panelLayout.isSourcesOpen]);

  // Keyboard shortcuts
  useKeyboardShortcuts([
    { key: 'n', ctrl: true, action: () => createConversation(), description: 'New chat' },
    { key: 'Escape', action: () => { if (isActiveConversationGenerating) stop(); }, description: 'Stop' },
    { key: 'b', ctrl: true, action: () => isMobile ? setSidebarOpen(s => !s) : setSidebarCollapsed(s => !s), description: 'Toggle sidebar' },
    { key: 'k', ctrl: true, action: () => setIsSearchOpen(true), description: 'Search chats' },
  ]);

  // Auto-open artifact panel when artifact starts streaming
  // Artifact is the PRIMARY panel - it takes priority over sources
  // In exclusive/overlay modes, opening artifact will auto-close sources via panelLayout
  useEffect(() => {
    if (streamingArtifact && streamingArtifact.isStreaming) {
      artifactViewer.openArtifact(streamingArtifact);
      // panelLayout.openArtifact() handles closing sources in exclusive mode automatically
      panelLayout.openArtifact();
      
      // Collapse sidebar when panel opens (desktop only)
      if (!isMobile) {
        setSidebarCollapsed(true);
      }
    }
  }, [streamingArtifact?.id, streamingArtifact?.isStreaming, isMobile]);

  // Sync artifact viewer with latest state
  useEffect(() => {
    if (streamingArtifact && artifactViewer.isOpen) {
      artifactViewer.updateArtifactContent(streamingArtifact);
    }
  }, [streamingArtifact?.content, streamingArtifact?.isStreaming]);

  // Fallback sync for finalized artifacts
  useEffect(() => {
    if (!artifactViewer.isOpen || !artifactViewer.activeArtifact) return;
    
    const viewedId = artifactViewer.activeArtifact.id;
    if (streamingArtifact && streamingArtifact.id === viewedId) return;

    let finalizedArtifact: typeof artifactViewer.activeArtifact | null = null;
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      const found = m.artifacts?.find(a => a.id === viewedId);
      if (found) {
        finalizedArtifact = found;
        break;
      }
    }
    
    if (!finalizedArtifact) return;

    const current = artifactViewer.activeArtifact;
    if (
      finalizedArtifact.content !== current.content ||
      finalizedArtifact.isStreaming !== current.isStreaming
    ) {
      artifactViewer.updateArtifactContent(finalizedArtifact);
    }
  }, [messages, streamingArtifact?.id, artifactViewer.isOpen, artifactViewer.activeArtifact?.id]);

  // Track live sources during research with auto-open logic
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    const effectiveMode = (lastMessage?.role === 'assistant' && lastMessage.mode)
      ? lastMessage.mode
      : currentMode;

    if (isActiveConversationGenerating && effectiveMode === 'research') {
      if (lastMessage?.role === 'assistant' && !lastMessage.isComplete) {
        // Collect legacy sources
        const legacySources = lastMessage.sources || [];
        const images = lastMessage.images || [];
        
        // Collect grounding chunks and convert to Source format
        const groundingChunks = lastMessage.grounding?.groundingChunks || [];
        const groundingSources: Source[] = groundingChunks.map((chunk, idx) => ({
          id: `grounding-${idx}`,
          url: chunk.uri,
          title: chunk.title,
          siteName: chunk.domain,
          favicon: `https://www.google.com/s2/favicons?domain=${chunk.domain}&sz=32`,
          type: guessSourceType(chunk.uri),
          timestamp: Date.now(),
        }));
        
        // Merge and dedupe sources
        const seenUrls = new Set<string>();
        const allSources: Source[] = [];
        
        for (const s of groundingSources) {
          if (!seenUrls.has(s.url)) {
            seenUrls.add(s.url);
            allSources.push(s);
          }
        }
        for (const s of legacySources) {
          if (!seenUrls.has(s.url)) {
            seenUrls.add(s.url);
            allSources.push(s);
          }
        }
        
        // Track session by message ID
        const sessionId = lastMessage.id;
        const isNewSession = currentSessionId !== sessionId;
        if (isNewSession) {
          setCurrentSessionId(sessionId);
          setUserClosedDuringSession(false);
        }
        
        setViewingSources(allSources);
        setViewingImages(images);
        setIsSourcesLive(true);
        
        // Auto-open sources on first source for THIS session
        // BUT only if artifact panel is not currently open (artifact is primary)
        const shouldAutoOpen = (allSources.length > 0 || images.length > 0) && 
                               !panelLayout.isSourcesOpen && 
                               !panelLayout.isArtifactOpen &&
                               (isNewSession || !userClosedDuringSession);
        if (shouldAutoOpen) {
          panelLayout.openSources();
          // Collapse sidebar when panel opens
          if (!isMobile) {
            setSidebarCollapsed(true);
          }
        }
      }
    } else {
      setIsSourcesLive(false);
    }
  }, [messages, isActiveConversationGenerating, currentMode, currentSessionId, userClosedDuringSession, panelLayout.isSourcesOpen, panelLayout.isArtifactOpen, isMobile]);

  const handleNewChat = () => {
    createConversation();
    artifactViewer.closeArtifact();
    panelLayout.closeArtifact();
    panelLayout.closeSources();
    if (isMobile) setSidebarOpen(false);
  };

  const handleSelectConversation = (id: string) => {
    selectConversation(id);
    if (isMobile) setSidebarOpen(false);
  };

  const openSourcesPanel = useCallback((sources: Source[], images: ImageSource[], isLive = false) => {
    setViewingSources(sources);
    setViewingImages(images);
    setIsSourcesLive(isLive);
    panelLayout.openSources();
    // Collapse sidebar when sources panel opens
    if (!isMobile) {
      setSidebarCollapsed(true);
    }
  }, [isMobile, panelLayout]);

  const closeSourcesPanel = useCallback(() => {
    panelLayout.closeSources();
    setIsSourcesPanelExpanded(false);
    // Mark that user manually closed during this session
    if (isSourcesLive) {
      setUserClosedDuringSession(true);
    }
  }, [isSourcesLive, panelLayout]);

  const handleOpenArtifact = useCallback((artifact: Artifact) => {
    artifactViewer.openArtifact(artifact);
    panelLayout.openArtifact();
    // Collapse sidebar when artifact opens
    if (!isMobile) {
      setSidebarCollapsed(true);
    }
  }, [artifactViewer, panelLayout, isMobile]);

  const handleCloseArtifact = useCallback(() => {
    artifactViewer.closeArtifact();
    panelLayout.closeArtifact();
  }, [artifactViewer, panelLayout]);

  const handleShareArtifact = useCallback(async () => {
    if (!user || !profile || !artifactViewer.activeArtifact || !activeConversation) {
      toast({
        title: "Sign in required",
        description: "Please sign in to share research artifacts.",
      });
      return;
    }
    
    setIsSharing(true);
    try {
      const shareId = await createArtifactShareLink(
        user.uid,
        profile.displayName || profile.username || 'Anonymous',
        artifactViewer.activeArtifact,
        activeConversation.id
      );
      
      const url = getArtifactShareUrl(shareId);
      await navigator.clipboard.writeText(url);
      
      toast({
        title: "Link copied",
        description: "Share link has been copied to clipboard.",
      });
    } catch (error) {
      console.error('Error sharing artifact:', error);
      toast({
        title: "Share failed",
        description: "Failed to create share link. Please try again.",
      });
    } finally {
      setIsSharing(false);
    }
  }, [user, profile, artifactViewer.activeArtifact, activeConversation]);

  // Show loading state during initial Firebase sync
  if (isInitialLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-background fixed inset-0">
        <div className="flex flex-col items-center gap-4 animate-ink-in">
          <div className="w-8 h-8 border-2 border-foreground/20 border-t-foreground/60 rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">Loading your conversations...</p>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="h-full w-full flex bg-background overflow-hidden relative fixed inset-0">
        {/* Mobile overlay backdrop */}
        {isMobile && sidebarOpen && (
          <div 
            className="fixed inset-0 bg-overlay/60 z-30 animate-in fade-in duration-200"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar - hidden on mobile unless open */}
        <div className={cn(
          "h-full",
          isMobile && "fixed inset-y-0 left-0 z-40 transform transition-transform duration-300 ease-out",
          isMobile && !sidebarOpen && "-translate-x-full",
          isMobile && sidebarOpen && "translate-x-0",
          !isMobile && "relative"
        )}>
          <ChatSidebar
            conversations={conversations}
            activeConversationId={activeConversation?.id || null}
            onSelectConversation={handleSelectConversation}
            onDeleteConversation={deleteConversation}
            onNewChat={handleNewChat}
            isCollapsed={isMobile ? false : sidebarCollapsed}
            onToggleCollapse={isMobile ? () => setSidebarOpen(false) : () => {
              const newCollapsed = !sidebarCollapsed;
              if (!newCollapsed && panelLayout.isArtifactOpen && panelLayout.isSourcesOpen) {
                panelLayout.closeSources();
              }
              setSidebarCollapsed(newCollapsed);
            }}
            generatingConversationId={generatingConversationId}
            messageQueue={messageQueue}
            getConversationStatus={getConversationStatus}
            onPauseQueued={pauseQueuedMessage}
            onResumeQueued={resumeQueuedMessage}
            onCancelQueued={cancelQueuedMessage}
            onOpenSearch={() => setIsSearchOpen(true)}
            isMobile={isMobile}
            projects={projects}
            onRenameConversation={renameConversation}
            onTogglePinConversation={togglePinConversation}
            onMoveConversationToProject={moveConversationToProject}
            onCreateProject={createProject}
            onRenameProject={renameProject}
            onDeleteProject={deleteProject}
            onUpdateProject={updateProject}
          />
        </div>

        {/* Main Content - ensure minimum width so chat doesn't squeeze */}
        <main className={cn(
          "flex-1 flex flex-col overflow-hidden relative z-10",
          "min-w-[360px]"
        )}>
          {/* Mobile header with menu button */}
          {isMobile && (
            <div className="flex items-center h-14 px-4 border-b border-border bg-card shrink-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 -ml-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
              >
                <Menu className="w-5 h-5" strokeWidth={1.5} />
              </button>
              <span className="ml-3 font-serif text-base tracking-tight text-foreground">
                o5 <span className="text-muted-foreground">Fetch</span>
              </span>
            </div>
          )}

          {/* Scrollable content area */}
          <div className="flex-1 relative overflow-hidden">
            {/* Chat area - scrollable */}
            <div className={cn(
              "absolute inset-0",
              isEmpty ? "overflow-hidden" : "overflow-y-auto",
              !isEmpty && "pb-32" // Space for floating input
            )}>
              {/* Empty state */}
              {isEmpty && (
                <div className="h-full flex flex-col items-center justify-center px-6 pb-20 animate-ink-in">
                  <h1 className={cn(
                    "font-serif text-foreground/95 mb-3 tracking-tight",
                    isMobile ? "text-4xl" : "text-5xl"
                  )}>
                    o5 Fetch
                  </h1>
                  <p className={cn(
                    "text-foreground/55 text-center max-w-lg leading-relaxed",
                    isMobile ? "text-[14px]" : "text-[16px]"
                  )}>
                    A workspace for deep, structured research
                  </p>
                </div>
              )}

              {/* Messages */}
              {!isEmpty && (
                <ErrorBoundary>
                  <MessageList 
                    messages={messages} 
                    onOpenArtifact={handleOpenArtifact}
                    onOpenSources={openSourcesPanel}
                    onRetry={retry}
                    onEditMessage={editMessage}
                    onNavigateBranch={navigateBranch}
                  />
                </ErrorBoundary>
              )}
            </div>

            {/* Floating input - positioned at bottom */}
            <div className={cn(
              "absolute bottom-0 left-0 right-0 z-20",
              "pointer-events-none",
              isMobile ? "py-3 px-1" : "py-5"
            )}>
              <div className="pointer-events-auto">
                <MessageInput
                  onSubmit={send}
                  onStop={stop}
                  isLoading={isProcessing}
                  isActiveGenerating={isActiveConversationGenerating}
                  queueCount={getQueueCount()}
                  placeholder={isEmpty ? "What would you like to research?" : "Continue the conversation..."}
                  defaultMode={currentMode}
                  onModeChange={setCurrentMode}
                  hasUsedResearch={hasUsedResearch}
                  onNewChat={createConversation}
                />
              </div>
            </div>
          </div>
        </main>

        {/* Artifact Panel - Smart layout aware */}
        {(() => {
          const viewedId = artifactViewer.activeArtifact?.id;
          const displayArtifact = 
            (streamingArtifact && streamingArtifact.id === viewedId)
              ? streamingArtifact
              : artifactViewer.activeArtifact;

          // If the artifact belongs to a failed/aborted assistant message, show a small status line.
          // This keeps the panel in sync with the chat bubble (and avoids the "stuck generating" feel).
          let statusText: string | undefined;
          let statusVariant: 'error' | 'muted' | undefined;
          if (displayArtifact && !displayArtifact.isStreaming) {
            const ownerMessage = [...messages]
              .reverse()
              .find(m => m.role === 'assistant' && (m.artifacts || []).some(a => a.id === displayArtifact.id));

            if (ownerMessage?.isFailed) {
              const msg = ownerMessage.errorMessage || 'Generation interrupted';
              const lower = msg.toLowerCase();
              statusVariant = 'error';
              if (lower.includes('stopped') || lower.includes('abort')) statusText = 'Stopped';
              else if (lower.includes('rate limit') || lower.includes('capacity') || lower.includes('exhausted')) statusText = 'Rate limited';
              else statusText = 'Failed';
            }
          }
          
          return (
            <ArtifactViewer
              artifact={displayArtifact}
              isOpen={panelLayout.isArtifactOpen && artifactViewer.isOpen}
              onClose={handleCloseArtifact}
              isExpanded={artifactViewer.isExpanded}
              onToggleExpand={artifactViewer.toggleExpand}
              isMobile={isMobile}
              isOverlay={panelLayout.isArtifactOverlay}
              onShare={handleShareArtifact}
              isSharing={isSharing}
              statusText={statusText}
              statusVariant={statusVariant}
            />
          );
        })()}

        {/* Sources Panel - Smart layout aware */}
        <SourcesPanel
          sources={viewingSources}
          images={viewingImages}
          isOpen={panelLayout.isSourcesOpen}
          onClose={closeSourcesPanel}
          isExpanded={isSourcesPanelExpanded}
          onToggleExpand={() => setIsSourcesPanelExpanded(!isSourcesPanelExpanded)}
          isLive={isSourcesLive}
          isMobile={isMobile}
          isOverlay={panelLayout.isSourcesOverlay}
        />

        {/* Search Modal */}
        <ConversationSearch
          conversations={conversations}
          onSelectConversation={handleSelectConversation}
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
        />
      </div>
    </ErrorBoundary>
  );
}
