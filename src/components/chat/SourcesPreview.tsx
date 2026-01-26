import { Globe, Image, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useEffect, useRef } from 'react';
import type { Source, ImageSource } from '@/types/conversation';
import { useSourceMetadata } from '@/hooks/useSourceMetadata';

interface SourcesPreviewProps {
  sources: Source[];
  images: ImageSource[];
  onClick: () => void;
  isLive?: boolean;
  /** Visual variant - 'default' or 'error' for failed states */
  variant?: 'default' | 'error';
}

// Reliable favicon component with fallback
function SourceFavicon({ 
  src, 
  domain, 
  className = "w-3 h-3" 
}: { 
  src?: string; 
  domain: string; 
  className?: string;
}) {
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const lastGoodSrc = useRef<string | null>(null);

  // Remember the last non-Google favicon we saw so we don't flicker/downgrade
  // when metadata updates come in with only fallback values.
  useEffect(() => {
    if (src && !src.includes('google.com/s2/favicons')) {
      lastGoodSrc.current = src;
    }
  }, [src]);
  
  const googleFavicon = `https://www.google.com/s2/favicons?sz=32&domain_url=${encodeURIComponent(`https://${domain}`)}`;
  const preferredSrc = src || lastGoodSrc.current;
  const finalSrc = error ? googleFavicon : (preferredSrc || googleFavicon);

  // Reset state only when the actual requested image URL changes
  useEffect(() => {
    setError(false);
    setLoaded(false);
  }, [finalSrc]);
  
  return (
    <>
      {/* Always show a placeholder while loading or if the favicon can’t be loaded */}
      {!loaded && (
        <Globe className={cn(className, "text-subtle-foreground absolute")} strokeWidth={2.25} />
      )}
      <img 
        src={finalSrc}
        alt="" 
        className={cn(className, "object-contain", !loaded && "opacity-0")}
        onLoad={() => setLoaded(true)}
        onError={() => {
          // First failure: switch to Google favicon; if that fails too, keep placeholder.
          if (!error && finalSrc !== googleFavicon) setError(true);
        }}
        referrerPolicy="no-referrer"
        decoding="async"
        loading="eager"
      />
    </>
  );
}

/**
 * Structured inline sources preview with label.
 * Shows site icons and image thumbnails in a dedicated section.
 * Fetches metadata to ensure icons always load.
 */
export function SourcesPreview({
  sources,
  images,
  onClick,
  isLive = false,
  variant = 'default',
}: SourcesPreviewProps) {
  // Enrich sources with metadata (favicons, titles)
  const enrichedSources = useSourceMetadata(sources);
  const isError = variant === 'error';
  
  if (sources.length === 0 && images.length === 0) return null;

  // Limit visible sources/images to prevent overflow
  const maxSources = 6;
  const maxImages = 3;
  const visibleSources = enrichedSources.slice(-maxSources);
  const visibleImages = images.slice(-maxImages);
  const hiddenSourceCount = Math.max(0, sources.length - maxSources);
  const hiddenImageCount = Math.max(0, images.length - maxImages);
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 sm:gap-2 py-1.5 px-2.5 sm:px-3 rounded-full",
        "transition-all duration-200 group/sources",
        "max-w-full overflow-hidden flex-shrink min-w-0",
        isError 
          ? "bg-destructive/10 hover:bg-destructive/15" 
          : "bg-surface-1 hover:bg-surface-hover"
      )}
    >
      {/* Stacked favicons - hide on very small screens if many sources */}
      {enrichedSources.length > 0 && (
        <div className="hidden xs:flex items-center -space-x-1.5 flex-shrink-0">
          {visibleSources.slice(0, 4).map((source, i) => {
            const domain = (() => {
              try { return new URL(source.url).hostname.replace('www.', ''); }
              catch { return source.siteName || 'unknown'; }
            })();
            
            return (
              <div
                key={source.id}
                className={cn(
                  "w-4 h-4 rounded-full flex items-center justify-center relative flex-shrink-0",
                  "bg-background",
                  isLive && "animate-in fade-in slide-in-from-left-1 duration-150"
                )}
                style={{
                  animationDelay: isLive ? `${i * 20}ms` : undefined,
                  zIndex: visibleSources.length - i,
                }}
              >
                <SourceFavicon src={source.favicon} domain={domain} className="w-2.5 h-2.5" />
              </div>
            );
          })}
        </div>
      )}

      {/* Label with count - responsive text */}
      <span className={cn(
        "text-[11px] sm:text-xs transition-colors whitespace-nowrap",
        isError 
          ? "text-destructive/70 group-hover/sources:text-destructive" 
          : "text-muted-foreground group-hover/sources:text-secondary-foreground"
      )}>
        {sources.length} {sources.length === 1 ? 'source' : 'sources'}
        <span className="hidden sm:inline">
          {images.length > 0 && `, ${images.length} ${images.length === 1 ? 'image' : 'images'}`}
        </span>
      </span>

      {/* Arrow */}
      <ChevronRight 
        className={cn(
          "w-3 h-3 transition-colors flex-shrink-0",
          isError 
            ? "text-destructive/50 group-hover/sources:text-destructive/70" 
            : "text-subtle-foreground group-hover/sources:text-muted-foreground"
        )}
        strokeWidth={2.25}
      />
    </button>
  );
}
