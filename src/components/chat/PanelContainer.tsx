import { useRef, useEffect } from 'react';
import { X, Maximize2, Minimize2, FileText, Link2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Artifact } from '@/types/conversation';
import type { Source, ImageSource } from '@/types/conversation';
import { ArtifactContent } from './ArtifactContent';
import { SourcesContent } from './SourcesContent';
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet';

type ActivePanel = 'artifact' | 'sources' | null;

interface PanelContainerProps {
  // Artifact
  artifact: Artifact | null;
  
  // Sources
  sources: Source[];
  images: ImageSource[];
  isSourcesLive?: boolean;
  
  // State
  activePanel: ActivePanel;
  onClose: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  
  isMobile?: boolean;
}

/**
 * Container that renders either artifact or sources panel content.
 * Designed to work alongside RightPanelBar for inline layout.
 */
export function PanelContainer({
  artifact,
  sources,
  images,
  isSourcesLive = false,
  activePanel,
  onClose,
  isExpanded,
  onToggleExpand,
  isMobile = false,
}: PanelContainerProps) {
  if (!activePanel) return null;
  
  const isArtifact = activePanel === 'artifact';
  const title = isArtifact ? artifact?.name || 'Research' : 'Sources';
  const isStreaming = isArtifact ? artifact?.isStreaming : isSourcesLive;

  // Panel content
  const panelContent = (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06] bg-[#0c0c0c]/80 backdrop-blur-sm">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
            isArtifact ? "bg-foreground/5" : "bg-emerald-500/10"
          )}>
            {isArtifact ? (
              <FileText className="w-4 h-4 text-foreground/60" />
            ) : (
              <Link2 className="w-4 h-4 text-emerald-400/70" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-sans font-medium text-foreground/90 truncate">
              {title}
            </h3>
            {isStreaming && (
              <span className="text-xs text-emerald-400/60">
                {isArtifact ? 'Generating...' : 'Collecting...'}
              </span>
            )}
            {!isStreaming && activePanel === 'sources' && (
              <span className="text-xs text-foreground/40">
                {sources.length} sources · {images.length} images
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {!isMobile && (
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
          )}
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/[0.08] text-muted-foreground hover:text-foreground transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {isArtifact && artifact && (
          <ArtifactContent artifact={artifact} isMobile={isMobile} />
        )}
        {!isArtifact && (
          <SourcesContent 
            sources={sources} 
            images={images} 
            isLive={isSourcesLive}
            isMobile={isMobile}
          />
        )}
      </div>
    </div>
  );

  // Mobile: Bottom sheet
  if (isMobile) {
    return (
      <Sheet open={!!activePanel} onOpenChange={(open) => { if (!open) onClose(); }}>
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

  // Desktop: Inline panel that pushes content - responsive width
  return (
    <div
      className={cn(
        "h-full flex flex-col overflow-hidden border-l border-white/[0.06]",
        "bg-[#0a0a0a]",
        "flex-shrink-0",
        isExpanded 
          ? "fixed inset-0 z-50 border-l-0" 
          : "w-[380px] lg:w-[440px] xl:w-[500px] 2xl:w-[560px]"
      )}
    >
      {panelContent}
    </div>
  );
}
