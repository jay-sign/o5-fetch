import { useState, useEffect, useMemo, forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Play, Globe, FileText, ShoppingBag, Loader2 } from 'lucide-react';
import type { Source } from '@/types/conversation';
import { supabase } from '@/integrations/supabase/client';

interface RichSourceCardProps {
  source: Source;
  /** Whether to start fetching metadata immediately or wait for visibility */
  prefetch?: boolean;
  className?: string;
}

interface LinkMetadata {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  domain: string;
  type: 'article' | 'video' | 'product' | 'website';
  finalUrl?: string;
}

// Shared cache for metadata
const metadataCache = new Map<string, LinkMetadata>();

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string) {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([^&\s?#]+)/,
    /youtube\.com\/shorts\/([^&\s?#]+)/,
    /youtube\.com\/live\/([^&\s?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function getTypeIcon(type: LinkMetadata['type'] | null, isVideo: boolean) {
  if (isVideo) return <Play className="w-2.5 h-2.5 fill-current" />;
  if (type === 'article') return <FileText className="w-2.5 h-2.5" />;
  if (type === 'product') return <ShoppingBag className="w-2.5 h-2.5" />;
  return <Globe className="w-2.5 h-2.5" />;
}

/**
 * Rich source card with metadata fetching and preview.
 * Used in the sources panel for displaying individual sources.
 * 
 * HIERARCHY:
 * - Title: 83% (foreground)
 * - Site name: 50% (muted-foreground)
 * - Description: 55% (readable but clearly secondary)
 */
export const RichSourceCard = forwardRef<HTMLAnchorElement, RichSourceCardProps>(
  function RichSourceCard({ source, prefetch = false, className }, ref) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchAttempts, setFetchAttempts] = useState(0);
  const [faviconLoaded, setFaviconLoaded] = useState(false);
  const [faviconError, setFaviconError] = useState(false);

  const url = source.url;
  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);

  // Check if URL is a redirect that needs resolving
  const needsRedirectResolution = useMemo(() => {
    return url.includes('vertexaisearch.cloud.google.com/grounding-api-redirect');
  }, [url]);

  // Fetch metadata
  const fetchMetadata = async (bypassCache = false) => {
    // Check cache first
    if (!bypassCache && metadataCache.has(url)) {
      const cached = metadataCache.get(url)!;
      if (cached.title || cached.description || cached.image) {
        setMetadata(cached);
        return;
      }
      metadataCache.delete(url);
    }

    if (fetchAttempts >= 2) return;

    setIsLoading(true);
    setFetchAttempts(prev => prev + 1);

    try {
      const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
        body: { 
          url,
          resolveRedirects: needsRedirectResolution 
        },
      });

      if (!error && data?.success && data?.data) {
        const result: LinkMetadata = {
          ...data.data,
          domain: data.data.domain || domain,
          favicon: data.data.favicon || getFaviconUrl(domain),
        };
        
        const hasUsefulData = !!(result.title || result.description || result.image);
        if (hasUsefulData) {
          metadataCache.set(url, result);
        }
        setMetadata(result);
      }
    } catch (err) {
      console.warn('Source metadata fetch failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-fetch for cards that should prefetch or are redirect URLs
  useEffect(() => {
    if ((prefetch || needsRedirectResolution) && fetchAttempts === 0) {
      const timer = setTimeout(() => fetchMetadata(false), 50);
      return () => clearTimeout(timer);
    }
  }, [prefetch, needsRedirectResolution, fetchAttempts]);

  // Determine display values - use Source type's actual properties
  const displayTitle = metadata?.title || source.title || domain;
  const displayDescription = metadata?.description || source.snippet;
  const displaySiteName = metadata?.siteName || source.siteName || domain;
  const displayImage = metadata?.image || source.image;
  const displayFavicon = metadata?.favicon || source.favicon || getFaviconUrl(domain);
  const displayType = metadata?.type || (youtubeId ? 'video' : 'website');
  const isVideo = displayType === 'video' || !!youtubeId;

  // YouTube thumbnail
  const youtubeThumbnail = youtubeId && !displayImage 
    ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
    : null;
  
  const hasImage = displayImage || youtubeThumbnail;

  return (
    <a
      ref={ref}
      href={metadata?.finalUrl || url}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={() => {
        if (!metadata && fetchAttempts < 2) {
          fetchMetadata(fetchAttempts > 0);
        }
      }}
      className={cn(
        "block rounded-xl overflow-hidden group",
        "bg-surface-1 hover:bg-surface-hover",
        "transition-all duration-200",
        className
      )}
    >
      {/* Image preview */}
      {hasImage && (
        <div className="relative aspect-[1.91/1] bg-secondary/20 overflow-hidden">
          <img
            src={displayImage || youtubeThumbnail || ''}
            alt=""
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center bg-overlay/20">
              <div className="w-10 h-10 rounded-full bg-background/90 flex items-center justify-center">
                <Play className="w-4 h-4 text-foreground fill-foreground ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="p-3 space-y-2">
        {/* Site info row */}
        <div className="flex items-center gap-2">
          <div className={cn(
            "w-5 h-5 rounded-md flex items-center justify-center shrink-0 relative",
            "bg-secondary/40"
          )}>
            {isLoading ? (
              <Loader2 className="w-2.5 h-2.5 text-muted-foreground animate-spin" />
            ) : !faviconLoaded || faviconError ? (
              getTypeIcon(displayType, isVideo)
            ) : null}
            {!isLoading && !faviconError && (
              <img
                src={displayFavicon}
                alt=""
                className={cn(
                  "w-3.5 h-3.5 object-contain",
                  !faviconLoaded && "opacity-0"
                )}
                onLoad={() => setFaviconLoaded(true)}
                onError={() => setFaviconError(true)}
                referrerPolicy="no-referrer"
              />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-[13px] font-medium text-foreground group-hover:text-foreground line-clamp-2 leading-snug transition-colors">
              {displayTitle}
            </h4>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              {displaySiteName}
            </p>
          </div>
          <ExternalLink className="w-4 h-4 text-muted-foreground/30 group-hover:text-accent-foreground/60 transition-colors flex-shrink-0" strokeWidth={2.25} />
        </div>

        {/* Description - improved contrast */}
        {displayDescription && (
          <p className="text-[12px] text-[hsl(0,0%,55%)] line-clamp-2 leading-relaxed">
            {displayDescription}
          </p>
        )}
      </div>
    </a>
  );
});
