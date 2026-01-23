import { useState, useEffect, useCallback, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { useChat } from '@/hooks/useChat';
import { useArtifactViewer } from '@/hooks/useArtifactViewer';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useIsMobile } from '@/hooks/use-mobile';
import { ChatSidebar, MessageInput, MessageList } from '@/components/chat';
import { ConversationSearch } from '@/components/chat/ConversationSearch';
import { RightPanelBar } from '@/components/chat/RightPanelBar';
import { PanelContainer } from '@/components/chat/PanelContainer';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Menu } from 'lucide-react';
import type { Source, ImageSource } from '@/types/conversation';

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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // Mobile sidebar state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  
  // Sources panel state
  const [isSourcesPanelOpen, setIsSourcesPanelOpen] = useState(false);
  const [isSourcesPanelExpanded, setIsSourcesPanelExpanded] = useState(false);
  const [viewingSources, setViewingSources] = useState<Source[]>([]);
  const [viewingImages, setViewingImages] = useState<ImageSource[]>([]);
  const [isSourcesLive, setIsSourcesLive] = useState(false);
  
  // Track if user manually closed the panel during this generation session
  const [userClosedDuringSession, setUserClosedDuringSession] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

  // Use visible messages (filtered for active branch) - memoized via store
  const messages = useMemo(() => getVisibleMessages(), [getVisibleMessages]);
  const isEmpty = messages.length === 0;

  // Close mobile sidebar when switching to desktop
  useEffect(() => {
    if (!isMobile) {
      setSidebarOpen(false);
    }
  }, [isMobile]);

  // Keyboard shortcuts
  useKeyboardShortcuts([
    { key: 'n', ctrl: true, action: () => createConversation(), description: 'New chat' },
    { key: 'Escape', action: () => { if (isActiveConversationGenerating) stop(); }, description: 'Stop' },
    { key: 'b', ctrl: true, action: () => isMobile ? setSidebarOpen(s => !s) : setSidebarCollapsed(s => !s), description: 'Toggle sidebar' },
    { key: 'k', ctrl: true, action: () => setIsSearchOpen(true), description: 'Search chats' },
  ]);

  // Auto-open artifact panel when artifact starts streaming
  // Also close sidebar when artifact opens (panel coordination)
  useEffect(() => {
    if (streamingArtifact && streamingArtifact.isStreaming) {
      artifactViewer.openArtifact(streamingArtifact);
      // Close sidebar when artifact panel opens
      if (!isMobile) {
        setSidebarCollapsed(true);
      }
    }
  }, [streamingArtifact?.id, streamingArtifact?.isStreaming, isMobile]);

  // Sync artifact viewer with latest state (content AND completion)
  // This effect ensures the viewer updates when:
  // 1. New content streams in (content changes)
  // 2. Artifact completes (isStreaming becomes false)
  useEffect(() => {
    if (streamingArtifact && artifactViewer.isOpen) {
      artifactViewer.updateArtifactContent(streamingArtifact);
    }
  }, [streamingArtifact?.content, streamingArtifact?.isStreaming]);

  // Fallback sync: When streamingArtifact is cleared or completes, reconcile
  // the artifact viewer against the finalized artifact in conversation messages.
  // This ensures the panel shows "Completed" state and final content.
  useEffect(() => {
    if (!artifactViewer.isOpen || !artifactViewer.activeArtifact) return;
    
    // If there's an active streaming artifact matching the viewed one, skip fallback
    // (the direct prop derivation handles real-time updates)
    const viewedId = artifactViewer.activeArtifact.id;
    if (streamingArtifact && streamingArtifact.id === viewedId) return;

    // Find the finalized artifact in conversation messages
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

    // Update viewer if the finalized state differs
    const current = artifactViewer.activeArtifact;
    if (
      finalizedArtifact.content !== current.content ||
      finalizedArtifact.isStreaming !== current.isStreaming
    ) {
      artifactViewer.updateArtifactContent(finalizedArtifact);
    }
  }, [messages, streamingArtifact?.id, artifactViewer.isOpen, artifactViewer.activeArtifact?.id]);

  // Track live sources during research with auto-open logic
  // Now handles BOTH legacy sources AND grounding chunks
  useEffect(() => {
    if (isActiveConversationGenerating && currentMode === 'research') {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage?.role === 'assistant' && !lastMessage.isComplete) {
        // Collect legacy sources
        const legacySources = lastMessage.sources || [];
        const images = lastMessage.images || [];
        
        // Collect grounding chunks and convert to Source format for unified display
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
        
        // Merge and dedupe sources (grounding takes priority)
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
        
        // Track session by message ID - reset tracking on NEW session (new request)
        const sessionId = lastMessage.id;
        const isNewSession = currentSessionId !== sessionId;
        if (isNewSession) {
          // New session started - ALWAYS reset user close tracking for new requests
          setCurrentSessionId(sessionId);
          setUserClosedDuringSession(false);
        }
        
        setViewingSources(allSources);
        setViewingImages(images);
        setIsSourcesLive(true);
        
        // Auto-open on first source for THIS session
        // If it's a new session OR user hasn't closed the panel in current session
        const shouldAutoOpen = (allSources.length > 0 || images.length > 0) && 
                               !isSourcesPanelOpen && 
                               (isNewSession || !userClosedDuringSession);
        if (shouldAutoOpen) {
          setIsSourcesPanelOpen(true);
        }
      }
    } else {
      setIsSourcesLive(false);
      // DON'T reset session tracking here - keep it until a new session starts
      // This allows the next request to properly detect it's a "new session"
    }
  }, [messages, isActiveConversationGenerating, currentMode, currentSessionId, userClosedDuringSession, isSourcesPanelOpen]);

  const handleNewChat = () => {
    createConversation();
    artifactViewer.closeArtifact();
    setIsSourcesPanelOpen(false);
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
    setIsSourcesPanelOpen(true);
    // Close sidebar when sources panel opens
    if (!isMobile) {
      setSidebarCollapsed(true);
    }
  }, [isMobile]);

  const closeSourcesPanel = useCallback(() => {
    setIsSourcesPanelOpen(false);
    setIsSourcesPanelExpanded(false);
    // Mark that user manually closed during this session
    if (isSourcesLive) {
      setUserClosedDuringSession(true);
    }
  }, [isSourcesLive]);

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
              setSidebarCollapsed(newCollapsed);
              // When expanding sidebar, close sources panel if both artifact and sources are open
              if (!newCollapsed && artifactViewer.isOpen && isSourcesPanelOpen) {
                setIsSourcesPanelOpen(false);
                setIsSourcesPanelExpanded(false);
              }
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
          "flex-1 flex flex-col overflow-hidden relative z-10"
        )}>
          {/* Mobile header with menu button */}
          {isMobile && (
            <div className="flex items-center h-14 px-4 border-b border-white/[0.05] bg-[#0a0a0a]">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 -ml-2 rounded-lg text-foreground/60 hover:text-foreground hover:bg-white/[0.05] transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="ml-2 font-serif text-base tracking-tight text-foreground/70">
                o5 <span className="text-foreground/40">Fetch</span>
              </span>
            </div>
          )}

          {/* Chat area */}
          <div className="flex-1 overflow-y-auto">
            {/* Empty state */}
            {isEmpty && (
              <div className="h-full flex flex-col items-center justify-center px-6 animate-ink-in">
                <h1 className={cn(
                  "font-serif text-foreground/90 mb-4 tracking-tight",
                  isMobile ? "text-3xl" : "text-5xl"
                )}>
                  o5 Fetch
                </h1>
                <p className={cn(
                  "text-foreground/40 text-center max-w-sm leading-relaxed",
                  isMobile ? "text-[14px]" : "text-[15px]"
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
                  onOpenArtifact={artifactViewer.openArtifact}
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
            "border-t border-white/[0.04] bg-[#0a0a0a]/90 backdrop-blur-sm relative z-20",
            isMobile ? "py-3" : "py-5",
            isEmpty && "border-t-0"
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

        {/* Right Panel Section - Bar + Content */}
        {!isMobile && (() => {
          const viewedId = artifactViewer.activeArtifact?.id;
          const displayArtifact = 
            (streamingArtifact && streamingArtifact.id === viewedId)
              ? streamingArtifact
              : artifactViewer.activeArtifact;
          
          const hasArtifact = !!displayArtifact;
          const hasSources = viewingSources.length > 0 || viewingImages.length > 0 || isSourcesLive;
          const activePanel = artifactViewer.isOpen ? 'artifact' : isSourcesPanelOpen ? 'sources' : null;
          
          return (
            <>
              {/* Panel Content */}
              <PanelContainer
                artifact={displayArtifact}
                sources={viewingSources}
                images={viewingImages}
                isSourcesLive={isSourcesLive}
                activePanel={activePanel}
                onClose={() => {
                  if (artifactViewer.isOpen) artifactViewer.closeArtifact();
                  if (isSourcesPanelOpen) closeSourcesPanel();
                }}
                isExpanded={artifactViewer.isOpen ? artifactViewer.isExpanded : isSourcesPanelExpanded}
                onToggleExpand={artifactViewer.isOpen ? artifactViewer.toggleExpand : () => setIsSourcesPanelExpanded(!isSourcesPanelExpanded)}
                isMobile={false}
              />
              
              {/* Right Bar */}
              <RightPanelBar
                hasArtifact={hasArtifact}
                hasSources={hasSources}
                isArtifactOpen={artifactViewer.isOpen}
                isSourcesOpen={isSourcesPanelOpen}
                onToggleArtifact={() => {
                  if (artifactViewer.isOpen) {
                    artifactViewer.closeArtifact();
                  } else if (displayArtifact) {
                    artifactViewer.openArtifact(displayArtifact);
                    // Close sources when opening artifact
                    if (isSourcesPanelOpen) closeSourcesPanel();
                  }
                }}
                onToggleSources={() => {
                  if (isSourcesPanelOpen) {
                    closeSourcesPanel();
                  } else {
                    setIsSourcesPanelOpen(true);
                    // Close artifact when opening sources
                    if (artifactViewer.isOpen) artifactViewer.closeArtifact();
                  }
                }}
                artifactStreaming={displayArtifact?.isStreaming}
                sourcesLive={isSourcesLive}
                sourcesCount={viewingSources.length}
              />
            </>
          );
        })()}

        {/* Mobile: Use sheet-based panel */}
        {isMobile && (() => {
          const viewedId = artifactViewer.activeArtifact?.id;
          const displayArtifact = 
            (streamingArtifact && streamingArtifact.id === viewedId)
              ? streamingArtifact
              : artifactViewer.activeArtifact;
          
          const activePanel = artifactViewer.isOpen ? 'artifact' : isSourcesPanelOpen ? 'sources' : null;
          
          return (
            <PanelContainer
              artifact={displayArtifact}
              sources={viewingSources}
              images={viewingImages}
              isSourcesLive={isSourcesLive}
              activePanel={activePanel}
              onClose={() => {
                if (artifactViewer.isOpen) artifactViewer.closeArtifact();
                if (isSourcesPanelOpen) closeSourcesPanel();
              }}
              isExpanded={false}
              onToggleExpand={() => {}}
              isMobile={true}
            />
          );
        })()}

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
