import { useState, useEffect, useCallback, useMemo } from 'react';

type PanelType = 'artifact' | 'sources' | null;

interface PanelLayoutConfig {
  /** Current layout mode based on screen size */
  layoutMode: 'overlay' | 'exclusive' | 'dual';
  /** Which panel is currently active (for exclusive/overlay modes) */
  activePanel: PanelType;
  /** Whether artifact panel should be open */
  isArtifactOpen: boolean;
  /** Whether sources panel should be open */
  isSourcesOpen: boolean;
  /** Whether artifact panel should render as overlay */
  isArtifactOverlay: boolean;
  /** Whether sources panel should render as overlay */
  isSourcesOverlay: boolean;
  /** Open artifact panel (PRIORITY - will override sources in exclusive mode) */
  openArtifact: () => void;
  /** Open sources panel (will not close artifact in exclusive mode) */
  openSources: () => void;
  /** Close artifact panel */
  closeArtifact: () => void;
  /** Close sources panel */
  closeSources: () => void;
  /** Toggle artifact panel */
  toggleArtifact: () => void;
  /** Toggle sources panel */
  toggleSources: () => void;
}

const BREAKPOINTS = {
  /** Below this: panels overlay chat */
  overlay: 1024,
  /** Below this: only one panel at a time */
  exclusive: 1440,
  /** Above this: both panels can show */
  dual: 1440,
};

/**
 * Smart panel layout manager that adapts to screen size:
 * - Small screens (<1024px): Panels overlay the chat
 * - Medium screens (1024-1440px): Only one panel at a time, side-by-side
 * - Large screens (>1440px): Both panels can be open simultaneously
 * 
 * PRIORITY: Artifact panel is the main panel and takes priority over sources.
 * In exclusive mode, opening artifact will close sources, but opening sources
 * will NOT close artifact.
 */
export function usePanelLayout(isMobile: boolean): PanelLayoutConfig {
  const [screenWidth, setScreenWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1920
  );
  const [artifactRequested, setArtifactRequested] = useState(false);
  const [sourcesRequested, setSourcesRequested] = useState(false);
  const [activePanel, setActivePanel] = useState<PanelType>(null);

  // Track screen width
  useEffect(() => {
    const handleResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Determine layout mode
  const layoutMode = useMemo((): 'overlay' | 'exclusive' | 'dual' => {
    if (isMobile || screenWidth < BREAKPOINTS.overlay) return 'overlay';
    if (screenWidth < BREAKPOINTS.exclusive) return 'exclusive';
    return 'dual';
  }, [isMobile, screenWidth]);

  // Calculate actual panel visibility based on mode
  // PRIORITY: Artifact always wins in exclusive mode
  const { isArtifactOpen, isSourcesOpen } = useMemo(() => {
    if (layoutMode === 'dual') {
      // Both can be open
      return { isArtifactOpen: artifactRequested, isSourcesOpen: sourcesRequested };
    }
    
    // Exclusive or overlay: artifact takes priority
    if (artifactRequested) {
      // Artifact is always shown if requested
      return { isArtifactOpen: true, isSourcesOpen: false };
    }
    if (sourcesRequested) {
      // Sources only show if artifact is not requested
      return { isArtifactOpen: false, isSourcesOpen: true };
    }
    
    return { isArtifactOpen: false, isSourcesOpen: false };
  }, [layoutMode, artifactRequested, sourcesRequested]);

  // Overlay status
  const isArtifactOverlay = layoutMode === 'overlay' && isArtifactOpen;
  const isSourcesOverlay = layoutMode === 'overlay' && isSourcesOpen;

  // Panel control functions
  // ARTIFACT: High priority - will close sources in exclusive mode
  const openArtifact = useCallback(() => {
    setArtifactRequested(true);
    setActivePanel('artifact');
    // In non-dual mode, artifact takes priority - sources will be hidden by the computed state
    // No need to explicitly close sources request; user may want it back after artifact closes
  }, []);

  // SOURCES: Low priority - will NOT close artifact in exclusive mode
  const openSources = useCallback(() => {
    setSourcesRequested(true);
    // Only set active panel to sources if artifact is not open
    if (!artifactRequested) {
      setActivePanel('sources');
    }
    // Note: In exclusive mode, if artifact is open, sources won't show until artifact closes
    // This is intentional - artifact is the main panel
  }, [artifactRequested]);

  const closeArtifact = useCallback(() => {
    setArtifactRequested(false);
    if (activePanel === 'artifact') {
      setActivePanel(sourcesRequested ? 'sources' : null);
    }
  }, [activePanel, sourcesRequested]);

  const closeSources = useCallback(() => {
    setSourcesRequested(false);
    if (activePanel === 'sources') {
      setActivePanel(artifactRequested ? 'artifact' : null);
    }
  }, [activePanel, artifactRequested]);

  const toggleArtifact = useCallback(() => {
    if (artifactRequested) {
      closeArtifact();
    } else {
      openArtifact();
    }
  }, [artifactRequested, closeArtifact, openArtifact]);

  const toggleSources = useCallback(() => {
    if (sourcesRequested && isSourcesOpen) {
      closeSources();
    } else {
      openSources();
    }
  }, [sourcesRequested, isSourcesOpen, closeSources, openSources]);

  return {
    layoutMode,
    activePanel,
    isArtifactOpen,
    isSourcesOpen,
    isArtifactOverlay,
    isSourcesOverlay,
    openArtifact,
    openSources,
    closeArtifact,
    closeSources,
    toggleArtifact,
    toggleSources,
  };
}
