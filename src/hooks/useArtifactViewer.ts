import { useState, useCallback } from 'react';
import type { Artifact } from '@/types/conversation';

/**
 * Manages artifact panel state
 * Supports viewing different artifacts from the conversation
 */
export function useArtifactViewer() {
  const [activeArtifact, setActiveArtifact] = useState<Artifact | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openArtifact = useCallback((artifact: Artifact) => {
    setActiveArtifact(artifact);
    setIsOpen(true);
  }, []);

  const closeArtifact = useCallback(() => {
    setIsOpen(false);
    // Keep artifact in state briefly for exit animation
    setTimeout(() => setActiveArtifact(null), 300);
  }, []);

  // Update artifact content (for streaming updates)
  const updateArtifactContent = useCallback((artifact: Artifact) => {
    setActiveArtifact(artifact);
  }, []);

  return {
    activeArtifact,
    isOpen,
    // Keep these for backwards compatibility but they're no longer used
    isExpanded: false,
    openArtifact,
    closeArtifact,
    toggleExpand: () => {},
    updateArtifactContent,
  };
}
