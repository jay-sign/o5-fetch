import { useMemo, useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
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

// Simple in-memory cache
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

// Extract URLs from text
export function extractUrlsFromText(text: string): string[] {
  if (!text) return [];
  
  const urlPattern = /https?:\/\/[\w\-._~:/?#\[\]@!$&'()*+,;=%]+|\bwww\.[\w\-._~:/?#\[\]@!$&'()*+,;=%]+/gi;
  const matches = text.match(urlPattern) || [];
  
  const cleaned: string[] = [];
  for (let url of matches) {
    url = url.trim();
    while (/[.,;:!?)]+$/.test(url)) url = url.replace(/[.,;:!?)]+$/, '');
    if (url.startsWith('www.')) url = `https://${url}`;
    
    try {
      const parsed = new URL(url);
      if (['http:', 'https:'].includes(parsed.protocol)) {
        cleaned.push(parsed.toString());
      }
    } catch { /* ignore */ }
  }
  
  // Deduplicate
  return [...new Set(cleaned)];
}

// Progressive image with blur-up
function ProgressiveImage({ 
  src, 
  className,
  aspectRatio = "video"
}: { 
  src: string;
  className?: string;
  aspectRatio?: "video" | "og";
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
    <div className={cn(
      "relative overflow-hidden bg-muted/20",
      aspectRatio === "video" ? "aspect-video" : "aspect-[1.91/1]",
      className
    )}>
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
      <img
        src={src}
        alt=""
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
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}

// Single attached preview card - elegant & minimal
function AttachedPreviewCard({ url }: { url: string }) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  
  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  
  const fetchMetadata = useCallback(async () => {
    if (youtubeId) {
      setLoading(false);
      return;
    }
    
    if (metadataCache.has(url)) {
      setMetadata(metadataCache.get(url)!);
      setLoading(false);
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
      setLoading(false);
    }
  }, [url, domain, youtubeId]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // YouTube - clean embedded style
  if (youtubeId) {
    const thumbUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "block w-full max-w-[320px] rounded-xl overflow-hidden group",
          "bg-background/50 backdrop-blur-sm",
          "border border-border/30",
          "hover:border-border/50 hover:shadow-lg hover:shadow-black/5",
          "transition-all duration-300 ease-out"
        )}
      >
        <div className="relative">
          <ProgressiveImage src={thumbUrl} aspectRatio="video" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center",
              "bg-white/90 backdrop-blur-sm shadow-xl",
              "group-hover:scale-110 group-hover:bg-white",
              "transition-all duration-300"
            )}>
              <Play className="w-5 h-5 text-black fill-black ml-0.5" />
            </div>
          </div>
        </div>
        <div className="px-3.5 py-2.5 flex items-center gap-2.5">
          <div className="w-5 h-5 rounded-full bg-red-500/10 flex items-center justify-center">
            <Play className="w-2.5 h-2.5 text-red-500 fill-red-500" />
          </div>
          <span className="text-xs text-muted-foreground font-medium tracking-wide">YouTube</span>
        </div>
      </a>
    );
  }

  // Loading - minimal skeleton
  if (loading) {
    return (
      <div className={cn(
        "w-full max-w-[280px] rounded-xl",
        "bg-background/50 backdrop-blur-sm",
        "border border-border/30",
        "px-4 py-3"
      )}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-muted/30 animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-3/4 rounded-md bg-muted/30 animate-pulse" />
            <div className="h-2.5 w-1/2 rounded-md bg-muted/20 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  const hasImage = metadata?.image;
  const title = metadata?.title || metadata?.siteName || domain;

  // Rich preview with image
  if (hasImage) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "block w-full max-w-[320px] rounded-xl overflow-hidden group",
          "bg-background/50 backdrop-blur-sm",
          "border border-border/30",
          "hover:border-border/50 hover:shadow-lg hover:shadow-black/5",
          "transition-all duration-300 ease-out"
        )}
      >
        <div className="relative">
          <ProgressiveImage 
            src={metadata!.image!} 
            aspectRatio={metadata?.type === 'video' ? 'video' : 'og'}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
          {metadata?.type === 'video' && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-white/90 backdrop-blur-sm shadow-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                <Play className="w-5 h-5 text-black fill-black ml-0.5" />
              </div>
            </div>
          )}
        </div>
        
        <div className="px-4 py-3 space-y-1.5">
          <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2 group-hover:text-foreground transition-colors">
            {title}
          </p>
          {metadata?.description && (
            <p className="text-[11px] text-muted-foreground/80 line-clamp-2 leading-relaxed">
              {metadata.description}
            </p>
          )}
          <div className="flex items-center gap-2 pt-0.5">
            <img
              src={metadata?.favicon || getFaviconUrl(domain)}
              alt=""
              className="w-3.5 h-3.5 rounded object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
            <span className="text-[10px] text-muted-foreground/60 font-medium truncate">
              {domain}
            </span>
          </div>
        </div>
      </a>
    );
  }

  // Compact preview without image
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex items-center gap-3 w-full max-w-[300px] rounded-xl",
        "bg-background/50 backdrop-blur-sm",
        "border border-border/30",
        "hover:border-border/50 hover:shadow-lg hover:shadow-black/5",
        "transition-all duration-300 ease-out",
        "px-4 py-3 group"
      )}
    >
      <div className="w-10 h-10 rounded-lg bg-muted/20 border border-border/20 flex items-center justify-center shrink-0 overflow-hidden">
        <img
          src={metadata?.favicon || getFaviconUrl(domain)}
          alt=""
          className="w-5 h-5 object-contain"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
            target.parentElement!.innerHTML = `<svg class="w-4 h-4 text-muted-foreground/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
          }}
        />
      </div>
      
      <div className="flex-1 min-w-0 space-y-0.5">
        <p className="text-[13px] font-medium text-foreground/85 leading-snug line-clamp-1 group-hover:text-foreground transition-colors">
          {title}
        </p>
        <p className="text-[10px] text-muted-foreground/60 truncate">
          {domain}
        </p>
      </div>
      
      <ExternalLink className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-muted-foreground/50 shrink-0 transition-colors" />
    </a>
  );
}

// Compact link chip for multiple URLs - pill style
function LinkPill({ url }: { url: string }) {
  const [faviconError, setFaviconError] = useState(false);
  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  const isYouTube = !!youtubeId;
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-2 px-3 py-1.5 rounded-full group",
        "bg-background/60 backdrop-blur-sm",
        "border border-border/30",
        "hover:border-border/50 hover:bg-background/80",
        "transition-all duration-200"
      )}
    >
      <div className={cn(
        "w-4 h-4 rounded-full flex items-center justify-center shrink-0",
        isYouTube ? "bg-red-500/10" : "bg-muted/30"
      )}>
        {!faviconError && !isYouTube ? (
          <img
            src={getFaviconUrl(domain)}
            alt=""
            className="w-3 h-3 object-contain"
            onError={() => setFaviconError(true)}
          />
        ) : isYouTube ? (
          <Play className="w-2 h-2 text-red-500 fill-red-500" />
        ) : (
          <Globe className="w-2.5 h-2.5 text-muted-foreground/60" />
        )}
      </div>
      <span className="text-[11px] font-medium text-foreground/70 group-hover:text-foreground/90 truncate max-w-[140px] transition-colors">
        {domain}
      </span>
    </a>
  );
}

// Main component for user message link previews
interface UserLinkPreviewsProps {
  content: string;
  className?: string;
}

export function UserLinkPreviews({ content, className }: UserLinkPreviewsProps) {
  const urls = useMemo(() => extractUrlsFromText(content), [content]);
  const [expanded, setExpanded] = useState(false);
  
  if (urls.length === 0) return null;
  
  // Single link: show attached preview card
  if (urls.length === 1) {
    return (
      <div className={cn("mt-3", className)}>
        <AttachedPreviewCard url={urls[0]} />
      </div>
    );
  }
  
  // Multiple links: show pill-style list
  const visibleUrls = expanded ? urls : urls.slice(0, 4);
  const hiddenCount = urls.length - visibleUrls.length;
  
  return (
    <div className={cn("mt-3 space-y-2", className)}>
      <div className="flex flex-wrap gap-2">
        {visibleUrls.map((url, idx) => (
          <LinkPill key={`${url}-${idx}`} url={url} />
        ))}
        
        {hiddenCount > 0 && !expanded && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full",
              "bg-background/40 backdrop-blur-sm",
              "border border-border/20 border-dashed",
              "text-[11px] font-medium text-muted-foreground",
              "hover:border-border/40 hover:text-foreground/70",
              "transition-all duration-200"
            )}
          >
            <span>+{hiddenCount}</span>
          </button>
        )}
      </div>
      
      {expanded && urls.length > 4 && (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className={cn(
            "flex items-center gap-1 text-[10px] font-medium",
            "text-muted-foreground/60 hover:text-muted-foreground",
            "transition-colors"
          )}
        >
          <ChevronUp className="w-3 h-3" />
          <span>Show less</span>
        </button>
      )}
    </div>
  );
}
