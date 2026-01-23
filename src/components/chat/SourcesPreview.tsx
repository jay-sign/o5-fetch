import { Globe, Image, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Source, ImageSource } from '@/types/conversation';

interface SourcesPreviewProps {
  sources: Source[];
  images: ImageSource[];
  onClick: () => void;
  isLive?: boolean;
}

/**
 * Structured inline sources preview with label.
 * Shows site icons and image thumbnails in a dedicated section.
 */
export function SourcesPreview({
  sources,
  images,
  onClick,
  isLive = false,
}: SourcesPreviewProps) {
  if (sources.length === 0 && images.length === 0) return null;

  const visibleSources = sources.slice(-8);
  const visibleImages = images.slice(-4);
  const hiddenSourceCount = Math.max(0, sources.length - 8);
  const hiddenImageCount = Math.max(0, images.length - 4);

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 sm:gap-2.5 py-1.5 px-2 sm:py-2 sm:px-2.5 rounded-lg",
        "bg-white/[0.02] active:bg-white/[0.04]",
        "border border-white/[0.04] active:border-white/[0.08]",
        "transition-all duration-200 group"
      )}
    >
      {/* Label */}
      <span className="text-[9px] sm:text-[10px] uppercase tracking-wider font-medium text-foreground/35">
        Sources
      </span>

      {/* Stacked favicons - smaller on mobile */}
      {sources.length > 0 && (
        <div className="flex items-center -space-x-1">
          {visibleSources.map((source, i) => (
            <div
              key={source.id}
              className={cn(
                "w-4 h-4 sm:w-5 sm:h-5 rounded flex items-center justify-center",
                "bg-background border border-white/[0.08]",
                isLive && "animate-in fade-in slide-in-from-left-1 duration-150"
              )}
              style={{
                animationDelay: isLive ? `${i * 20}ms` : undefined,
                zIndex: visibleSources.length - i,
              }}
            >
              {source.favicon ? (
                <img src={source.favicon} alt="" className="w-2.5 h-2.5 sm:w-3 sm:h-3 object-contain" />
              ) : (
                <Globe className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-muted-foreground/40" strokeWidth={1.5} />
              )}
            </div>
          ))}
          {hiddenSourceCount > 0 && (
            <span className="text-[8px] sm:text-[9px] text-foreground/30 ml-1">+{hiddenSourceCount}</span>
          )}
        </div>
      )}

      {/* Image thumbnails - compact */}
      {images.length > 0 && (
        <>
          {sources.length > 0 && <div className="w-px h-2.5 sm:h-3 bg-white/[0.06]" />}
          <div className="flex items-center gap-0.5">
            {visibleImages.map((img, i) => (
              <div
                key={img.id}
                className={cn(
                  "w-4 h-3 sm:w-5 sm:h-4 rounded overflow-hidden",
                  "border border-white/[0.08]",
                  isLive && "animate-in fade-in zoom-in-95 duration-150"
                )}
                style={{ animationDelay: isLive ? `${(visibleSources.length + i) * 20}ms` : undefined }}
              >
                <img src={img.thumbnailUrl} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
            {hiddenImageCount > 0 && (
              <span className="text-[8px] sm:text-[9px] text-foreground/30 ml-0.5">+{hiddenImageCount}</span>
            )}
          </div>
        </>
      )}

      {/* Arrow */}
      <ChevronRight 
        className="w-3 h-3 text-muted-foreground/20 group-hover:text-foreground/40 transition-colors ml-auto" 
        strokeWidth={1.5} 
      />
    </button>
  );
}
