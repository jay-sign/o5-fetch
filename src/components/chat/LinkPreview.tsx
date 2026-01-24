import { useState, useEffect, useMemo, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Play, Globe, Newspaper, Image as ImageIcon, Loader2 } from 'lucide-react';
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

// Platform brand colors
const PLATFORM_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'youtube.com': { bg: 'bg-red-500/8', text: 'text-red-400', border: 'border-red-500/15' },
  'github.com': { bg: 'bg-foreground/[0.04]', text: 'text-foreground/70', border: 'border-foreground/[0.08]' },
  'twitter.com': { bg: 'bg-foreground/[0.04]', text: 'text-foreground/70', border: 'border-foreground/[0.08]' },
  'x.com': { bg: 'bg-foreground/[0.04]', text: 'text-foreground/70', border: 'border-foreground/[0.08]' },
  'medium.com': { bg: 'bg-foreground/[0.04]', text: 'text-foreground/70', border: 'border-foreground/[0.08]' },
  'reddit.com': { bg: 'bg-orange-500/8', text: 'text-orange-400', border: 'border-orange-500/15' },
  'spotify.com': { bg: 'bg-green-500/8', text: 'text-green-400', border: 'border-green-500/15' },
  'linkedin.com': { bg: 'bg-blue-500/8', text: 'text-blue-400', border: 'border-blue-500/15' },
  'instagram.com': { bg: 'bg-pink-500/8', text: 'text-pink-400', border: 'border-pink-500/15' },
  'tiktok.com': { bg: 'bg-foreground/[0.04]', text: 'text-foreground/70', border: 'border-foreground/[0.08]' },
  'twitch.tv': { bg: 'bg-purple-500/8', text: 'text-purple-400', border: 'border-purple-500/15' },
  'vimeo.com': { bg: 'bg-cyan-500/8', text: 'text-cyan-400', border: 'border-cyan-500/15' },
  'notion.so': { bg: 'bg-foreground/[0.04]', text: 'text-foreground/70', border: 'border-foreground/[0.08]' },
  'figma.com': { bg: 'bg-purple-500/8', text: 'text-purple-400', border: 'border-purple-500/15' },
  'dribbble.com': { bg: 'bg-pink-500/8', text: 'text-pink-400', border: 'border-pink-500/15' },
  'producthunt.com': { bg: 'bg-orange-500/8', text: 'text-orange-400', border: 'border-orange-500/15' },
};

function getPlatformColors(domain: string) {
  for (const [platform, colors] of Object.entries(PLATFORM_COLORS)) {
    if (domain.includes(platform.replace('.com', '').replace('.tv', ''))) {
      return colors;
    }
  }
  return { bg: 'bg-foreground/[0.03]', text: 'text-foreground/60', border: 'border-foreground/[0.06]' };
}

// YouTube Preview - Special treatment
function YouTubePreview({ videoId, url, variant }: { videoId: string; url: string; variant: string }) {
  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
  const [imgLoaded, setImgLoaded] = useState(false);
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-xl overflow-hidden group",
        "bg-black/20 border border-white/[0.06]",
        "hover:border-white/[0.12] transition-all duration-300",
        variant === 'compact' ? "max-w-[260px]" : "max-w-[300px]"
      )}
    >
      {/* Thumbnail */}
      <div className={cn(
        "relative bg-black/40",
        variant === 'compact' ? "aspect-[16/9]" : "aspect-video"
      )}>
        {!imgLoaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 rounded-full bg-white/5 animate-pulse" />
          </div>
        )}
        <img
          src={thumbnailUrl}
          alt="Video thumbnail"
          className={cn(
            "w-full h-full object-cover transition-opacity duration-300",
            imgLoaded ? "opacity-100" : "opacity-0"
          )}
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
        />
        {/* Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        {/* Play button */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(
            "rounded-full flex items-center justify-center",
            "bg-red-600 shadow-xl shadow-black/40",
            "group-hover:bg-red-500 group-hover:scale-110",
            "transition-all duration-300 ease-out",
            variant === 'compact' ? "w-10 h-10" : "w-12 h-12"
          )}>
            <Play className={cn(
              "text-white fill-white ml-0.5",
              variant === 'compact' ? "w-4 h-4" : "w-5 h-5"
            )} />
          </div>
        </div>
      </div>
      
      {/* Footer */}
      <div className="px-3 py-2.5 flex items-center gap-2.5 bg-black/30">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-red-600 shrink-0">
          <Play className="w-2.5 h-2.5 text-white fill-white ml-px" />
        </div>
        <span className="text-[11px] text-white/50 font-medium">YouTube</span>
      </div>
    </a>
  );
}

// Rich Link Card - For links with images
function RichLinkCard({ metadata, variant }: { metadata: LinkMetadata; variant: string }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const colors = getPlatformColors(metadata.domain);
  const hasImage = metadata.image && !imgError;
  
  return (
    <a
      href={metadata.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-xl overflow-hidden group",
        colors.bg, colors.border,
        "border hover:border-foreground/[0.12]",
        "transition-all duration-300",
        variant === 'compact' ? "max-w-[280px]" : "max-w-[320px]"
      )}
    >
      {/* Image */}
      {hasImage && (
        <div className={cn(
          "relative bg-foreground/[0.03] overflow-hidden",
          variant === 'compact' ? "aspect-[2/1]" : "aspect-[1.91/1]"
        )}>
          {!imgLoaded && (
            <div className="absolute inset-0 flex items-center justify-center">
              <ImageIcon className="w-6 h-6 text-foreground/10" />
            </div>
          )}
          <img
            src={metadata.image!}
            alt=""
            className={cn(
              "w-full h-full object-cover",
              "group-hover:scale-[1.02] transition-transform duration-500",
              imgLoaded ? "opacity-100" : "opacity-0"
            )}
            loading="lazy"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      )}
      
      {/* Content */}
      <div className={cn(
        "flex items-start gap-3",
        variant === 'compact' ? "px-3 py-2.5" : "px-4 py-3"
      )}>
        {/* Favicon */}
        {metadata.favicon && (
          <div className="w-5 h-5 rounded shrink-0 mt-0.5 overflow-hidden bg-foreground/[0.05]">
            <img 
              src={metadata.favicon} 
              alt="" 
              className="w-full h-full object-contain"
              loading="lazy"
              onError={(e) => e.currentTarget.style.display = 'none'}
            />
          </div>
        )}
        
        {/* Text content */}
        <div className="min-w-0 flex-1">
          {metadata.title && (
            <p className={cn(
              "font-medium text-foreground/80 line-clamp-2 leading-snug",
              "group-hover:text-foreground transition-colors",
              variant === 'compact' ? "text-[12px]" : "text-[13px]"
            )}>
              {metadata.title}
            </p>
          )}
          {metadata.description && !hasImage && (
            <p className={cn(
              "text-foreground/40 line-clamp-2 mt-1",
              variant === 'compact' ? "text-[10px]" : "text-[11px]"
            )}>
              {metadata.description}
            </p>
          )}
          <p className={cn(
            colors.text,
            "mt-1 truncate",
            variant === 'compact' ? "text-[10px]" : "text-[11px]"
          )}>
            {metadata.siteName || metadata.domain}
          </p>
        </div>
        
        <ExternalLink className="w-3.5 h-3.5 text-foreground/20 shrink-0 mt-0.5 group-hover:text-foreground/40 transition-colors" />
      </div>
    </a>
  );
}

// Minimal Link Card - For links without rich metadata
function MinimalLinkCard({ metadata, variant }: { metadata: LinkMetadata; variant: string }) {
  const colors = getPlatformColors(metadata.domain);
  
  return (
    <a
      href={metadata.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex items-center gap-3 rounded-xl",
        colors.bg, colors.border,
        "border hover:border-foreground/[0.12] hover:bg-foreground/[0.04]",
        "transition-all duration-200 group",
        variant === 'compact' ? "px-3 py-2 max-w-[260px]" : "px-3.5 py-2.5 max-w-[300px]"
      )}
    >
      {/* Favicon */}
      <div className="w-8 h-8 rounded-lg bg-foreground/[0.04] flex items-center justify-center shrink-0 overflow-hidden">
        {metadata.favicon ? (
          <img 
            src={metadata.favicon} 
            alt="" 
            className="w-5 h-5 object-contain"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              const fallback = e.currentTarget.parentElement?.querySelector('.fallback');
              if (fallback) fallback.classList.remove('hidden');
            }}
          />
        ) : null}
        <Globe className={cn("w-4 h-4 text-foreground/30 fallback", metadata.favicon && "hidden")} />
      </div>
      
      {/* Content */}
      <div className="min-w-0 flex-1">
        <p className={cn(
          "font-medium text-foreground/70 truncate",
          "group-hover:text-foreground/90 transition-colors",
          variant === 'compact' ? "text-[11px]" : "text-[12px]"
        )}>
          {metadata.title || metadata.domain}
        </p>
        <p className={cn(
          "text-foreground/35 truncate",
          variant === 'compact' ? "text-[9px]" : "text-[10px]"
        )}>
          {metadata.domain}
        </p>
      </div>
      
      <ExternalLink className="w-3 h-3 text-foreground/20 shrink-0 group-hover:text-foreground/40 transition-colors" />
    </a>
  );
}

// Loading skeleton
function LinkPreviewSkeleton({ variant }: { variant: string }) {
  return (
    <div className={cn(
      "flex items-center gap-3 rounded-xl",
      "bg-foreground/[0.02] border border-foreground/[0.04]",
      variant === 'compact' ? "px-3 py-2 max-w-[260px]" : "px-3.5 py-2.5 max-w-[300px]"
    )}>
      <div className="w-8 h-8 rounded-lg bg-foreground/[0.04] flex items-center justify-center">
        <Loader2 className="w-4 h-4 text-foreground/20 animate-spin" />
      </div>
      <div className="flex-1 space-y-1.5">
        <div className="h-3 w-24 rounded bg-foreground/[0.04] animate-pulse" />
        <div className="h-2 w-16 rounded bg-foreground/[0.03] animate-pulse" />
      </div>
    </div>
  );
}

export function LinkPreview({ url, className, variant = 'default' }: LinkPreviewProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Check for YouTube first (no API needed)
  const youtubeId = extractYouTubeId(url);
  
  const fetchMetadata = useCallback(async () => {
    if (youtubeId) {
      setLoading(false);
      return;
    }
    
    // Check cache first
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
      console.warn('Link preview fetch failed:', err);
      // Create fallback metadata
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
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [url, youtubeId]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // YouTube gets special treatment
  if (youtubeId) {
    return (
      <div className={className}>
        <YouTubePreview videoId={youtubeId} url={url} variant={variant} />
      </div>
    );
  }

  // Loading state
  if (loading) {
    return (
      <div className={className}>
        <LinkPreviewSkeleton variant={variant} />
      </div>
    );
  }

  // Render based on metadata richness
  if (metadata) {
    const hasRichContent = metadata.image || (metadata.title && metadata.title.length > 20);
    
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

// Parse message content and extract URLs
export function extractUrls(text: string): string[] {
  // More robust URL regex
  const urlRegex = /https?:\/\/(?:www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_\+.~#?&//=]*)/gi;
  const matches = text.match(urlRegex) || [];
  // Clean up and deduplicate
  return [...new Set(matches.map(url => url.replace(/[.,;:!?)]+$/, '')))];
}

// Component to render message with link previews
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
      <div className="flex flex-col gap-2 pt-1">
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
