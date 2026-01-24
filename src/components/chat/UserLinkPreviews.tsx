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

// Single full preview card
function FullPreviewCard({ url }: { url: string }) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState(false);
  
  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  
  const fetchMetadata = useCallback(async () => {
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
  }, [url, domain]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // YouTube special treatment - consistent with other previews
  if (youtubeId) {
    const thumbUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    const ytTitle = metadata?.title || 'YouTube Video';
    const ytDescription = metadata?.description;
    
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "block max-w-[340px] rounded-xl overflow-hidden group",
          "bg-foreground/[0.03] border border-foreground/[0.06]",
          "hover:bg-foreground/[0.05] hover:border-foreground/[0.1]",
          "transition-all duration-200"
        )}
      >
        <div className="relative overflow-hidden">
          <ProgressiveImage src={thumbUrl} aspectRatio="video" />
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center",
              "bg-[#FF0000] shadow-lg",
              "group-hover:scale-105",
              "transition-all duration-200"
            )}>
              <Play className="w-5 h-5 text-white fill-white ml-0.5" />
            </div>
          </div>
        </div>
        
        {/* Content section - consistent with other links */}
        <div className="px-3.5 py-3 flex items-start gap-3">
          {/* YouTube Logo */}
          <div className="w-8 h-8 rounded-lg bg-[#FF0000] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-white fill-white">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
            </svg>
          </div>
          
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2">
              {ytTitle}
            </p>
            {ytDescription && (
              <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                {ytDescription}
              </p>
            )}
            <p className="mt-1.5 text-[10px] text-muted-foreground/70">
              youtube.com
            </p>
          </div>
          
          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0 mt-0.5" />
        </div>
      </a>
    );
  }

  // Loading skeleton
  if (loading) {
    return (
      <div className={cn(
        "flex items-center gap-3 max-w-[300px] rounded-xl",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "px-3 py-2.5"
      )}>
        <div className="w-8 h-8 rounded-lg bg-foreground/[0.06] flex items-center justify-center shrink-0">
          <Loader2 className="w-4 h-4 text-foreground/30 animate-spin" />
        </div>
        <div className="flex-1 space-y-1.5">
          <div className="h-3 w-32 rounded bg-foreground/[0.06] animate-pulse" />
          <div className="h-2 w-20 rounded bg-foreground/[0.04] animate-pulse" />
        </div>
      </div>
    );
  }

  const hasImage = metadata?.image && !imgError;
  const title = metadata?.title || metadata?.siteName || domain;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block max-w-[340px] rounded-xl overflow-hidden group",
        "bg-foreground/[0.03] border border-foreground/[0.06]",
        "hover:bg-foreground/[0.05] hover:border-foreground/[0.1]",
        "transition-all duration-200"
      )}
    >
      {hasImage && (
        <div className="relative overflow-hidden">
          <ProgressiveImage 
            src={metadata!.image!} 
            aspectRatio={metadata?.type === 'video' ? 'video' : 'og'}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent" />
          {metadata?.type === 'video' && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-11 h-11 rounded-full bg-background/70 backdrop-blur-sm flex items-center justify-center group-hover:scale-105 transition-transform">
                <Play className="w-4.5 h-4.5 text-foreground/90 fill-foreground/90 ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}
      
      <div className="px-3.5 py-3 flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-muted/30 border border-border/40 flex items-center justify-center shrink-0 overflow-hidden">
          <img
            src={metadata?.favicon || getFaviconUrl(domain)}
            alt=""
            className="w-4 h-4 object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>
        
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2">
            {title}
          </p>
          {metadata?.description && (
            <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
              {metadata.description}
            </p>
          )}
          <p className="mt-1.5 text-[10px] text-muted-foreground/70 truncate">
            {domain}
          </p>
        </div>
        
        <ExternalLink className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0 mt-0.5" />
      </div>
    </a>
  );
}

// Compact link chip for multiple URLs
function CompactLinkChip({ url }: { url: string }) {
  const [faviconError, setFaviconError] = useState(false);
  const domain = getDomain(url);
  const youtubeId = extractYouTubeId(url);
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex items-center gap-2 px-2.5 py-1.5 rounded-lg group",
        "bg-foreground/[0.04] border border-foreground/[0.06]",
        "hover:bg-foreground/[0.07] hover:border-foreground/[0.1]",
        "transition-all duration-200"
      )}
    >
      <div className="w-5 h-5 rounded bg-muted/40 flex items-center justify-center shrink-0 overflow-hidden">
        {!faviconError ? (
          <img
            src={getFaviconUrl(domain)}
            alt=""
            className="w-3 h-3 object-contain"
            onError={() => setFaviconError(true)}
          />
        ) : youtubeId ? (
          <Play className="w-2.5 h-2.5 text-muted-foreground fill-muted-foreground" />
        ) : (
          <Globe className="w-2.5 h-2.5 text-muted-foreground" />
        )}
      </div>
      <span className="text-[11px] font-medium text-foreground/70 group-hover:text-foreground/90 truncate max-w-[180px]">
        {domain}
      </span>
      <ExternalLink className="w-2.5 h-2.5 text-muted-foreground/50 group-hover:text-muted-foreground shrink-0" />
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
      <div className={cn("mt-2", className)}>
        <FullPreviewCard url={urls[0]} />
      </div>
    );
  }
  
  // Multiple links: show compact list with expand
  const visibleUrls = expanded ? urls : urls.slice(0, 3);
  const hiddenCount = urls.length - visibleUrls.length;
  
  return (
    <div className={cn("mt-2 flex flex-col gap-1.5", className)}>
      <div className="flex flex-wrap gap-1.5">
        {visibleUrls.map((url, idx) => (
          <CompactLinkChip key={`${url}-${idx}`} url={url} />
        ))}
      </div>
      
      {urls.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className={cn(
            "flex items-center gap-1 text-[10px] font-medium",
            "text-muted-foreground hover:text-foreground/70",
            "transition-colors px-1"
          )}
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3 h-3" />
              Show less
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              +{hiddenCount} more link{hiddenCount > 1 ? 's' : ''}
            </>
          )}
        </button>
      )}
    </div>
  );
}
