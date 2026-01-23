import { Globe, Image, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Source, ImageSource } from '@/types/conversation';

interface SourcesTriggerProps {
  sources: Source[];
  images: ImageSource[];
  onClick: () => void;
  isLive?: boolean;
  className?: string;
  /** Number of search queries used (for display) */
  searchQueriesCount?: number;
}

/**
 * Compact trigger button that shows source/image count and opens the SourcesPanel.
 * Shows animated stacking icons during live research.
 */
export function SourcesTrigger({ 
  sources, 
  images, 
  onClick, 
  isLive = false,
  className,
  searchQueriesCount = 0 
}: SourcesTriggerProps) {
  if (sources.length === 0 && images.length === 0) return null;

  const recentSources = sources.slice(-5);
  const recentImages = images.slice(-3);

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 w-full text-left",
        "py-3 px-4 rounded-xl",
        "bg-white/[0.02] hover:bg-white/[0.04]",
        "border border-white/[0.05] hover:border-white/[0.1]",
        "transition-all duration-300 group",
        className
      )}
    >
      {/* Stacked source favicons */}
      <div className="flex items-center -space-x-2">
        {recentSources.map((source, i) => (
          <div
            key={source.id}
            className={cn(
              "w-7 h-7 rounded-lg flex items-center justify-center",
              "bg-background border border-white/[0.1]",
              "shadow-sm shadow-black/30",
              isLive && "animate-in fade-in slide-in-from-left-2 duration-300"
            )}
            style={{
              animationDelay: isLive ? `${i * 50}ms` : undefined,
              zIndex: recentSources.length - i,
            }}
          >
            {source.favicon ? (
              <img src={source.favicon} alt="" className="w-4 h-4 object-contain" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-muted-foreground/50" strokeWidth={1.5} />
            )}
          </div>
        ))}
        {sources.length > 5 && (
          <div className={cn(
            "w-7 h-7 rounded-lg flex items-center justify-center",
            "bg-background border border-white/[0.1]",
            "text-[10px] font-medium text-foreground/40"
          )}>
            +{sources.length - 5}
          </div>
        )}
      </div>

      {/* Separator */}
      {images.length > 0 && sources.length > 0 && (
        <div className="w-px h-5 bg-white/[0.06]" />
      )}

      {/* Image thumbnails */}
      {images.length > 0 && (
        <div className="flex items-center gap-1.5">
          {recentImages.map((img, i) => (
            <div
              key={img.id}
              className={cn(
                "w-8 h-6 rounded-md overflow-hidden",
                "border border-white/[0.08]",
                isLive && "animate-in fade-in zoom-in-95 duration-300"
              )}
              style={{ animationDelay: isLive ? `${(recentSources.length + i) * 50}ms` : undefined }}
            >
              <img
                src={img.thumbnailUrl}
                alt=""
                className="w-full h-full object-cover"
              />
            </div>
          ))}
          {images.length > 3 && (
            <span className="text-[10px] text-foreground/30">+{images.length - 3}</span>
          )}
        </div>
      )}

      {/* Label */}
      <div className="flex-1 min-w-0">
        <span className="text-[12px] text-foreground/50 group-hover:text-foreground/70 transition-colors">
          {searchQueriesCount > 0 && `${searchQueriesCount} search${searchQueriesCount !== 1 ? 'es' : ''}`}
          {searchQueriesCount > 0 && sources.length > 0 && ' · '}
          {sources.length > 0 && `${sources.length} source${sources.length !== 1 ? 's' : ''}`}
          {(searchQueriesCount > 0 || sources.length > 0) && images.length > 0 && ' · '}
          {images.length > 0 && `${images.length} image${images.length !== 1 ? 's' : ''}`}
        </span>
        {isLive && (
          <span className="ml-2 text-[10px] text-emerald-400/50">collecting...</span>
        )}
      </div>

      {/* Arrow */}
      <ChevronRight 
        className="w-4 h-4 text-muted-foreground/30 group-hover:text-emerald-400/60 group-hover:translate-x-0.5 transition-all" 
        strokeWidth={1.5} 
      />
    </button>
  );
}
