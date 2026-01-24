import { useState, useEffect, useCallback, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { useChat } from '@/hooks/useChat';
import { useArtifactViewer } from '@/hooks/useArtifactViewer';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useIsMobile } from '@/hooks/use-mobile';
import { usePanelLayout } from '@/hooks/usePanelLayout';
import { useFirebaseSync } from '@/hooks/useFirebaseSync';
import { ChatSidebar, MessageInput, MessageList, ArtifactViewer } from '@/components/chat';
import { ConversationSearch } from '@/components/chat/ConversationSearch';
import { SourcesPanel } from '@/components/chat/SourcesPanel';
import { EmptyState } from '@/components/chat/EmptyState';
import { MessageListSkeleton } from '@/components/chat/MessageListSkeleton';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Menu } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type { Source, ImageSource, ResponseMode } from '@/types/conversation';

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
  } = useChat();

  const artifactViewer = useArtifactViewer();
  const panelLayout = usePanelLayout(isMobile);
  
  // Firebase sync for authenticated users
  useFirebaseSync();
  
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
  
  // Loading state for conversation switching
  const [isConversationLoading, setIsConversationLoading] = useState(false);
  const [loadingConversationId, setLoadingConversationId] = useState<string | null>(null);

  // Use visible messages (filtered for active branch) - memoized via store
  const messages = useMemo(() => getVisibleMessages(), [getVisibleMessages]);
  const isEmpty = messages.length === 0 && !isConversationLoading;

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
    if (isActiveConversationGenerating && currentMode === 'research') {
      const lastMessage = messages[messages.length - 1];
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
    // Show loading state briefly for conversation switch
    if (id !== activeConversation?.id) {
      setLoadingConversationId(id);
      setIsConversationLoading(true);
      // Clear loading after a short delay (messages load quickly from local state)
      setTimeout(() => {
        setIsConversationLoading(false);
        setLoadingConversationId(null);
      }, 150);
    }
    selectConversation(id);
    if (isMobile) setSidebarOpen(false);
  };
  
  // Handle suggestion click from empty state
  const handleSuggestionClick = useCallback((query: string, mode: ResponseMode) => {
    setCurrentMode(mode);
    send(query, mode);
  }, [send, setCurrentMode]);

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

  const handleOpenArtifact = useCallback((artifact: any) => {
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

  return (
    <ErrorBoundary>
      <div className="h-full w-full flex bg-background overflow-hidden relative fixed inset-0">
        {/* Mobile overlay backdrop */}
        {isMobile && sidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/60 z-30 animate-in fade-in duration-200"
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
              // When expanding sidebar while both panels are open, close sources panel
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
          />
        </div>

        {/* Main Content - ensure minimum width so chat doesn't squeeze */}
        <main className={cn(
          "flex-1 flex flex-col overflow-hidden relative z-10",
          "min-w-[360px]"
        )}>
          {/* Mobile header with menu button */}
          {isMobile && (
            <div className="flex items-center h-14 px-4 border-b border-white/[0.06] bg-[#0a0a0a]">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 -ml-2 rounded-xl text-foreground/50 hover:text-foreground/80 hover:bg-white/[0.06] transition-colors"
              >
                <Menu className="w-5 h-5" strokeWidth={1.5} />
              </button>
              <span className="ml-3 font-serif text-base tracking-tight text-foreground/80">
                o5 <span className="text-foreground/45">Fetch</span>
              </span>
            </div>
          )}

          {/* Chat area */}
          <div className="flex-1 overflow-y-auto">
            {/* Loading skeleton for conversation switch */}
            {isConversationLoading && (
              <MessageListSkeleton />
            )}
            
            {/* Empty state with suggestions */}
            {isEmpty && !isConversationLoading && (
              <EmptyState 
                onSuggestionClick={handleSuggestionClick}
                isMobile={isMobile}
              />
            )}

            {/* Messages */}
            {!isEmpty && !isConversationLoading && (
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

          {/* Input area */}
          <div className={cn(
            "border-t border-white/[0.05] bg-[#0a0a0a] relative z-20",
            isMobile ? "py-3" : "py-5",
            isEmpty && "border-t-0 bg-transparent"
          )}>
            <MessageInput
              onSubmit={send}
              onStop={stop}
              isLoading={isProcessing}
              isActiveGenerating={isActiveConversationGenerating}
              queueCount={getQueueCount()}
              placeholder={isEmpty ? "Ask anything..." : "Continue the conversation..."}
              defaultMode={currentMode}
              onModeChange={setCurrentMode}
            />
          </div>
        </main>

        {/* Artifact Panel - Smart layout aware */}
        {(() => {
          const viewedId = artifactViewer.activeArtifact?.id;
          const displayArtifact = 
            (streamingArtifact && streamingArtifact.id === viewedId)
              ? streamingArtifact
              : artifactViewer.activeArtifact;
          
          return (
            <ArtifactViewer
              artifact={displayArtifact}
              isOpen={panelLayout.isArtifactOpen && artifactViewer.isOpen}
              onClose={handleCloseArtifact}
              isExpanded={artifactViewer.isExpanded}
              onToggleExpand={artifactViewer.toggleExpand}
              isMobile={isMobile}
              isOverlay={panelLayout.isArtifactOverlay}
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
