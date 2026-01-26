import { useState, useEffect, useCallback, forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface LinkMetadata {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  domain: string;
  type: 'article' | 'video' | 'product' | 'website';
}

// Shared cache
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
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

interface AttachedLinkCardProps {
  url: string;
  variant?: 'single' | 'compact';
  /** For single variant: match the message bubble width */
  matchBubbleWidth?: boolean;
}

/**
 * Rich attached link card for user messages.
 * Single variant: Full preview card with image.
 * Compact variant: Smaller card for multi-link display.
 */
export function AttachedLinkCard({ url, variant = 'single', matchBubbleWidth }: AttachedLinkCardProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [faviconError, setFaviconError] = useState(false);

  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  const faviconSrc = metadata?.favicon || getFaviconUrl(domain);

  const fetchMetadata = useCallback(async () => {
    // Always try to fetch metadata for all URLs (including YouTube)
    if (metadataCache.has(url)) {
      const cached = metadataCache.get(url)!;
      const cachedHasUsefulFields = !!(cached.title || cached.description || cached.image);
      if (cachedHasUsefulFields) {
        setMetadata(cached);
        setIsLoading(false);
        return;
      }
      // Old/empty cached value: discard and refetch (important for YouTube)
      metadataCache.delete(url);
    }

    try {
      const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
        body: { url },
      });

      if (!error && data?.success && data?.data) {
        const partial = !!data?.partial;
        const result: LinkMetadata = {
          ...data.data,
          domain: data.data.domain || domain,
          favicon: data.data.favicon || getFaviconUrl(domain),
        };

        // Avoid caching “empty/partial” results (e.g. some YouTube pages) so a later fetch can improve them.
        const hasUsefulFields = !!(result.title || result.description || result.image);
        if (!partial && hasUsefulFields) {
          metadataCache.set(url, result);
        }
        setMetadata(result);
      }
    } catch (err) {
      console.warn('Preview fetch failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [url, domain]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // Unified card layout for all link types (including YouTube)
  const renderCard = () => {
    const isYouTube = !!youtubeId;
    // For YouTube, use high-quality thumbnail; for others, use fetched image
    const thumbUrl = isYouTube
      ? (metadata?.image || `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`)
      : metadata?.image;
    const hasImage = !!thumbUrl;
    const isVideo = isYouTube || metadata?.type === 'video';
    // Use fetched title for all links including YouTube
    const title = metadata?.title || (isYouTube ? 'YouTube video' : domain);
    const description = metadata?.description;
    const siteName = metadata?.siteName || (isYouTube ? 'YouTube' : domain);
    const cardFavicon = isYouTube ? getFaviconUrl('youtube.com') : faviconSrc;

    // Single variant: Full card with image
    if (variant === 'single') {
      return (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "block group rounded-xl overflow-hidden",
            "border border-border/50 hover:border-border/80",
            "bg-background/50 hover:bg-background/70",
            "transition-all duration-200",
            // Responsive width: match bubble or use default sizing
            matchBubbleWidth ? "w-full" : "w-full max-w-[320px]"
          )}
        >
          {hasImage && (
            <div className="relative aspect-[1.91/1]">
              <div className={cn("relative overflow-hidden bg-muted/20 w-full h-full")}>
                <img
                  src={thumbUrl}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
              {isVideo && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center",
                    "group-hover:scale-105 transition-transform duration-200",
                    "bg-foreground/80 backdrop-blur-sm"
                  )}>
                    <Play className="w-5 h-5 ml-0.5 text-background fill-background" />
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="px-3.5 py-3">
            <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2 mb-1">
              {title}
            </p>
            {description && (
              <p className="text-[11.5px] text-muted-foreground line-clamp-2 leading-relaxed mb-2">
                {description}
              </p>
            )}
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded overflow-hidden shrink-0 bg-muted/30 flex items-center justify-center">
                {!faviconError ? (
                  <img
                    src={cardFavicon}
                    alt=""
                    className="w-3 h-3 object-contain"
                    loading="lazy"
                    onError={() => setFaviconError(true)}
                  />
                ) : (
                  <Globe className="w-2.5 h-2.5 text-muted-foreground" />
                )}
              </span>
              <span className="text-[11px] text-muted-foreground truncate">
                {siteName}
              </span>
              <ExternalLink className="w-3 h-3 text-muted-foreground ml-auto shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
        </a>
      );
    }

    // Compact variant: Row card for multi-link
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "group flex items-center gap-2.5 rounded-lg px-3 py-2",
          "border border-border/40 hover:border-border/60",
          "bg-muted/10 hover:bg-muted/20",
          "transition-all duration-200"
        )}
      >
        {/* Thumbnail or favicon */}
        <span className={cn(
          "rounded-md overflow-hidden shrink-0 bg-muted/30 flex items-center justify-center relative",
          hasImage ? "w-10 h-10" : "w-8 h-8"
        )}>
          {hasImage ? (
            <>
              <img
                src={thumbUrl}
                alt=""
                className="w-full h-full object-cover"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
              {isVideo && (
                <div className="absolute inset-0 flex items-center justify-center bg-overlay/50">
                  <Play className="w-3.5 h-3.5 text-foreground fill-foreground" />
                </div>
              )}
            </>
          ) : !faviconError ? (
            <img
              src={cardFavicon}
              alt=""
              className="w-4 h-4 object-contain"
              loading="lazy"
              onError={() => setFaviconError(true)}
            />
          ) : (
            <Globe className="w-3.5 h-3.5 text-muted-foreground" />
          )}
        </span>
        
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-medium text-foreground/85 truncate leading-tight">
            {title || domain}
          </p>
          <p className="text-[10px] text-muted-foreground truncate">
            {siteName}
          </p>
        </div>
        
        <ExternalLink className="w-3 h-3 text-muted-foreground/40 shrink-0" />
      </a>
    );
  };

  // YouTube should render immediately (thumbnail is deterministic); metadata (title/author) can fill in later.
  if (youtubeId) {
    return renderCard();
  }

  // Loading state for non-YouTube links - MUST match final card dimensions
  if (isLoading) {
    if (variant === 'single') {
      // Single loading: matches full card with image placeholder
      return (
        <div className={cn(
          "rounded-xl overflow-hidden border border-border/50",
          "bg-background/50",
          matchBubbleWidth ? "w-full" : "w-full max-w-[320px]"
        )}>
          {/* Image placeholder with same aspect ratio as final card */}
          <div className="relative aspect-[1.91/1] bg-muted/20 flex items-center justify-center">
            <Loader2 className="w-5 h-5 text-muted-foreground/40 animate-spin" />
          </div>
          {/* Content placeholder matching final layout */}
          <div className="px-3.5 py-3">
            <div className="h-4 w-3/4 rounded bg-muted/30 animate-pulse mb-2" />
            <div className="h-3 w-1/2 rounded bg-muted/20 animate-pulse mb-2" />
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-muted/30 animate-pulse shrink-0" />
              <span className="text-[11px] text-muted-foreground">{domain}</span>
            </div>
          </div>
        </div>
      );
    }
    // Compact loading: matches compact row card height
    return (
      <div className={cn(
        "rounded-lg border border-border/40 bg-muted/10",
        "flex items-center gap-2.5 px-3 py-2 h-[52px]",
        "w-full"
      )}>
        <div className="w-10 h-10 rounded-md bg-muted/30 animate-pulse shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="h-3.5 w-3/4 rounded bg-muted/30 animate-pulse mb-1" />
          <div className="h-2.5 w-1/2 rounded bg-muted/20 animate-pulse" />
        </div>
      </div>
    );
  }

  // Fallback if no metadata
  if (!metadata) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "group flex items-center gap-3 rounded-xl px-4 py-3",
          "border border-border/40 hover:border-border/60",
          "bg-muted/10 hover:bg-muted/20",
          "transition-all duration-200",
          variant === 'single' 
            ? (matchBubbleWidth ? "w-full" : "w-full max-w-[320px]")
            : "w-full"
        )}
      >
        <span className="w-8 h-8 rounded-lg bg-muted/30 flex items-center justify-center shrink-0">
          <Globe className="w-4 h-4 text-muted-foreground" />
        </span>
        <span className="text-[13px] text-secondary-foreground truncate flex-1">{domain}</span>
        <ExternalLink className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      </a>
    );
  }

  return renderCard();
}

interface UserLinkPreviewsProps {
  urls: string[];
  className?: string;
}

/**
 * Smart link previews for user messages.
 * Single link: Shows full attached card matching parent width.
 * Multiple links: Shows compact row list.
 */
export function UserLinkPreviews({ urls, className }: UserLinkPreviewsProps) {
  if (!urls.length) return null;

  // Single link: Full preview attached to message, matching bubble width
  if (urls.length === 1) {
    return (
      <div className={cn("mt-2.5 w-full", className)}>
        <AttachedLinkCard url={urls[0]} variant="single" matchBubbleWidth />
      </div>
    );
  }

  // Multiple links: Compact row cards that fill the width
  return (
    <div className={cn("mt-2.5 flex flex-col gap-1.5 w-full", className)}>
      {urls.slice(0, 5).map((url, idx) => (
        <AttachedLinkCard key={`${url}-${idx}`} url={url} variant="compact" />
      ))}
      {urls.length > 5 && (
        <span className="text-[11px] text-muted-foreground px-1">
          +{urls.length - 5} more link{urls.length - 5 > 1 ? 's' : ''}
        </span>
      )}
    </div>
  );
}

interface AttachedLinksInBubbleProps {
  urls: string[];
}

/**
 * Link previews designed to be embedded inside the user message bubble.
 * Seamlessly attached appearance with matching styling.
 */
export const AttachedLinksInBubble = forwardRef<HTMLDivElement, AttachedLinksInBubbleProps>(
  function AttachedLinksInBubble({ urls }, ref) {
    if (!urls.length) return null;

    // Single link: clean embedded card
    if (urls.length === 1) {
      return (
        <div ref={ref} className="w-full min-w-0">
          <InBubbleLinkCard url={urls[0]} />
        </div>
      );
    }

    // Multiple links: stacked compact cards
    return (
      <div ref={ref} className="flex flex-col gap-1.5 w-full min-w-0">
        {urls.slice(0, 4).map((url, idx) => (
          <InBubbleLinkCard key={`${url}-${idx}`} url={url} compact />
        ))}
        {urls.length > 4 && (
          <span className="text-[10px] text-foreground/40 px-1">
            +{urls.length - 4} more
          </span>
        )}
      </div>
    );
  }
);

interface InBubbleLinkCardProps {
  url: string;
  compact?: boolean;
}

/**
 * Minimal link card that lives inside the user bubble.
 * Uses subtle styling to feel attached rather than separate.
 */
const InBubbleLinkCard = forwardRef<HTMLDivElement, InBubbleLinkCardProps>(
  function InBubbleLinkCard({ url, compact = false }, ref) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [faviconError, setFaviconError] = useState(false);

  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  const faviconSrc = metadata?.favicon || getFaviconUrl(domain);

  const fetchMetadata = useCallback(async () => {
    if (metadataCache.has(url)) {
      const cached = metadataCache.get(url)!;
      if (cached.title || cached.description || cached.image) {
        setMetadata(cached);
        setIsLoading(false);
        return;
      }
      metadataCache.delete(url);
    }

    try {
      const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
        body: { url },
      });

      if (!error && data?.success && data?.data) {
        const result: LinkMetadata = {
          ...data.data,
          domain: data.data.domain || domain,
          favicon: data.data.favicon || getFaviconUrl(domain),
        };
        if (result.title || result.description || result.image) {
          metadataCache.set(url, result);
        }
        setMetadata(result);
      }
    } catch (err) {
      console.warn('Preview fetch failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [url, domain]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  const isYouTube = !!youtubeId;
  const thumbUrl = isYouTube
    ? (metadata?.image || `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`)
    : metadata?.image;
  const hasImage = !!thumbUrl && !compact;
  const isVideo = isYouTube || metadata?.type === 'video';
  const title = metadata?.title || (isYouTube ? 'YouTube video' : domain);
  const siteName = metadata?.siteName || (isYouTube ? 'YouTube' : domain);
  const cardFavicon = isYouTube ? getFaviconUrl('youtube.com') : faviconSrc;

  // Loading state - MUST match final card dimensions to prevent layout shift
  if (isLoading && !youtubeId) {
    if (compact) {
      // Compact loading: matches compact card height (~40px)
      return (
        <div ref={ref} className={cn(
          "rounded-xl bg-surface-1",
          "flex items-center gap-2.5 px-3 py-2 h-10"
        )}>
          <div className="w-5 h-5 rounded-md bg-foreground/5 animate-pulse shrink-0" />
          <span className="text-[12px] text-muted-foreground truncate">{domain}</span>
        </div>
      );
    }
    // Full loading: matches full card with image placeholder
    return (
      <div ref={ref} className={cn(
        "rounded-xl overflow-hidden w-full min-w-0",
        "bg-foreground/[0.04]"
      )}>
        {/* Image placeholder with same aspect ratio */}
        <div className="relative aspect-[1.91/1] bg-foreground/[0.03] flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-muted-foreground/40 animate-spin" />
        </div>
        {/* Content placeholder matching final layout */}
        <div className="px-3 py-2.5">
          <div className="h-4 w-3/4 rounded bg-foreground/5 animate-pulse mb-1.5" />
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-foreground/5 animate-pulse shrink-0" />
            <span className="text-[10px] text-foreground/30">{domain}</span>
          </div>
        </div>
      </div>
    );
  }

  // Compact variant: minimal row
  if (compact) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "group flex items-center gap-2.5 rounded-xl px-3 py-2",
          "bg-surface-1 hover:bg-surface-hover",
          "transition-all duration-200"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="w-5 h-5 rounded-md overflow-hidden shrink-0 bg-surface-hover flex items-center justify-center">
          {!faviconError ? (
            <img
              src={cardFavicon}
              alt=""
              className="w-3.5 h-3.5 object-contain"
              loading="lazy"
              onError={() => setFaviconError(true)}
            />
          ) : (
            <Globe className="w-3 h-3 text-foreground/40" />
          )}
        </span>
        <span className="text-[12px] text-foreground/70 truncate flex-1 group-hover:text-foreground/90 transition-colors">
          {title}
        </span>
        <ExternalLink className="w-3 h-3 text-foreground/30 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
      </a>
    );
  }

  // Full variant: with optional image
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group block rounded-xl overflow-hidden w-full min-w-0",
        "bg-foreground/[0.04] hover:bg-foreground/[0.08]",
        "transition-all duration-200"
      )}
      onClick={(e) => e.stopPropagation()}
    >
      {hasImage && (
        <div className="relative aspect-[1.91/1] bg-foreground/[0.02]">
          <img
            src={thumbUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-overlay/60 via-transparent to-transparent" />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center",
                "group-hover:scale-105 transition-transform duration-200",
                "bg-foreground/80 backdrop-blur-sm"
              )}>
                <Play className="w-4 h-4 ml-0.5 text-background fill-background" />
              </div>
            </div>
          )}
        </div>
      )}
      <div className="px-3 py-2.5 min-w-0">
        <p className="text-[12px] font-medium text-foreground leading-snug line-clamp-2 mb-1 group-hover:text-foreground transition-colors break-words">
          {title}
        </p>
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-4 h-4 rounded overflow-hidden shrink-0 bg-surface-1 flex items-center justify-center">
            {!faviconError ? (
              <img
                src={cardFavicon}
                alt=""
                className="w-2.5 h-2.5 object-contain"
                loading="lazy"
                onError={() => setFaviconError(true)}
              />
            ) : (
              <Globe className="w-2 h-2 text-foreground/40" />
            )}
          </span>
          <span className="text-[10px] text-foreground/50 truncate">
            {siteName}
          </span>
          <ExternalLink className="w-2.5 h-2.5 text-foreground/30 ml-auto shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>
    </a>
  );
});

InBubbleLinkCard.displayName = 'InBubbleLinkCard';
