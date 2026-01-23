import { useState, useEffect } from 'react';
import { FileText, Link2, X, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Artifact } from '@/types/conversation';
import type { Source, ImageSource } from '@/types/conversation';
import { ArtifactContent } from './ArtifactContent';
import { SourcesContent } from './SourcesContent';
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet';

type PanelTab = 'artifact' | 'sources';

interface UnifiedPanelProps {
  // Artifact props
  artifact: Artifact | null;
  isArtifactOpen: boolean;
  onCloseArtifact: () => void;
  isArtifactExpanded: boolean;
  onToggleArtifactExpand: () => void;
  
  // Sources props
  sources: Source[];
  images: ImageSource[];
  isSourcesOpen: boolean;
  onCloseSources: () => void;
  isSourcesExpanded: boolean;
  onToggleSourcesExpand: () => void;
  isSourcesLive?: boolean;
  
  isMobile?: boolean;
}

/**
 * Unified panel that shows artifact or sources with tabs when both are available.
 * Provides seamless switching between content types.
 */
export function UnifiedPanel({
  artifact,
  isArtifactOpen,
  onCloseArtifact,
  isArtifactExpanded,
  onToggleArtifactExpand,
  sources,
  images,
  isSourcesOpen,
  onCloseSources,
  isSourcesExpanded,
  onToggleSourcesExpand,
  isSourcesLive = false,
  isMobile = false,
}: UnifiedPanelProps) {
  const hasArtifact = !!(isArtifactOpen && artifact);
  const hasSources = !!(isSourcesOpen && (sources.length > 0 || images.length > 0 || isSourcesLive));
  const hasBoth = hasArtifact && hasSources;
  
  // Determine which tab to show
  const [activeTab, setActiveTab] = useState<PanelTab>('artifact');
  
  // Auto-switch to artifact when it starts streaming
  useEffect(() => {
    if (artifact?.isStreaming && isArtifactOpen) {
      setActiveTab('artifact');
    }
  }, [artifact?.isStreaming, isArtifactOpen]);
  
  // Auto-switch to sources if only sources are open
  useEffect(() => {
    if (hasSources && !hasArtifact) {
      setActiveTab('sources');
    } else if (hasArtifact && !hasSources) {
      setActiveTab('artifact');
    }
  }, [hasArtifact, hasSources]);

  const isOpen = hasArtifact || hasSources;
  if (!isOpen) return null;

  const isExpanded = activeTab === 'artifact' ? isArtifactExpanded : isSourcesExpanded;
  const onToggleExpand = activeTab === 'artifact' ? onToggleArtifactExpand : onToggleSourcesExpand;
  
  const handleClose = () => {
    if (activeTab === 'artifact') {
      onCloseArtifact();
      if (hasSources) setActiveTab('sources');
    } else {
      onCloseSources();
      if (hasArtifact) setActiveTab('artifact');
    }
  };

  const handleCloseAll = () => {
    onCloseArtifact();
    onCloseSources();
  };

  // Tab switcher component
  const TabSwitcher = () => (
    <div className="flex items-center gap-1 bg-white/[0.04] rounded-lg p-1">
      <button
        onClick={() => setActiveTab('artifact')}
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all",
          activeTab === 'artifact'
            ? "bg-white/[0.1] text-foreground/90 shadow-sm"
            : "text-foreground/40 hover:text-foreground/60"
        )}
      >
        <FileText className="w-3.5 h-3.5" />
        <span>Research</span>
        {artifact?.isStreaming && (
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        )}
      </button>
      <button
        onClick={() => setActiveTab('sources')}
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all",
          activeTab === 'sources'
            ? "bg-white/[0.1] text-foreground/90 shadow-sm"
            : "text-foreground/40 hover:text-foreground/60"
        )}
      >
        <Link2 className="w-3.5 h-3.5" />
        <span>Sources</span>
        <span className={cn(
          "text-[10px] px-1.5 py-0.5 rounded-full tabular-nums",
          activeTab === 'sources' 
            ? "bg-emerald-500/20 text-emerald-400" 
            : "bg-white/[0.06] text-foreground/30"
        )}>
          {sources.length}
        </span>
        {isSourcesLive && activeTab !== 'sources' && (
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        )}
      </button>
    </div>
  );

  // Header component
  const PanelHeader = () => (
    <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/[0.06] relative z-10 bg-[#0c0c0c]/80 backdrop-blur-sm">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {hasBoth ? (
          <TabSwitcher />
        ) : (
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center",
              activeTab === 'artifact' ? "bg-foreground/5" : "bg-emerald-500/10"
            )}>
              {activeTab === 'artifact' ? (
                <FileText className="w-4 h-4 text-foreground/60" />
              ) : (
                <Link2 className="w-4 h-4 text-emerald-400/70" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-sans font-medium text-foreground/90 truncate">
                {activeTab === 'artifact' ? artifact?.name : 'Research Sources'}
              </h3>
              {activeTab === 'artifact' && artifact?.isStreaming && (
                <span className="text-xs text-emerald-400/60">Generating...</span>
              )}
              {activeTab === 'sources' && isSourcesLive && (
                <span className="text-xs text-emerald-400/60">Collecting...</span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1 flex-shrink-0">
        {!isMobile && (
          <>
            <button
              onClick={onToggleExpand}
              className="p-2 rounded-lg hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-colors"
              title={isExpanded ? "Minimize" : "Expand"}
            >
              {isExpanded ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={hasBoth ? handleClose : handleCloseAll}
              className="p-2 rounded-lg hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-colors"
              title={hasBoth ? `Close ${activeTab}` : "Close panel"}
            >
              <X className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );

  // Panel content
  const panelContent = (
    <>
      <PanelHeader />
      <div className="flex-1 overflow-hidden">
        {activeTab === 'artifact' && artifact && (
          <ArtifactContent artifact={artifact} isMobile={isMobile} />
        )}
        {activeTab === 'sources' && (
          <SourcesContent 
            sources={sources} 
            images={images} 
            isLive={isSourcesLive}
            isMobile={isMobile}
          />
        )}
      </div>
    </>
  );

  // Mobile: Use Sheet component
  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={(open) => { if (!open) handleCloseAll(); }}>
        <SheetContent 
          side="bottom" 
          hideCloseButton
          className={cn(
            "h-[92vh] p-0 flex flex-col",
            "bg-[#0a0a0a] border-t border-white/[0.08]",
            "rounded-t-2xl"
          )}
        >
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>
          {panelContent}
        </SheetContent>
      </Sheet>
    );
  }

  // Desktop: Fixed overlay panel
  return (
    <div
      className={cn(
        "fixed top-0 right-0 h-full flex flex-col overflow-hidden z-40",
        "bg-[#0a0a0a]/95 backdrop-blur-xl",
        "border-l border-white/[0.08]",
        "shadow-[-8px_0_32px_rgba(0,0,0,0.5)]",
        isExpanded 
          ? "w-full z-50 border-l-0 bg-[#0a0a0a]" 
          : "w-[520px] xl:w-[580px] 2xl:w-[640px]"
      )}
    >
      {panelContent}
    </div>
  );
}
