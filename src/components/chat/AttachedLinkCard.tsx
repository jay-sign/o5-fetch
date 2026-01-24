import { useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Loader2, FileText, ShoppingBag, Video, Link2 } from 'lucide-react';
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

// Type icon mapping
function getTypeIcon(type: LinkMetadata['type']) {
  switch (type) {
    case 'article': return FileText;
    case 'video': return Video;
    case 'product': return ShoppingBag;
    default: return Link2;
  }
}

// Type label with subtle styling
function TypeBadge({ type }: { type: LinkMetadata['type'] }) {
  const Icon = getTypeIcon(type);
  const labels: Record<string, string> = {
    article: 'Article',
    video: 'Video',
    product: 'Product',
    website: 'Website',
  };
  
  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium uppercase tracking-wide",
      type === 'article' && "bg-blue-500/10 text-blue-400",
      type === 'video' && "bg-red-500/10 text-red-400",
      type === 'product' && "bg-emerald-500/10 text-emerald-400",
      type === 'website' && "bg-muted text-muted-foreground"
    )}>
      <Icon className="w-2.5 h-2.5" />
      {labels[type]}
    </span>
  );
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
    // For YouTube, we still fetch to get title/description
    if (metadataCache.has(url)) {
      setMetadata(metadataCache.get(url)!);
      setIsLoading(false);
      return;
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
          // Force video type for YouTube
          type: youtubeId ? 'video' : (data.data.type || 'website'),
        };
        metadataCache.set(url, result);
        setMetadata(result);
      }
    } catch (err) {
      console.warn('Preview fetch failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [url, domain, youtubeId]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // Unified card layout for all link types (including YouTube)
  const renderCard = () => {
    const isYouTube = !!youtubeId;
    const thumbUrl = isYouTube ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : metadata?.image;
    const hasImage = !!thumbUrl;
    const isVideo = isYouTube || metadata?.type === 'video';
    const title = metadata?.title || (isYouTube ? 'YouTube Video' : null);
    const description = metadata?.description;
    const siteName = metadata?.siteName || (isYouTube ? 'YouTube' : domain);
    const cardFavicon = isYouTube ? getFaviconUrl('youtube.com') : faviconSrc;
    const contentType = metadata?.type || (isYouTube ? 'video' : 'website');

    // Single variant: Full card with image and rich info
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
                    isYouTube ? "bg-red-600/90" : "bg-background/60 backdrop-blur-sm"
                  )}>
                    <Play className={cn(
                      "w-5 h-5 ml-0.5",
                      isYouTube ? "text-white fill-white" : "text-foreground/90 fill-foreground/90"
                    )} />
                  </div>
                </div>
              )}
              {/* Type badge overlay */}
              <div className="absolute top-2 left-2">
                <TypeBadge type={contentType} />
              </div>
            </div>
          )}
          <div className="px-3.5 py-3">
            {/* Site info row */}
            <div className="flex items-center gap-2 mb-2">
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
              <span className="text-[11px] text-muted-foreground font-medium truncate">
                {siteName}
              </span>
              {!hasImage && <TypeBadge type={contentType} />}
            </div>
            
            {/* Title */}
            {title && (
              <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2 mb-1.5">
                {title}
              </p>
            )}
            
            {/* Description */}
            {description && (
              <p className="text-[11.5px] text-muted-foreground line-clamp-2 leading-relaxed mb-2">
                {description}
              </p>
            )}
            
            {/* Domain/URL row */}
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground/70">
              <span className="truncate">{domain}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
        </a>
      );
    }

    // Compact variant: Row card for multi-link with more info
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "group flex items-center gap-2.5 rounded-lg px-3 py-2.5",
          "border border-border/40 hover:border-border/60",
          "bg-muted/10 hover:bg-muted/20",
          "transition-all duration-200"
        )}
      >
        {/* Thumbnail or favicon */}
        <span className={cn(
          "rounded-md overflow-hidden shrink-0 bg-muted/30 flex items-center justify-center relative",
          hasImage ? "w-12 h-12" : "w-10 h-10"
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
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <Play className={cn(
                    "w-3.5 h-3.5",
                    isYouTube ? "text-red-500 fill-red-500" : "text-white fill-white"
                  )} />
                </div>
              )}
            </>
          ) : !faviconError ? (
            <img
              src={cardFavicon}
              alt=""
              className="w-5 h-5 object-contain"
              loading="lazy"
              onError={() => setFaviconError(true)}
            />
          ) : (
            <Globe className="w-4 h-4 text-muted-foreground" />
          )}
        </span>
        
        <div className="flex-1 min-w-0">
          {/* Title */}
          <p className="text-[12px] font-medium text-foreground/85 truncate leading-tight mb-0.5">
            {title || domain}
          </p>
          {/* Description - show truncated if available */}
          {description ? (
            <p className="text-[10px] text-muted-foreground/80 truncate leading-tight mb-0.5">
              {description}
            </p>
          ) : null}
          {/* Site name + type */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground truncate">{siteName}</span>
            <span className="text-muted-foreground/30">·</span>
            <TypeBadge type={contentType} />
          </div>
        </div>
        
        <ExternalLink className="w-3 h-3 text-muted-foreground/40 shrink-0" />
      </a>
    );
  };

  // Loading state
  if (isLoading) {
    return (
      <div className={cn(
        "rounded-xl border border-border/40 bg-muted/10",
        "flex items-center gap-3 px-4 py-3",
        variant === 'single' 
          ? (matchBubbleWidth ? "w-full" : "w-full max-w-[320px]")
          : "w-full"
      )}>
        <Loader2 className="w-4 h-4 text-muted-foreground animate-spin shrink-0" />
        <span className="text-[12px] text-muted-foreground truncate">{domain}</span>
      </div>
    );
  }

  // Fallback if no metadata (still show what we can)
  if (!metadata && !youtubeId) {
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
        <div className="flex-1 min-w-0">
          <span className="text-[13px] text-foreground/80 truncate block">{domain}</span>
          <span className="text-[10px] text-muted-foreground">Website</span>
        </div>
        <ExternalLink className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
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
