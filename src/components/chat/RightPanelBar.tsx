import { FileText, Link2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RightPanelBarProps {
  hasArtifact: boolean;
  hasSources: boolean;
  isArtifactOpen: boolean;
  isSourcesOpen: boolean;
  onToggleArtifact: () => void;
  onToggleSources: () => void;
  artifactStreaming?: boolean;
  sourcesLive?: boolean;
  sourcesCount?: number;
}

/**
 * Vertical bar on the right edge with icons to toggle panels.
 * Shows indicators for active/streaming content.
 */
export function RightPanelBar({
  hasArtifact,
  hasSources,
  isArtifactOpen,
  isSourcesOpen,
  onToggleArtifact,
  onToggleSources,
  artifactStreaming = false,
  sourcesLive = false,
  sourcesCount = 0,
}: RightPanelBarProps) {
  // Don't render if nothing to show
  if (!hasArtifact && !hasSources) return null;

  return (
    <div className="h-full w-12 flex flex-col items-center py-4 bg-[#0a0a0a] border-l border-white/[0.06]">
      {/* Panel toggles */}
      <div className="flex flex-col gap-2">
        {/* Artifact toggle */}
        {hasArtifact && (
          <button
            onClick={onToggleArtifact}
            className={cn(
              "relative w-10 h-10 rounded-xl flex items-center justify-center transition-all",
              isArtifactOpen
                ? "bg-white/[0.1] text-foreground shadow-sm"
                : "text-foreground/40 hover:text-foreground/70 hover:bg-white/[0.05]"
            )}
            title={isArtifactOpen ? "Close Research" : "Open Research"}
          >
            {isArtifactOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            {/* Streaming indicator */}
            {artifactStreaming && !isArtifactOpen && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        )}

        {/* Sources toggle */}
        {hasSources && (
          <button
            onClick={onToggleSources}
            className={cn(
              "relative w-10 h-10 rounded-xl flex items-center justify-center transition-all",
              isSourcesOpen
                ? "bg-white/[0.1] text-foreground shadow-sm"
                : "text-foreground/40 hover:text-foreground/70 hover:bg-white/[0.05]"
            )}
            title={isSourcesOpen ? "Close Sources" : "Open Sources"}
          >
            {isSourcesOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <>
                <Link2 className="w-4 h-4" />
                {/* Sources count badge */}
                {sourcesCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500/80 text-[9px] font-medium text-white flex items-center justify-center">
                    {sourcesCount > 99 ? '99+' : sourcesCount}
                  </span>
                )}
              </>
            )}
            {/* Live indicator */}
            {sourcesLive && !isSourcesOpen && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
