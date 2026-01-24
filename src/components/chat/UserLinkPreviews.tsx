import { useMemo, useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Link2, Loader2 } from 'lucide-react';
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

// Progressive image with blur-up
function ProgressiveImage({ 
  src, 
  className,
}: { 
  src: string;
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
    <div className={cn("relative overflow-hidden", className)}>
      <img
        src={lowResSrc}
        alt=""
        className={cn(
          "absolute inset-0 w-full h-full object-cover scale-110 blur-md",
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
    </div>
  );
}

// Elegant single link preview - attached card style
function AttachedLinkCard({ url }: { url: string }) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [faviconError, setFaviconError] = useState(false);
  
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

  // YouTube - premium video card
  if (youtubeId) {
    const thumbUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "block w-full max-w-[320px] rounded-2xl overflow-hidden group",
          "bg-gradient-to-b from-foreground/[0.04] to-foreground/[0.02]",
          "border border-foreground/[0.08]",
          "hover:border-foreground/[0.15] hover:shadow-lg hover:shadow-black/10",
          "transition-all duration-300 ease-out"
        )}
      >
        {/* Video thumbnail */}
        <div className="relative aspect-video bg-black/20">
          <ProgressiveImage src={thumbUrl} className="absolute inset-0" />
          
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
          
          {/* Play button */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={cn(
              "w-14 h-14 rounded-full flex items-center justify-center",
              "bg-white/95 shadow-xl shadow-black/30",
              "group-hover:scale-110 group-hover:shadow-2xl",
              "transition-all duration-300 ease-out"
            )}>
              <Play className="w-6 h-6 text-red-600 fill-red-600 ml-1" />
            </div>
          </div>
          
          {/* YouTube badge */}
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 px-2 py-1 rounded-md bg-black/60 backdrop-blur-sm">
            <Play className="w-3 h-3 text-red-500 fill-red-500" />
            <span className="text-[10px] font-semibold text-white/90 tracking-wide">YouTube</span>
          </div>
        </div>
      </a>
    );
  }

  // Loading skeleton - elegant shimmer
  if (loading) {
    return (
      <div className={cn(
        "w-full max-w-[320px] rounded-2xl overflow-hidden",
        "bg-gradient-to-b from-foreground/[0.04] to-foreground/[0.02]",
        "border border-foreground/[0.08]"
      )}>
        <div className="p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-foreground/[0.06] animate-pulse flex items-center justify-center shrink-0">
            <Loader2 className="w-4 h-4 text-foreground/20 animate-spin" />
          </div>
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-3/4 rounded-md bg-foreground/[0.06] animate-pulse" />
            <div className="h-2.5 w-1/2 rounded-md bg-foreground/[0.04] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  const hasImage = metadata?.image && !imgError;
  const title = metadata?.title || metadata?.siteName || domain;
  const isVideo = metadata?.type === 'video';

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block w-full max-w-[320px] rounded-2xl overflow-hidden group",
        "bg-gradient-to-b from-foreground/[0.04] to-foreground/[0.02]",
        "border border-foreground/[0.08]",
        "hover:border-foreground/[0.15] hover:shadow-lg hover:shadow-black/10",
        "transition-all duration-300 ease-out"
      )}
    >
      {/* Image section */}
      {hasImage && (
        <div className={cn(
          "relative overflow-hidden bg-muted/10",
          isVideo ? "aspect-video" : "aspect-[2/1]"
        )}>
          <ProgressiveImage src={metadata!.image!} className="absolute inset-0" />
          <div className="absolute inset-0 bg-gradient-to-t from-background/50 to-transparent" />
          
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className={cn(
                "w-12 h-12 rounded-full flex items-center justify-center",
                "bg-white/90 shadow-lg",
                "group-hover:scale-110 transition-transform duration-300"
              )}>
                <Play className="w-5 h-5 text-foreground fill-foreground ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Content section */}
      <div className="p-3.5 flex items-start gap-3">
        {/* Favicon */}
        <div className={cn(
          "w-10 h-10 rounded-xl shrink-0 overflow-hidden",
          "bg-foreground/[0.06] border border-foreground/[0.06]",
          "flex items-center justify-center"
        )}>
          {!faviconError ? (
            <img
              src={metadata?.favicon || getFaviconUrl(domain)}
              alt=""
              className="w-5 h-5 object-contain"
              onError={() => setFaviconError(true)}
            />
          ) : (
            <Globe className="w-4 h-4 text-foreground/40" />
          )}
        </div>
        
        {/* Text content */}
        <div className="flex-1 min-w-0 py-0.5">
          <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2 group-hover:text-foreground transition-colors">
            {title}
          </p>
          <div className="flex items-center gap-1.5 mt-1.5">
            <span className="text-[11px] text-foreground/45 truncate">{domain}</span>
            <ExternalLink className="w-3 h-3 text-foreground/30 shrink-0" />
          </div>
        </div>
      </div>
    </a>
  );
}

// Compact multi-link item - horizontal row style
function CompactLinkRow({ url, index }: { url: string; index: number }) {
  const [faviconError, setFaviconError] = useState(false);
  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex items-center gap-3 px-3.5 py-2.5 group",
        "hover:bg-foreground/[0.04] transition-colors duration-150",
        index > 0 && "border-t border-foreground/[0.04]"
      )}
    >
      {/* Favicon */}
      <div className={cn(
        "w-8 h-8 rounded-lg shrink-0 overflow-hidden",
        "bg-foreground/[0.05] border border-foreground/[0.06]",
        "flex items-center justify-center"
      )}>
        {!faviconError ? (
          <img
            src={getFaviconUrl(domain)}
            alt=""
            className="w-4 h-4 object-contain"
            onError={() => setFaviconError(true)}
          />
        ) : youtubeId ? (
          <Play className="w-3 h-3 text-red-500 fill-red-500" />
        ) : (
          <Globe className="w-3 h-3 text-foreground/40" />
        )}
      </div>
      
      {/* Domain */}
      <span className="flex-1 text-[12px] font-medium text-foreground/70 group-hover:text-foreground/90 truncate transition-colors">
        {domain}
      </span>
      
      {/* Arrow indicator */}
      <ExternalLink className="w-3.5 h-3.5 text-foreground/25 group-hover:text-foreground/50 shrink-0 transition-colors" />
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
  
  if (urls.length === 0) return null;
  
  // Single link: elegant attached card
  if (urls.length === 1) {
    return (
      <div className={cn(
        "mt-3 animate-fade-in",
        className
      )}>
        <AttachedLinkCard url={urls[0]} />
      </div>
    );
  }
  
  // Multiple links: grouped list card
  return (
    <div className={cn(
      "mt-3 w-full max-w-[320px] rounded-2xl overflow-hidden animate-fade-in",
      "bg-gradient-to-b from-foreground/[0.04] to-foreground/[0.02]",
      "border border-foreground/[0.08]",
      className
    )}>
      {/* Header */}
      <div className="px-3.5 py-2.5 flex items-center gap-2 border-b border-foreground/[0.06]">
        <Link2 className="w-3.5 h-3.5 text-foreground/40" />
        <span className="text-[11px] font-medium text-foreground/50 tracking-wide">
          {urls.length} Links
        </span>
      </div>
      
      {/* Links list */}
      <div>
        {urls.slice(0, 5).map((url, idx) => (
          <CompactLinkRow key={url} url={url} index={idx} />
        ))}
        
        {urls.length > 5 && (
          <div className="px-3.5 py-2 border-t border-foreground/[0.04]">
            <span className="text-[10px] text-foreground/40">
              +{urls.length - 5} more
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
