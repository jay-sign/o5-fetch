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
  /** Open artifact panel (may close sources in exclusive mode) */
  openArtifact: () => void;
  /** Open sources panel (may close artifact in exclusive mode) */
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
  const { isArtifactOpen, isSourcesOpen } = useMemo(() => {
    if (layoutMode === 'dual') {
      // Both can be open
      return { isArtifactOpen: artifactRequested, isSourcesOpen: sourcesRequested };
    }
    
    // Exclusive or overlay: only one at a time
    if (activePanel === 'artifact') {
      return { isArtifactOpen: artifactRequested, isSourcesOpen: false };
    }
    if (activePanel === 'sources') {
      return { isArtifactOpen: false, isSourcesOpen: sourcesRequested };
    }
    
    return { isArtifactOpen: false, isSourcesOpen: false };
  }, [layoutMode, artifactRequested, sourcesRequested, activePanel]);

  // Overlay status
  const isArtifactOverlay = layoutMode === 'overlay' && isArtifactOpen;
  const isSourcesOverlay = layoutMode === 'overlay' && isSourcesOpen;

  // Panel control functions
  const openArtifact = useCallback(() => {
    setArtifactRequested(true);
    setActivePanel('artifact');
    if (layoutMode !== 'dual') {
      setSourcesRequested(false);
    }
  }, [layoutMode]);

  const openSources = useCallback(() => {
    setSourcesRequested(true);
    setActivePanel('sources');
    if (layoutMode !== 'dual') {
      setArtifactRequested(false);
    }
  }, [layoutMode]);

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
    if (artifactRequested && activePanel === 'artifact') {
      closeArtifact();
    } else {
      openArtifact();
    }
  }, [artifactRequested, activePanel, closeArtifact, openArtifact]);

  const toggleSources = useCallback(() => {
    if (sourcesRequested && activePanel === 'sources') {
      closeSources();
    } else {
      openSources();
    }
  }, [sourcesRequested, activePanel, closeSources, openSources]);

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
