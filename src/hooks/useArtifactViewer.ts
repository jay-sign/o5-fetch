import { useState, useCallback } from 'react';
import type { Artifact } from '@/types/conversation';

/**
 * Manages artifact panel state
 * Supports viewing different artifacts from the conversation
 */
export function useArtifactViewer() {
  const [activeArtifact, setActiveArtifact] = useState<Artifact | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const openArtifact = useCallback((artifact: Artifact) => {
    setActiveArtifact(artifact);
    setIsOpen(true);
  }, []);

  const closeArtifact = useCallback(() => {
    setIsOpen(false);
    setIsExpanded(false);
    // Keep artifact in state briefly for exit animation
    setTimeout(() => setActiveArtifact(null), 300);
  }, []);

  const toggleExpand = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  // Update artifact content (for streaming updates)
  const updateArtifactContent = useCallback((artifact: Artifact) => {
    setActiveArtifact(artifact);
  }, []);

  return {
    activeArtifact,
    isOpen,
    isExpanded,
    openArtifact,
    closeArtifact,
    toggleExpand,
    updateArtifactContent,
  };
}
