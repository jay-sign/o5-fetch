import { useState, useEffect, useMemo, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Play, Globe, Github, Newspaper, Image as ImageIcon, Loader2, BookOpen, Music, Code, ShoppingBag, User, FileText, Film, MessageSquare } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface LinkMetadata {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  domain: string;
  type: 'article' | 'video' | 'product' | 'website' | 'profile' | 'repository';
}

interface LinkPreviewProps {
  url: string;
  className?: string;
  variant?: 'default' | 'compact';
}

// Simple in-memory cache
const metadataCache = new Map<string, LinkMetadata>();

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

// Get domain from URL
function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

// Platform styling and icons
const PLATFORM_STYLES: Record<string, { 
  bg: string; 
  text: string; 
  border: string;
  hoverBorder: string;
  Icon: typeof Globe;
  gradient?: string;
}> = {
  'youtube': { 
    bg: 'bg-red-500/[0.06]', 
    text: 'text-red-400', 
    border: 'border-red-500/10',
    hoverBorder: 'hover:border-red-500/20',
    Icon: Play,
    gradient: 'from-red-500/10 to-red-600/5'
  },
  'github': { 
    bg: 'bg-foreground/[0.03]', 
    text: 'text-foreground/70', 
    border: 'border-foreground/[0.06]',
    hoverBorder: 'hover:border-foreground/[0.12]',
    Icon: Github 
  },
  'twitter': { 
    bg: 'bg-foreground/[0.03]', 
    text: 'text-foreground/70', 
    border: 'border-foreground/[0.06]',
    hoverBorder: 'hover:border-foreground/[0.12]',
    Icon: MessageSquare
  },
  'x.com': { 
    bg: 'bg-foreground/[0.03]', 
    text: 'text-foreground/70', 
    border: 'border-foreground/[0.06]',
    hoverBorder: 'hover:border-foreground/[0.12]',
    Icon: MessageSquare
  },
  'reddit': { 
    bg: 'bg-orange-500/[0.06]', 
    text: 'text-orange-400', 
    border: 'border-orange-500/10',
    hoverBorder: 'hover:border-orange-500/20',
    Icon: MessageSquare,
    gradient: 'from-orange-500/10 to-orange-600/5'
  },
  'linkedin': { 
    bg: 'bg-blue-500/[0.06]', 
    text: 'text-blue-400', 
    border: 'border-blue-500/10',
    hoverBorder: 'hover:border-blue-500/20',
    Icon: User,
    gradient: 'from-blue-500/10 to-blue-600/5'
  },
  'medium': { 
    bg: 'bg-foreground/[0.03]', 
    text: 'text-foreground/70', 
    border: 'border-foreground/[0.06]',
    hoverBorder: 'hover:border-foreground/[0.12]',
    Icon: BookOpen 
  },
  'spotify': { 
    bg: 'bg-green-500/[0.06]', 
    text: 'text-green-400', 
    border: 'border-green-500/10',
    hoverBorder: 'hover:border-green-500/20',
    Icon: Music,
    gradient: 'from-green-500/10 to-green-600/5'
  },
  'npm': { 
    bg: 'bg-red-500/[0.06]', 
    text: 'text-red-400', 
    border: 'border-red-500/10',
    hoverBorder: 'hover:border-red-500/20',
    Icon: Code 
  },
  'stackoverflow': { 
    bg: 'bg-orange-500/[0.06]', 
    text: 'text-orange-400', 
    border: 'border-orange-500/10',
    hoverBorder: 'hover:border-orange-500/20',
    Icon: Code 
  },
  'amazon': { 
    bg: 'bg-orange-500/[0.06]', 
    text: 'text-orange-400', 
    border: 'border-orange-500/10',
    hoverBorder: 'hover:border-orange-500/20',
    Icon: ShoppingBag 
  },
  'arxiv': { 
    bg: 'bg-red-500/[0.06]', 
    text: 'text-red-400', 
    border: 'border-red-500/10',
    hoverBorder: 'hover:border-red-500/20',
    Icon: FileText 
  },
  'wikipedia': { 
    bg: 'bg-foreground/[0.03]', 
    text: 'text-foreground/70', 
    border: 'border-foreground/[0.06]',
    hoverBorder: 'hover:border-foreground/[0.12]',
    Icon: BookOpen 
  },
  'notion': { 
    bg: 'bg-foreground/[0.03]', 
    text: 'text-foreground/70', 
    border: 'border-foreground/[0.06]',
    hoverBorder: 'hover:border-foreground/[0.12]',
    Icon: FileText 
  },
  'figma': { 
    bg: 'bg-purple-500/[0.06]', 
    text: 'text-purple-400', 
    border: 'border-purple-500/10',
    hoverBorder: 'hover:border-purple-500/20',
    Icon: Code,
    gradient: 'from-purple-500/10 to-pink-500/5'
  },
  'dribbble': { 
    bg: 'bg-pink-500/[0.06]', 
    text: 'text-pink-400', 
    border: 'border-pink-500/10',
    hoverBorder: 'hover:border-pink-500/20',
    Icon: Globe,
    gradient: 'from-pink-500/10 to-pink-600/5'
  },
  'twitch': { 
    bg: 'bg-purple-500/[0.06]', 
    text: 'text-purple-400', 
    border: 'border-purple-500/10',
    hoverBorder: 'hover:border-purple-500/20',
    Icon: Play,
    gradient: 'from-purple-500/10 to-purple-600/5'
  },
  'vimeo': { 
    bg: 'bg-cyan-500/[0.06]', 
    text: 'text-cyan-400', 
    border: 'border-cyan-500/10',
    hoverBorder: 'hover:border-cyan-500/20',
    Icon: Play,
    gradient: 'from-cyan-500/10 to-cyan-600/5'
  },
  'instagram': { 
    bg: 'bg-gradient-to-br from-purple-500/[0.06] to-pink-500/[0.06]', 
    text: 'text-pink-400', 
    border: 'border-pink-500/10',
    hoverBorder: 'hover:border-pink-500/20',
    Icon: Globe,
    gradient: 'from-purple-500/10 via-pink-500/10 to-orange-500/5'
  },
  'huggingface': { 
    bg: 'bg-yellow-500/[0.06]', 
    text: 'text-yellow-400', 
    border: 'border-yellow-500/10',
    hoverBorder: 'hover:border-yellow-500/20',
    Icon: Code 
  },
  'producthunt': { 
    bg: 'bg-orange-500/[0.06]', 
    text: 'text-orange-400', 
    border: 'border-orange-500/10',
    hoverBorder: 'hover:border-orange-500/20',
    Icon: ShoppingBag 
  },
};

function getPlatformStyle(domain: string) {
  for (const [key, style] of Object.entries(PLATFORM_STYLES)) {
    if (domain.includes(key)) return style;
  }
  return { 
    bg: 'bg-foreground/[0.02]', 
    text: 'text-foreground/50', 
    border: 'border-foreground/[0.05]',
    hoverBorder: 'hover:border-foreground/[0.1]',
    Icon: Globe 
  };
}

// Get type icon
function getTypeIcon(type: LinkMetadata['type']) {
  switch (type) {
    case 'article': return BookOpen;
    case 'video': return Film;
    case 'product': return ShoppingBag;
    case 'profile': return User;
    case 'repository': return Code;
    default: return Globe;
  }
}

// YouTube Preview - Premium design
function YouTubePreview({ videoId, url, variant }: { videoId: string; url: string; variant: string }) {
  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
  const [imgLoaded, setImgLoaded] = useState(false);
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-2xl overflow-hidden group",
        "bg-gradient-to-br from-red-950/30 to-black/40",
        "border border-red-500/10 hover:border-red-500/25",
        "shadow-lg shadow-black/20 hover:shadow-xl hover:shadow-red-500/10",
        "transition-all duration-300",
        variant === 'compact' ? "max-w-[240px]" : "max-w-[280px]"
      )}
    >
      {/* Thumbnail */}
      <div className={cn(
        "relative bg-black/50",
        variant === 'compact' ? "aspect-[16/9]" : "aspect-video"
      )}>
        {!imgLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-red-950/20">
            <div className="w-10 h-10 rounded-full bg-red-500/20 animate-pulse" />
          </div>
        )}
        <img
          src={thumbnailUrl}
          alt="Video"
          className={cn(
            "w-full h-full object-cover transition-all duration-500",
            "group-hover:scale-105 group-hover:brightness-110",
            imgLoaded ? "opacity-100" : "opacity-0"
          )}
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
        />
        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-red-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        
        {/* Play button */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(
            "rounded-full flex items-center justify-center",
            "bg-red-600 shadow-2xl shadow-red-500/40",
            "group-hover:bg-red-500 group-hover:scale-110 group-hover:shadow-red-500/60",
            "transition-all duration-300 ease-out",
            variant === 'compact' ? "w-11 h-11" : "w-14 h-14"
          )}>
            <Play className={cn(
              "text-white fill-white ml-0.5",
              variant === 'compact' ? "w-4 h-4" : "w-5 h-5"
            )} />
          </div>
        </div>
      </div>
      
      {/* Footer */}
      <div className="px-3.5 py-2.5 flex items-center gap-2.5 bg-gradient-to-r from-red-950/40 to-black/50">
        <div className="w-5 h-5 rounded-md flex items-center justify-center bg-red-600 shrink-0">
          <Play className="w-2.5 h-2.5 text-white fill-white ml-px" />
        </div>
        <span className="text-[11px] text-white/60 font-medium tracking-wide">YouTube</span>
      </div>
    </a>
  );
}

// Rich Link Card with image
function RichLinkCard({ metadata, variant }: { metadata: LinkMetadata; variant: string }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const style = getPlatformStyle(metadata.domain);
  const hasImage = metadata.image && !imgError;
  const TypeIcon = getTypeIcon(metadata.type);
  
  return (
    <a
      href={metadata.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-xl overflow-hidden group",
        style.bg, style.border, style.hoverBorder,
        "border",
        "shadow-sm hover:shadow-md",
        "transition-all duration-300",
        variant === 'compact' ? "max-w-[260px]" : "max-w-[300px]"
      )}
    >
      {/* Image */}
      {hasImage && (
        <div className={cn(
          "relative bg-foreground/[0.02] overflow-hidden",
          variant === 'compact' ? "aspect-[2/1]" : "aspect-[1.91/1]"
        )}>
          {!imgLoaded && (
            <div className="absolute inset-0 flex items-center justify-center bg-foreground/[0.02]">
              <ImageIcon className="w-6 h-6 text-foreground/10 animate-pulse" />
            </div>
          )}
          <img
            src={metadata.image!}
            alt=""
            className={cn(
              "w-full h-full object-cover",
              "group-hover:scale-[1.03] transition-transform duration-500 ease-out",
              imgLoaded ? "opacity-100" : "opacity-0"
            )}
            loading="lazy"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
          />
          {/* Hover overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          
          {/* Type badge */}
          <div className={cn(
            "absolute top-2 left-2 px-2 py-1 rounded-md",
            "bg-black/50 backdrop-blur-sm",
            "flex items-center gap-1.5"
          )}>
            <TypeIcon className="w-3 h-3 text-white/70" />
            <span className="text-[9px] text-white/70 font-medium uppercase tracking-wider">
              {metadata.type}
            </span>
          </div>
        </div>
      )}
      
      {/* Content */}
      <div className={cn(
        "flex items-start gap-3",
        style.gradient ? `bg-gradient-to-br ${style.gradient}` : '',
        variant === 'compact' ? "px-3 py-2.5" : "px-3.5 py-3"
      )}>
        {/* Favicon */}
        {metadata.favicon && (
          <div className="w-6 h-6 rounded-lg shrink-0 mt-0.5 overflow-hidden bg-foreground/[0.04] flex items-center justify-center">
            <img 
              src={metadata.favicon} 
              alt="" 
              className="w-full h-full object-contain"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                const fallback = e.currentTarget.parentElement?.querySelector('.favicon-fallback');
                if (fallback) fallback.classList.remove('hidden');
              }}
            />
            <style.Icon className={cn("w-3.5 h-3.5 favicon-fallback hidden", style.text)} />
          </div>
        )}
        
        {/* Text */}
        <div className="min-w-0 flex-1">
          {metadata.title && (
            <p className={cn(
              "font-medium text-foreground/85 line-clamp-2 leading-snug",
              "group-hover:text-foreground transition-colors",
              variant === 'compact' ? "text-[11px]" : "text-[12px]"
            )}>
              {metadata.title}
            </p>
          )}
          {metadata.description && !hasImage && (
            <p className={cn(
              "text-foreground/40 line-clamp-2 mt-1 leading-relaxed",
              variant === 'compact' ? "text-[9px]" : "text-[10px]"
            )}>
              {metadata.description}
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-1">
            <span className={cn(
              style.text,
              "truncate font-medium",
              variant === 'compact' ? "text-[9px]" : "text-[10px]"
            )}>
              {metadata.siteName || metadata.domain}
            </span>
          </div>
        </div>
        
        <ExternalLink className="w-3.5 h-3.5 text-foreground/15 shrink-0 mt-0.5 group-hover:text-foreground/35 transition-colors" />
      </div>
    </a>
  );
}

// Minimal elegant card
function MinimalLinkCard({ metadata, variant }: { metadata: LinkMetadata; variant: string }) {
  const style = getPlatformStyle(metadata.domain);
  const TypeIcon = metadata.type !== 'website' ? getTypeIcon(metadata.type) : style.Icon;
  
  return (
    <a
      href={metadata.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex items-center gap-3 rounded-xl",
        style.bg, style.border, style.hoverBorder,
        style.gradient ? `bg-gradient-to-r ${style.gradient}` : '',
        "border",
        "shadow-sm hover:shadow-md",
        "transition-all duration-300 group",
        variant === 'compact' ? "px-3 py-2.5 max-w-[240px]" : "px-3.5 py-3 max-w-[280px]"
      )}
    >
      {/* Icon container */}
      <div className={cn(
        "rounded-lg flex items-center justify-center shrink-0 overflow-hidden",
        "bg-foreground/[0.04] group-hover:bg-foreground/[0.06]",
        "transition-colors",
        variant === 'compact' ? "w-8 h-8" : "w-9 h-9"
      )}>
        {metadata.favicon ? (
          <>
            <img 
              src={metadata.favicon} 
              alt="" 
              className={cn(
                "object-contain",
                variant === 'compact' ? "w-4 h-4" : "w-5 h-5"
              )}
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                const fallback = e.currentTarget.parentElement?.querySelector('.icon-fallback');
                if (fallback) fallback.classList.remove('hidden');
              }}
            />
            <TypeIcon className={cn(
              "icon-fallback hidden",
              style.text,
              variant === 'compact' ? "w-3.5 h-3.5" : "w-4 h-4"
            )} />
          </>
        ) : (
          <TypeIcon className={cn(style.text, variant === 'compact' ? "w-3.5 h-3.5" : "w-4 h-4")} />
        )}
      </div>
      
      {/* Content */}
      <div className="min-w-0 flex-1">
        <p className={cn(
          "font-medium text-foreground/80 truncate",
          "group-hover:text-foreground transition-colors",
          variant === 'compact' ? "text-[11px]" : "text-[12px]"
        )}>
          {metadata.title || metadata.siteName || metadata.domain}
        </p>
        <p className={cn(
          style.text,
          "truncate",
          variant === 'compact' ? "text-[9px]" : "text-[10px]"
        )}>
          {metadata.siteName || metadata.domain}
        </p>
      </div>
      
      <ExternalLink className="w-3 h-3 text-foreground/15 shrink-0 group-hover:text-foreground/35 transition-colors" />
    </a>
  );
}

// Loading skeleton
function LinkPreviewSkeleton({ variant }: { variant: string }) {
  return (
    <div className={cn(
      "flex items-center gap-3 rounded-xl",
      "bg-foreground/[0.015] border border-foreground/[0.04]",
      variant === 'compact' ? "px-3 py-2.5 max-w-[240px]" : "px-3.5 py-3 max-w-[280px]"
    )}>
      <div className="w-8 h-8 rounded-lg bg-foreground/[0.03] flex items-center justify-center">
        <Loader2 className="w-3.5 h-3.5 text-foreground/15 animate-spin" />
      </div>
      <div className="flex-1 space-y-1.5">
        <div className="h-2.5 w-20 rounded bg-foreground/[0.03] animate-pulse" />
        <div className="h-2 w-14 rounded bg-foreground/[0.02] animate-pulse" />
      </div>
    </div>
  );
}

export function LinkPreview({ url, className, variant = 'default' }: LinkPreviewProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [loading, setLoading] = useState(true);

  // Check for YouTube video first
  const youtubeId = extractYouTubeId(url);
  
  const fetchMetadata = useCallback(async () => {
    if (youtubeId) {
      setLoading(false);
      return;
    }
    
    // Check cache
    if (metadataCache.has(url)) {
      setMetadata(metadataCache.get(url)!);
      setLoading(false);
      return;
    }

    try {
      const { data, error: fetchError } = await supabase.functions.invoke('fetch-link-preview', {
        body: { url },
      });

      if (fetchError) throw fetchError;
      
      if (data?.success && data?.data) {
        metadataCache.set(url, data.data);
        setMetadata(data.data);
      } else {
        throw new Error('No data');
      }
    } catch (err) {
      console.warn('Link preview failed:', err);
      // Create minimal fallback
      const domain = getDomain(url);
      const fallback: LinkMetadata = {
        url,
        title: null,
        description: null,
        image: null,
        siteName: domain,
        favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
        domain,
        type: 'website',
      };
      setMetadata(fallback);
    } finally {
      setLoading(false);
    }
  }, [url, youtubeId]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // YouTube videos
  if (youtubeId) {
    return (
      <div className={className}>
        <YouTubePreview videoId={youtubeId} url={url} variant={variant} />
      </div>
    );
  }

  // Loading
  if (loading) {
    return (
      <div className={className}>
        <LinkPreviewSkeleton variant={variant} />
      </div>
    );
  }

  // Render based on richness
  if (metadata) {
    const hasRichContent = metadata.image || (metadata.title && metadata.title.length > 15);
    
    return (
      <div className={className}>
        {hasRichContent ? (
          <RichLinkCard metadata={metadata} variant={variant} />
        ) : (
          <MinimalLinkCard metadata={metadata} variant={variant} />
        )}
      </div>
    );
  }

  return null;
}

// Parse and extract URLs
export function extractUrls(text: string): string[] {
  const urlRegex = /https?:\/\/(?:www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_+.~#?&/=]*)/gi;
  const matches = text.match(urlRegex) || [];
  return [...new Set(matches.map(url => url.replace(/[.,;:!?)]+$/, '')))];
}

// Message with links
interface MessageWithLinksProps {
  content: string;
  className?: string;
  variant?: 'default' | 'compact';
}

export function MessageWithLinks({ content, className, variant = 'default' }: MessageWithLinksProps) {
  const urls = useMemo(() => extractUrls(content), [content]);
  const previewUrls = urls.slice(0, 3);
  
  if (previewUrls.length === 0) {
    return (
      <p className={cn("whitespace-pre-wrap break-words", className)}>
        {content}
      </p>
    );
  }
  
  return (
    <div className="space-y-3">
      <p className={cn("whitespace-pre-wrap break-words", className)}>
        {content}
      </p>
      <div className="flex flex-col gap-2.5 pt-1">
        {previewUrls.map((url, idx) => (
          <LinkPreview 
            key={`${url}-${idx}`} 
            url={url} 
            variant={variant === 'compact' ? 'compact' : 'default'}
          />
        ))}
      </div>
    </div>
  );
}
