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
        <Globe className={cn(className, "text-muted-foreground/40 absolute")} strokeWidth={1.5} />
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
}: SourcesPreviewProps) {
  // Enrich sources with metadata (favicons, titles)
  const enrichedSources = useSourceMetadata(sources);
  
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
        "inline-flex items-center gap-2 py-1.5 px-2.5 rounded-lg",
        "bg-white/[0.02] hover:bg-white/[0.04]",
        "border border-white/[0.04] hover:border-white/[0.08]",
        "transition-all duration-200 group",
        "max-w-full overflow-hidden flex-shrink min-w-0"
      )}
    >
      {/* Label */}
      <span className="text-[10px] uppercase tracking-wider font-medium text-foreground/35 flex-shrink-0">
        Sources
      </span>

      {/* Stacked favicons - constrained width */}
      {enrichedSources.length > 0 && (
        <div className="flex items-center -space-x-1 flex-shrink-0">
          {visibleSources.slice(0, 6).map((source, i) => {
            const domain = (() => {
              try { return new URL(source.url).hostname.replace('www.', ''); }
              catch { return source.siteName || 'unknown'; }
            })();
            
            return (
              <div
                key={source.id}
                className={cn(
                  "w-5 h-5 rounded flex items-center justify-center relative flex-shrink-0",
                  "bg-background border border-white/[0.08]",
                  isLive && "animate-in fade-in slide-in-from-left-1 duration-150"
                )}
                style={{
                  animationDelay: isLive ? `${i * 20}ms` : undefined,
                  zIndex: visibleSources.length - i,
                }}
              >
                <SourceFavicon src={source.favicon} domain={domain} />
              </div>
            );
          })}
          {(hiddenSourceCount > 0 || visibleSources.length > 6) && (
            <span className="text-[9px] text-foreground/30 ml-1.5 flex-shrink-0">
              +{Math.max(hiddenSourceCount, visibleSources.length - 6 + hiddenSourceCount)}
            </span>
          )}
        </div>
      )}

      {/* Image thumbnails - constrained */}
      {images.length > 0 && (
        <>
          {enrichedSources.length > 0 && <div className="w-px h-3 bg-white/[0.06] flex-shrink-0" />}
          <div className="flex items-center gap-0.5 flex-shrink-0">
            {visibleImages.slice(0, 3).map((img, i) => (
              <div
                key={img.id}
                className={cn(
                  "w-5 h-4 rounded overflow-hidden flex-shrink-0",
                  "border border-white/[0.08]",
                  isLive && "animate-in fade-in zoom-in-95 duration-150"
                )}
                style={{ animationDelay: isLive ? `${(visibleSources.length + i) * 20}ms` : undefined }}
              >
                <img src={img.thumbnailUrl} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
            {(hiddenImageCount > 0 || visibleImages.length > 3) && (
              <span className="text-[9px] text-foreground/30 ml-0.5 flex-shrink-0">
                +{Math.max(hiddenImageCount, visibleImages.length - 3 + hiddenImageCount)}
              </span>
            )}
          </div>
        </>
      )}

      {/* Arrow */}
      <ChevronRight 
        className="w-3 h-3 text-muted-foreground/20 group-hover:text-foreground/40 transition-colors flex-shrink-0" 
        strokeWidth={1.5} 
      />
    </button>
  );
}
