import { useState, useEffect, useCallback } from 'react';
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

// Progressive image with blur-up loading
function ProgressiveImage({ 
  src, 
  alt = "",
  className
}: { 
  src: string;
  alt?: string;
  className?: string;
}) {
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'error'>('loading');
  
  const getLowResUrl = (url: string) => {
    if (url.includes('img.youtube.com')) {
      return url.replace('maxresdefault', 'default').replace('hqdefault', 'default').replace('mqdefault', 'default');
    }
    return url;
  };

  const lowResSrc = getLowResUrl(src);

  return (
    <div className={cn("relative overflow-hidden bg-muted/20", className)}>
      {/* Low-res placeholder */}
      <img
        src={lowResSrc}
        alt=""
        className={cn(
          "absolute inset-0 w-full h-full object-cover scale-105 blur-sm",
          "transition-opacity duration-500",
          loadState === 'loaded' ? "opacity-0" : "opacity-100"
        )}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
      />
      
      {/* High-res image */}
      <img
        src={src}
        alt={alt}
        className={cn(
          "absolute inset-0 w-full h-full object-cover",
          "transition-opacity duration-500",
          loadState === 'loaded' ? "opacity-100" : "opacity-0"
        )}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoadState('loaded')}
        onError={() => setLoadState('error')}
      />
      
      {loadState === 'error' && (
        <img
          src={lowResSrc}
          alt={alt}
          className="absolute inset-0 w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}

interface AttachedLinkCardProps {
  url: string;
  variant?: 'single' | 'compact';
}

/**
 * Rich attached link card for user messages.
 * Single variant: Full preview card with image.
 * Compact variant: Smaller card for multi-link display.
 */
export function AttachedLinkCard({ url, variant = 'single' }: AttachedLinkCardProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [faviconError, setFaviconError] = useState(false);

  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  const faviconSrc = metadata?.favicon || getFaviconUrl(domain);

  const fetchMetadata = useCallback(async () => {
    if (youtubeId) {
      setIsLoading(false);
      return;
    }
    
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

  // YouTube special card
  if (youtubeId) {
    const thumbUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    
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
          variant === 'single' ? "max-w-[320px]" : "max-w-[240px]"
        )}
      >
        <div className={cn(
          "relative",
          variant === 'single' ? "aspect-video" : "aspect-[16/10]"
        )}>
          <ProgressiveImage src={thumbUrl} alt="" className="w-full h-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={cn(
              "rounded-full bg-red-600/90 flex items-center justify-center",
              "group-hover:scale-105 transition-transform duration-200",
              variant === 'single' ? "w-12 h-12" : "w-10 h-10"
            )}>
              <Play className={cn(
                "text-white fill-white ml-0.5",
                variant === 'single' ? "w-5 h-5" : "w-4 h-4"
              )} />
            </div>
          </div>
        </div>
        <div className="px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded overflow-hidden shrink-0 bg-muted/30 flex items-center justify-center">
              <img
                src={getFaviconUrl('youtube.com')}
                alt=""
                className="w-3 h-3 object-contain"
                loading="lazy"
              />
            </span>
            <span className="text-[11px] text-muted-foreground truncate">
              YouTube
            </span>
            <ExternalLink className="w-3 h-3 text-muted-foreground/50 ml-auto shrink-0" />
          </div>
        </div>
      </a>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div className={cn(
        "rounded-xl border border-border/40 bg-muted/10",
        "flex items-center gap-3 px-4 py-3",
        variant === 'single' ? "max-w-[320px]" : "max-w-[200px]"
      )}>
        <Loader2 className="w-4 h-4 text-muted-foreground animate-spin shrink-0" />
        <span className="text-[12px] text-muted-foreground truncate">{domain}</span>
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
          variant === 'single' ? "max-w-[320px]" : "max-w-[200px]"
        )}
      >
        <span className="w-8 h-8 rounded-lg bg-muted/30 flex items-center justify-center shrink-0">
          <Globe className="w-4 h-4 text-muted-foreground" />
        </span>
        <span className="text-[13px] text-foreground/80 truncate">{domain}</span>
        <ExternalLink className="w-3.5 h-3.5 text-muted-foreground/50 ml-auto shrink-0" />
      </a>
    );
  }

  const hasImage = metadata.image;
  const isVideo = metadata.type === 'video';

  // Single link: Full card with image
  if (variant === 'single') {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "block group rounded-xl overflow-hidden",
          "border border-border/50 hover:border-border/70",
          "bg-background/40 hover:bg-background/60",
          "transition-all duration-200",
          "max-w-[340px]"
        )}
      >
        {hasImage && (
          <div className="relative aspect-[1.91/1]">
            <ProgressiveImage src={metadata.image!} alt="" className="w-full h-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent" />
            {isVideo && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-11 h-11 rounded-full bg-background/60 backdrop-blur-sm flex items-center justify-center">
                  <Play className="w-4.5 h-4.5 text-foreground/90 fill-foreground/90 ml-0.5" />
                </div>
              </div>
            )}
          </div>
        )}
        <div className="px-3.5 py-3">
          {metadata.title && (
            <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2 mb-1">
              {metadata.title}
            </p>
          )}
          {metadata.description && (
            <p className="text-[11.5px] text-muted-foreground line-clamp-2 leading-relaxed mb-2">
              {metadata.description}
            </p>
          )}
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded overflow-hidden shrink-0 bg-muted/30 flex items-center justify-center">
              {!faviconError ? (
                <img
                  src={faviconSrc}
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
              {metadata.siteName || domain}
            </span>
            <ExternalLink className="w-3 h-3 text-muted-foreground/50 ml-auto shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </div>
      </a>
    );
  }

  // Compact: Smaller row card for multi-link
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
      {/* Favicon or small image */}
      <span className="w-6 h-6 rounded-md overflow-hidden shrink-0 bg-muted/30 flex items-center justify-center">
        {hasImage ? (
          <img
            src={metadata.image!}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : !faviconError ? (
          <img
            src={faviconSrc}
            alt=""
            className="w-4 h-4 object-contain"
            loading="lazy"
            onError={() => setFaviconError(true)}
          />
        ) : (
          <Globe className="w-3 h-3 text-muted-foreground" />
        )}
      </span>
      
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-medium text-foreground/85 truncate leading-tight">
          {metadata.title || domain}
        </p>
        <p className="text-[10px] text-muted-foreground truncate">
          {domain}
        </p>
      </div>
      
      <ExternalLink className="w-3 h-3 text-muted-foreground/40 shrink-0" />
    </a>
  );
}

interface UserLinkPreviewsProps {
  urls: string[];
  className?: string;
}

/**
 * Smart link previews for user messages.
 * Single link: Shows full attached card.
 * Multiple links: Shows compact row list.
 */
export function UserLinkPreviews({ urls, className }: UserLinkPreviewsProps) {
  if (!urls.length) return null;

  // Single link: Full preview attached to message
  if (urls.length === 1) {
    return (
      <div className={cn("mt-2.5", className)}>
        <AttachedLinkCard url={urls[0]} variant="single" />
      </div>
    );
  }

  // Multiple links: Compact row cards
  return (
    <div className={cn("mt-2.5 flex flex-col gap-1.5 max-w-[280px]", className)}>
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
