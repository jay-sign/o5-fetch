import { ReactNode, useState, useCallback, forwardRef, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, FileText, ShoppingBag } from 'lucide-react';
import * as HoverCardPrimitive from '@radix-ui/react-hover-card';
import { supabase } from '@/integrations/supabase/client';

interface InlineLinkProps {
  href: string;
  children: ReactNode;
  variant?: 'default' | 'artifact';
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
}

// Shared cache for metadata
const metadataCache = new Map<string, LinkMetadata>();

// Pending fetches to avoid duplicate requests
const pendingFetches = new Map<string, Promise<LinkMetadata | null>>();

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

// Check if the link text is just a URL (not custom anchor text)
function isUrlText(children: ReactNode, href: string): boolean {
  if (typeof children !== 'string') return false;
  const text = children.trim().toLowerCase();
  const urlLower = href.toLowerCase();
  
  return (
    text === urlLower ||
    text === urlLower.replace(/^https?:\/\//, '') ||
    text === urlLower.replace(/^https?:\/\/www\./, '') ||
    text.startsWith('http://') ||
    text.startsWith('https://') ||
    text.startsWith('www.')
  );
}

// Get type icon
function TypeIcon({ type, isVideo, className }: { type?: string; isVideo: boolean; className?: string }) {
  if (isVideo) return <Play className={cn(className, "fill-current")} />;
  if (type === 'article') return <FileText className={className} />;
  if (type === 'product') return <ShoppingBag className={className} />;
  return <Globe className={className} />;
}

// Elegant inline link chip with metadata
function LinkChip({ 
  children,
  domain,
  metadata,
  isArtifact,
  isVideo,
  isRawUrl,
}: { 
  children?: ReactNode;
  domain: string;
  metadata: LinkMetadata | null;
  isArtifact: boolean;
  isVideo: boolean;
  isRawUrl: boolean;
}) {
  const [faviconError, setFaviconError] = useState(false);
  const faviconSrc = metadata?.favicon || getFaviconUrl(domain);
  
  // Display text priority: custom anchor > fetched title > domain
  const displayText = isRawUrl 
    ? (metadata?.title || domain)
    : children;
  
  // Site name for context
  const siteName = metadata?.siteName || null;

  return (
    <span className={cn(
      "inline-flex items-center gap-1 align-baseline",
      "transition-all duration-200 group/link",
      // Sleek underline style
      "border-b border-dotted",
      isRawUrl 
        ? "border-foreground/25 hover:border-foreground/50"
        : "border-primary/40 hover:border-primary/70"
    )}>
      {/* Favicon with glow effect on hover */}
      <span className={cn(
        "relative w-4 h-4 rounded shrink-0 overflow-hidden",
        "flex items-center justify-center",
        "transition-all duration-200",
        "group-hover/link:shadow-sm",
        isRawUrl 
          ? "group-hover/link:shadow-foreground/10" 
          : "group-hover/link:shadow-primary/20"
      )}>
        {!faviconError ? (
          <img
            src={faviconSrc}
            alt=""
            className="w-3.5 h-3.5 object-contain rounded-sm"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFaviconError(true)}
          />
        ) : (
          <TypeIcon 
            type={metadata?.type} 
            isVideo={isVideo} 
            className="w-3 h-3 text-muted-foreground/60" 
          />
        )}
      </span>
      
      {/* Link text */}
      <span className={cn(
        "truncate",
        isArtifact ? "max-w-[280px]" : "max-w-[220px]",
        isArtifact ? "text-[14.5px]" : "text-[13.5px]",
        "transition-colors duration-150",
        isRawUrl 
          ? "text-foreground/80 group-hover/link:text-foreground"
          : "text-primary/90 group-hover/link:text-primary"
      )}>
        {displayText}
      </span>
      
      {/* Site badge - shows on raw URLs with metadata */}
      {isRawUrl && siteName && siteName !== domain && (
        <span className={cn(
          "text-[10px] px-1.5 py-0.5 rounded",
          "bg-muted/50 text-muted-foreground/70",
          "hidden sm:inline-flex items-center",
          "transition-opacity duration-150"
        )}>
          {siteName}
        </span>
      )}
      
      {/* External link indicator */}
      <ExternalLink className={cn(
        "w-3 h-3 shrink-0",
        "transition-all duration-150",
        "opacity-0 -translate-x-1 group-hover/link:opacity-50 group-hover/link:translate-x-0",
        isRawUrl ? "text-muted-foreground" : "text-primary/50"
      )} />
    </span>
  );
}

// Rich hover preview card with full metadata
const RichPreviewCard = forwardRef<
  HTMLDivElement,
  { 
    metadata: LinkMetadata | null;
    isLoading: boolean;
    youtubeId: string | null;
    href: string;
  }
>(({ metadata, isLoading, youtubeId, href }, ref) => {
  const [imgError, setImgError] = useState(false);
  const domain = getDomain(href);

  // YouTube card
  if (youtubeId) {
    const thumbUrl = metadata?.image || `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    const title = metadata?.title || 'YouTube video';
    const channel = metadata?.description?.replace(/^By\s+/i, '') || null;
    
    return (
      <div ref={ref} className="w-[300px]">
        {/* Thumbnail with play button */}
        <div className="relative rounded-xl overflow-hidden aspect-video bg-black/20">
          <img 
            src={thumbUrl} 
            alt="" 
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={cn(
              "w-14 h-14 rounded-full flex items-center justify-center",
              "bg-red-600 shadow-lg shadow-red-900/40",
              "transition-transform duration-200 hover:scale-105"
            )}>
              <Play className="w-6 h-6 text-white fill-white ml-1" />
            </div>
          </div>
          {/* Duration badge placeholder */}
          <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] text-white font-medium">
            VIDEO
          </div>
        </div>
        
        {/* Info */}
        <div className="mt-3 space-y-1.5">
          <p className="text-[14px] font-medium text-foreground/95 leading-snug line-clamp-2">
            {title}
          </p>
          <div className="flex items-center gap-2">
            <img 
              src={getFaviconUrl('youtube.com')}
              alt=""
              className="w-4 h-4 rounded"
              loading="lazy"
            />
            <span className="text-[12px] text-muted-foreground">
              {channel || 'YouTube'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div ref={ref} className="w-[260px]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted/40 animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-3 bg-muted/40 rounded animate-pulse w-3/4" />
            <div className="h-2 bg-muted/30 rounded animate-pulse w-1/2" />
          </div>
        </div>
      </div>
    );
  }

  // No metadata fallback
  if (!metadata) {
    return (
      <div ref={ref} className="w-[220px]">
        <div className="flex items-center gap-3 p-1">
          <div className="w-9 h-9 rounded-lg bg-muted/30 flex items-center justify-center">
            <Globe className="w-4 h-4 text-muted-foreground/50" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] text-foreground/80 truncate">{domain}</p>
            <p className="text-[11px] text-muted-foreground/50">No preview available</p>
          </div>
        </div>
      </div>
    );
  }

  const hasImage = metadata.image && !imgError;
  const isVideo = metadata.type === 'video';
  const isProduct = metadata.type === 'product';
  const isArticle = metadata.type === 'article';

  return (
    <div ref={ref} className="w-[300px]">
      {/* Image preview */}
      {hasImage && (
        <div className={cn(
          "relative rounded-xl overflow-hidden mb-3",
          isVideo ? "aspect-video" : "aspect-[1.91/1]",
          "bg-muted/20"
        )}>
          <img
            src={metadata.image!}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
          
          {/* Type badge */}
          {(isVideo || isProduct || isArticle) && (
            <div className={cn(
              "absolute bottom-2 right-2 px-2 py-0.5 rounded-md",
              "text-[10px] font-medium uppercase tracking-wide",
              isVideo && "bg-red-500/90 text-white",
              isProduct && "bg-emerald-500/90 text-white",
              isArticle && "bg-blue-500/90 text-white"
            )}>
              {metadata.type}
            </div>
          )}
          
          {/* Play button for videos */}
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <Play className="w-5 h-5 text-white fill-white ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="space-y-2">
        {/* Title */}
        <p className={cn(
          "font-medium text-foreground/95 leading-snug line-clamp-2",
          hasImage ? "text-[14px]" : "text-[15px]"
        )}>
          {metadata.title || domain}
        </p>
        
        {/* Description */}
        {metadata.description && (
          <p className="text-[12px] text-muted-foreground/80 line-clamp-2 leading-relaxed">
            {metadata.description}
          </p>
        )}
        
        {/* Site info row */}
        <div className="flex items-center gap-2 pt-1">
          <img 
            src={metadata.favicon || getFaviconUrl(metadata.domain)}
            alt=""
            className="w-4 h-4 rounded"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <span className="text-[11px] text-muted-foreground/60 truncate flex-1">
            {metadata.siteName || metadata.domain}
          </span>
          <ExternalLink className="w-3 h-3 text-muted-foreground/40" />
        </div>
      </div>
    </div>
  );
});
RichPreviewCard.displayName = 'RichPreviewCard';

// Fetch metadata with deduplication
async function fetchLinkMetadata(url: string, domain: string): Promise<LinkMetadata | null> {
  // Check cache first
  if (metadataCache.has(url)) {
    const cached = metadataCache.get(url)!;
    if (cached.title || cached.description || cached.image) {
      return cached;
    }
  }
  
  // Check if already fetching
  if (pendingFetches.has(url)) {
    return pendingFetches.get(url)!;
  }
  
  // Create fetch promise
  const fetchPromise = (async () => {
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
        
        // Cache if has useful data
        if (result.title || result.description || result.image) {
          metadataCache.set(url, result);
        }
        return result;
      }
      return null;
    } catch (err) {
      console.warn('Preview fetch failed:', err);
      return null;
    } finally {
      pendingFetches.delete(url);
    }
  })();
  
  pendingFetches.set(url, fetchPromise);
  return fetchPromise;
}

/**
 * Premium inline link with hover preview.
 * Elegant, minimal design with rich metadata on hover.
 * Auto-fetches metadata for all links.
 */
export function InlineLink({ href, children, variant = 'default' }: InlineLinkProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const hasFetchedRef = useRef(false);
  const isMountedRef = useRef(true);

  const domain = getDomain(href);
  const isRawUrl = isUrlText(children, href);
  const isArtifact = variant === 'artifact';
  const youtubeId = extractYouTubeId(href);

  // Fetch metadata
  const doFetch = useCallback(async () => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;
    
    setIsLoading(true);
    const result = await fetchLinkMetadata(href, domain);
    
    if (isMountedRef.current) {
      setMetadata(result);
      setIsLoading(false);
    }
  }, [href, domain]);

  // Auto-fetch on mount for all links (non-blocking with staggered delay)
  useEffect(() => {
    isMountedRef.current = true;
    
    // Check cache immediately
    if (metadataCache.has(href)) {
      const cached = metadataCache.get(href)!;
      if (cached.title || cached.description || cached.image) {
        setMetadata(cached);
        hasFetchedRef.current = true;
        return;
      }
    }
    
    // Staggered fetch to avoid overwhelming the server
    const delay = Math.random() * 200 + 50; // 50-250ms random delay
    const timer = setTimeout(() => {
      doFetch();
    }, delay);
    
    return () => {
      isMountedRef.current = false;
      clearTimeout(timer);
    };
  }, [href, doFetch]);

  // HoverCard content
  const HoverContent = (
    <HoverCardPrimitive.Portal>
      <HoverCardPrimitive.Content
        side="top"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        avoidCollisions
        className={cn(
          "z-[9999] p-3.5 rounded-xl",
          "border border-border/40",
          "bg-popover/98 backdrop-blur-2xl",
          "shadow-2xl shadow-black/20",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          "data-[side=bottom]:slide-in-from-top-2",
          "data-[side=left]:slide-in-from-right-2",
          "data-[side=right]:slide-in-from-left-2",
          "data-[side=top]:slide-in-from-bottom-2"
        )}
      >
        <RichPreviewCard 
          metadata={metadata} 
          isLoading={isLoading} 
          youtubeId={youtubeId}
          href={href}
        />
      </HoverCardPrimitive.Content>
    </HoverCardPrimitive.Portal>
  );

  return (
    <HoverCardPrimitive.Root openDelay={200} closeDelay={150}>
      <HoverCardPrimitive.Trigger asChild>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="no-underline"
        >
          <LinkChip 
            domain={domain}
            metadata={metadata}
            isArtifact={isArtifact}
            isVideo={!!youtubeId || metadata?.type === 'video'}
            isRawUrl={isRawUrl}
          >
            {children}
          </LinkChip>
        </a>
      </HoverCardPrimitive.Trigger>
      {HoverContent}
    </HoverCardPrimitive.Root>
  );
}