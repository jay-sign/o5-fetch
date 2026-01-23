import { FileText, Link2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RightPanelBarProps {
  hasArtifact: boolean;
  hasSources: boolean;
  isArtifactOpen: boolean;
  isSourcesOpen: boolean;
  onOpenArtifact: () => void;
  onOpenSources: () => void;
  artifactStreaming?: boolean;
  sourcesLive?: boolean;
  sourcesCount?: number;
}

/**
 * Minimal vertical bar with icons to open panels.
 * Only appears on medium screens as a fallback when panels can't fit inline.
 * No close buttons - users close panels from the panel itself.
 */
export function RightPanelBar({
  hasArtifact,
  hasSources,
  isArtifactOpen,
  isSourcesOpen,
  onOpenArtifact,
  onOpenSources,
  artifactStreaming = false,
  sourcesLive = false,
  sourcesCount = 0,
}: RightPanelBarProps) {
  // Don't render if nothing to show or if panel is already open
  const showArtifactButton = hasArtifact && !isArtifactOpen;
  const showSourcesButton = hasSources && !isSourcesOpen;
  
  if (!showArtifactButton && !showSourcesButton) return null;

  return (
    <div className="h-full w-11 flex flex-col items-center py-4 bg-[#0a0a0a] border-l border-white/[0.06]">
      <div className="flex flex-col gap-2">
        {/* Artifact button */}
        {showArtifactButton && (
          <button
            onClick={onOpenArtifact}
            className={cn(
              "relative w-9 h-9 rounded-xl flex items-center justify-center transition-all",
              "text-foreground/40 hover:text-foreground/80 hover:bg-white/[0.06]"
            )}
            title="Open Research"
          >
            <FileText className="w-4 h-4" />
            {artifactStreaming && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        )}

        {/* Sources button */}
        {showSourcesButton && (
          <button
            onClick={onOpenSources}
            className={cn(
              "relative w-9 h-9 rounded-xl flex items-center justify-center transition-all",
              "text-foreground/40 hover:text-foreground/80 hover:bg-white/[0.06]"
            )}
            title="Open Sources"
          >
            <Link2 className="w-4 h-4" />
            {sourcesCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-emerald-500/80 text-[8px] font-medium text-white flex items-center justify-center">
                {sourcesCount > 99 ? '99+' : sourcesCount}
              </span>
            )}
            {sourcesLive && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
