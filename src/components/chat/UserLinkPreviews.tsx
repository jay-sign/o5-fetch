import { useMemo, useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Loader2 } from 'lucide-react';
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
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
}

// Extract YouTube video ID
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
  
  return [...new Set(cleaned)];
}

// Progressive image with blur-up effect
function ProgressiveImage({ 
  src, 
  className 
}: { 
  src: string;
  className?: string;
}) {
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'error'>('loading');
  
  // Generate low-res URL for blur-up
  const getLowResUrl = (url: string) => {
    if (url.includes('img.youtube.com')) {
      return url.replace('maxresdefault', 'default').replace('hqdefault', 'default').replace('mqdefault', 'default');
    }
    return url;
  };

  const lowResSrc = getLowResUrl(src);

  return (
    <div className={cn("relative overflow-hidden bg-muted/10", className)}>
      {/* Low-res blurred background */}
      <img
        src={lowResSrc}
        alt=""
        className={cn(
          "absolute inset-0 w-full h-full object-cover scale-110 blur-md",
          "transition-opacity duration-700 ease-out",
          loadState === 'loaded' ? "opacity-0" : "opacity-60"
        )}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
      />
      {/* High-res image */}
      <img
        src={src}
        alt=""
        className={cn(
          "absolute inset-0 w-full h-full object-cover",
          "transition-opacity duration-700 ease-out",
          loadState === 'loaded' ? "opacity-100" : "opacity-0"
        )}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoadState('loaded')}
        onError={() => setLoadState('error')}
      />
      {/* Fallback on error */}
      {loadState === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted/20">
          <Globe className="w-6 h-6 text-muted-foreground/30" />
        </div>
      )}
    </div>
  );
}

// Favicon component with fallback
function Favicon({ domain }: { domain: string }) {
  const [error, setError] = useState(false);
  
  if (error) {
    return (
      <div className="w-4 h-4 rounded-sm bg-foreground/10 flex items-center justify-center">
        <Globe className="w-2.5 h-2.5 text-foreground/40" />
      </div>
    );
  }
  
  return (
    <img
      src={getFaviconUrl(domain)}
      alt=""
      className="w-4 h-4 rounded-sm object-contain"
      onError={() => setError(true)}
    />
  );
}

// Universal link card - works beautifully for any site
function LinkCard({ url }: { url: string }) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  
  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  
  const fetchMetadata = useCallback(async () => {
    // For YouTube, we can build metadata client-side
    if (youtubeId) {
      const ytMetadata: LinkMetadata = {
        url,
        title: 'YouTube Video',
        description: null,
        image: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
        siteName: 'YouTube',
        favicon: getFaviconUrl('youtube.com'),
        domain: 'youtube.com',
        type: 'video',
      };
      metadataCache.set(url, ytMetadata);
      setMetadata(ytMetadata);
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

  // Loading skeleton
  if (loading) {
    return (
      <div className={cn(
        "block w-full max-w-[320px] rounded-xl overflow-hidden",
        "bg-background/50 backdrop-blur-sm",
        "border border-border/30"
      )}>
        <div className="aspect-[1.91/1] bg-muted/10 flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-muted-foreground/30 animate-spin" />
        </div>
        <div className="p-3 space-y-2">
          <div className="h-3.5 w-3/4 rounded bg-muted/20 animate-pulse" />
          <div className="h-2.5 w-1/2 rounded bg-muted/10 animate-pulse" />
        </div>
      </div>
    );
  }

  const title = metadata?.title || metadata?.siteName || domain;
  const description = metadata?.description;
  const hasImage = metadata?.image;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block w-full max-w-[320px] rounded-xl overflow-hidden group",
        "bg-background/50 backdrop-blur-sm",
        "border border-border/30 hover:border-border/50",
        "hover:shadow-lg hover:shadow-black/5",
        "transition-all duration-300 ease-out"
      )}
    >
      {/* Image section */}
      {hasImage && (
        <ProgressiveImage 
          src={metadata!.image!} 
          className="aspect-[1.91/1]"
        />
      )}
      
      {/* Content section */}
      <div className="p-3">
        {/* Site info row */}
        <div className="flex items-center gap-2 mb-2">
          <Favicon domain={domain} />
          <span className="text-[11px] text-muted-foreground font-medium truncate">
            {domain}
          </span>
        </div>
        
        {/* Title */}
        <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2 group-hover:text-foreground transition-colors">
          {title}
        </p>
        
        {/* Description */}
        {description && (
          <p className="mt-1.5 text-[11px] text-muted-foreground/80 leading-relaxed line-clamp-2">
            {description}
          </p>
        )}
      </div>
    </a>
  );
}

// Compact chip for multiple links
function LinkChip({ url }: { url: string }) {
  const domain = getDomain(url);
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-2 px-3 py-2 rounded-lg group",
        "bg-background/50 backdrop-blur-sm",
        "border border-border/30 hover:border-border/50",
        "hover:shadow-md hover:shadow-black/5",
        "transition-all duration-200"
      )}
    >
      <Favicon domain={domain} />
      <span className="text-[12px] font-medium text-foreground/80 group-hover:text-foreground truncate max-w-[160px] transition-colors">
        {domain}
      </span>
      <ExternalLink className="w-3 h-3 text-muted-foreground/40 group-hover:text-muted-foreground/60 shrink-0 transition-colors" />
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
  
  // Single link: show full preview card
  if (urls.length === 1) {
    return (
      <div className={cn("mt-3", className)}>
        <LinkCard url={urls[0]} />
      </div>
    );
  }
  
  // Multiple links: show as chips
  const visibleUrls = expanded ? urls.slice(0, 12) : urls.slice(0, 4);
  const hasMore = urls.length > 4;
  const hiddenCount = Math.min(urls.length, 12) - visibleUrls.length;
  
  return (
    <div className={cn("mt-3 flex flex-wrap gap-2", className)}>
      {visibleUrls.map((url, idx) => (
        <LinkChip key={`${url}-${idx}`} url={url} />
      ))}
      
      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg",
            "bg-foreground/[0.03] hover:bg-foreground/[0.06]",
            "border border-border/20 hover:border-border/40",
            "text-[11px] font-medium text-muted-foreground hover:text-foreground/70",
            "transition-all duration-200"
          )}
        >
          {expanded ? 'Show less' : `+${hiddenCount} more`}
        </button>
      )}
    </div>
  );
}
