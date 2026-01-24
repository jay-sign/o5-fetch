import { ReactNode, useState, useCallback, forwardRef, useEffect, memo } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, FileText, ShoppingBag, Loader2 } from 'lucide-react';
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

// Global metadata cache with timestamps for smarter invalidation
const metadataCache = new Map<string, { data: LinkMetadata; timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 30; // 30 minutes

// Pending fetch promises to avoid duplicate requests
const pendingFetches = new Map<string, Promise<LinkMetadata | null>>();

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string, size = 32) {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=${size}`;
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
function getTypeIcon(type: LinkMetadata['type'], isVideo: boolean) {
  if (isVideo || type === 'video') return Play;
  if (type === 'article') return FileText;
  if (type === 'product') return ShoppingBag;
  return Globe;
}

// Sleek inline link chip with glassmorphism
const LinkChip = memo(function LinkChip({ 
  children,
  domain,
  favicon,
  isArtifact,
  isVideo,
  isRawUrl,
  title,
  siteName,
  isLoading,
  type,
}: { 
  children?: ReactNode;
  domain: string;
  favicon: string | null;
  isArtifact: boolean;
  isVideo: boolean;
  isRawUrl: boolean;
  title: string | null;
  siteName: string | null;
  isLoading: boolean;
  type?: LinkMetadata['type'];
}) {
  const [faviconError, setFaviconError] = useState(false);
  const faviconSrc = favicon || getFaviconUrl(domain);
  
  // Display text: custom anchor text > fetched title > site name > domain
  const displayText = isRawUrl 
    ? (title || siteName || domain)
    : children;

  const TypeIcon = getTypeIcon(type || 'website', isVideo);

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 align-baseline",
      "px-2 py-0.5 rounded-md",
      "transition-all duration-200 ease-out group",
      "bg-foreground/[0.03] hover:bg-foreground/[0.06]",
      "border border-foreground/[0.08] hover:border-foreground/[0.15]",
      "shadow-sm hover:shadow-md",
      isArtifact && "bg-primary/[0.04] hover:bg-primary/[0.08] border-primary/[0.1] hover:border-primary/[0.2]"
    )}>
      {/* Favicon with subtle glow */}
      <span className={cn(
        "w-4 h-4 rounded shrink-0 overflow-hidden flex items-center justify-center",
        "bg-background/50 shadow-inner",
        "transition-transform duration-200 group-hover:scale-110"
      )}>
        {isLoading ? (
          <Loader2 className="w-2.5 h-2.5 text-muted-foreground/50 animate-spin" />
        ) : !faviconError ? (
          <img
            src={faviconSrc}
            alt=""
            className="w-3.5 h-3.5 object-contain"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFaviconError(true)}
          />
        ) : (
          <TypeIcon className={cn(
            "w-2.5 h-2.5",
            isVideo ? "text-red-500/70 fill-red-500/70" : "text-muted-foreground/60"
          )} />
        )}
      </span>
      
      {/* Link text with gradient on hover */}
      <span className={cn(
        "truncate max-w-[220px] font-medium",
        isArtifact ? "text-[13.5px]" : "text-[12.5px]",
        "text-foreground/80 group-hover:text-foreground",
        "transition-colors duration-200"
      )}>
        {displayText}
      </span>
      
      {/* External indicator - sleek arrow */}
      <ExternalLink className={cn(
        "w-3 h-3 shrink-0",
        "text-muted-foreground/40 group-hover:text-muted-foreground/70",
        "transition-all duration-200",
        "group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      )} />
    </span>
  );
});

// Rich hover preview card with better design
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

  // YouTube special case with premium styling
  if (youtubeId) {
    const thumbUrl = metadata?.image || `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;
    const title = metadata?.title || 'YouTube video';
    const channel = metadata?.description?.replace(/^By\s+/i, '') || null;
    
    return (
      <div ref={ref} className="w-[300px] space-y-3">
        {/* Video thumbnail with play overlay */}
        <div className="relative rounded-xl overflow-hidden aspect-video bg-muted/30 group/thumb">
          <img 
            src={thumbUrl} 
            alt="" 
            className="w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-105"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center",
              "bg-red-600 shadow-lg shadow-red-600/30",
              "transition-transform duration-200 group-hover/thumb:scale-110"
            )}>
              <Play className="w-5 h-5 text-white fill-white ml-0.5" />
            </div>
          </div>
          {/* Duration badge placeholder */}
          <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-medium text-white">
            Video
          </div>
        </div>
        
        {/* Title */}
        <p className="text-[13px] font-semibold text-foreground leading-snug line-clamp-2">
          {title}
        </p>
        
        {/* Channel info */}
        <div className="flex items-center gap-2">
          <img 
            src="https://www.google.com/s2/favicons?domain=youtube.com&sz=32"
            alt=""
            className="w-4 h-4 rounded-full"
          />
          <span className="text-[11px] text-muted-foreground truncate">
            {channel || 'YouTube'}
          </span>
        </div>
      </div>
    );
  }

  // Loading state with skeleton
  if (isLoading) {
    return (
      <div ref={ref} className="w-[280px] space-y-3 animate-pulse">
        <div className="h-[140px] rounded-xl bg-muted/40" />
        <div className="space-y-2">
          <div className="h-4 rounded bg-muted/40 w-3/4" />
          <div className="h-3 rounded bg-muted/30 w-full" />
          <div className="h-3 rounded bg-muted/30 w-2/3" />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-muted/40" />
          <div className="h-3 rounded bg-muted/30 w-20" />
        </div>
      </div>
    );
  }

  // Minimal fallback for no metadata
  if (!metadata || (!metadata.title && !metadata.description && !metadata.image)) {
    return (
      <div ref={ref} className="w-[240px] p-1">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted/30 flex items-center justify-center shrink-0">
            <img 
              src={getFaviconUrl(domain, 64)}
              alt=""
              className="w-6 h-6"
              loading="lazy"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-foreground truncate">{domain}</p>
            <p className="text-[11px] text-muted-foreground/70 truncate">{href}</p>
          </div>
        </div>
      </div>
    );
  }

  const hasImage = metadata.image && !imgError;
  const isVideo = metadata.type === 'video';
  const TypeIcon = getTypeIcon(metadata.type, isVideo);

  return (
    <div ref={ref} className="w-[300px] space-y-3">
      {/* Image with type overlay */}
      {hasImage && (
        <div className="relative rounded-xl overflow-hidden aspect-[1.91/1] bg-muted/30 group/img">
          <img
            src={metadata.image!}
            alt=""
            className="w-full h-full object-cover transition-transform duration-300 group-hover/img:scale-105"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent pointer-events-none" />
          
          {/* Type badge */}
          <div className="absolute top-2 left-2 px-2 py-1 rounded-md bg-black/60 backdrop-blur-sm flex items-center gap-1.5">
            <TypeIcon className="w-3 h-3 text-white/90" />
            <span className="text-[10px] font-medium text-white/90 capitalize">
              {metadata.type}
            </span>
          </div>
          
          {/* Play button for video type */}
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-11 h-11 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-lg">
                <Play className="w-4 h-4 text-foreground fill-foreground ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Title */}
      {metadata.title && (
        <p className="text-[13px] font-semibold text-foreground leading-snug line-clamp-2">
          {metadata.title}
        </p>
      )}
      
      {/* Description */}
      {metadata.description && (
        <p className="text-[11px] text-muted-foreground/80 line-clamp-2 leading-relaxed">
          {metadata.description}
        </p>
      )}
      
      {/* Site info footer */}
      <div className="flex items-center gap-2 pt-1 border-t border-border/30">
        <img 
          src={metadata.favicon || getFaviconUrl(metadata.domain)}
          alt=""
          className="w-4 h-4 rounded"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
        <span className="text-[11px] text-muted-foreground/70 truncate flex-1">
          {metadata.siteName || metadata.domain}
        </span>
        <ExternalLink className="w-3 h-3 text-muted-foreground/50" />
      </div>
    </div>
  );
});
RichPreviewCard.displayName = 'RichPreviewCard';

// Shared fetch function with deduplication
async function fetchLinkMetadata(href: string): Promise<LinkMetadata | null> {
  // Check cache first
  const cached = metadataCache.get(href);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    // Only return if has useful data
    if (cached.data.title || cached.data.description || cached.data.image) {
      return cached.data;
    }
  }

  // Check for pending fetch
  if (pendingFetches.has(href)) {
    return pendingFetches.get(href)!;
  }

  // Create new fetch promise
  const fetchPromise = (async () => {
    try {
      const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
        body: { url: href },
      });

      if (!error && data?.success && data?.data) {
        const result: LinkMetadata = {
          ...data.data,
          domain: data.data.domain || getDomain(href),
          favicon: data.data.favicon || getFaviconUrl(getDomain(href)),
        };
        
        // Cache the result
        metadataCache.set(href, { data: result, timestamp: Date.now() });
        return result;
      }
      return null;
    } catch (err) {
      console.warn('Preview fetch failed:', err);
      return null;
    } finally {
      // Clean up pending fetch
      pendingFetches.delete(href);
    }
  })();

  pendingFetches.set(href, fetchPromise);
  return fetchPromise;
}

/**
 * Premium inline link with hover preview.
 * Sleek, minimal design that blends with content.
 * Fetches metadata for all links reliably.
 */
export function InlineLink({ href, children, variant = 'default' }: InlineLinkProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);

  const domain = getDomain(href);
  const isRawUrl = isUrlText(children, href);
  const isArtifact = variant === 'artifact';
  const youtubeId = extractYouTubeId(href);

  const fetchMetadata = useCallback(async () => {
    if (hasFetched || isLoading) return;
    
    // Check cache first (fast path)
    const cached = metadataCache.get(href);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      if (cached.data.title || cached.data.description || cached.data.image) {
        setMetadata(cached.data);
        setHasFetched(true);
        return;
      }
    }

    setIsLoading(true);
    try {
      const result = await fetchLinkMetadata(href);
      if (result) {
        setMetadata(result);
      }
    } finally {
      setIsLoading(false);
      setHasFetched(true);
    }
  }, [href, hasFetched, isLoading]);

  // Prefetch metadata for raw URLs on mount (non-blocking)
  useEffect(() => {
    if (isRawUrl && !hasFetched) {
      // Small delay to avoid blocking initial render
      const timer = setTimeout(() => {
        fetchMetadata();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isRawUrl, hasFetched, fetchMetadata]);

  // Also trigger fetch on hover for all links
  const handleMouseEnter = useCallback(() => {
    if (!hasFetched && !isLoading) {
      fetchMetadata();
    }
  }, [fetchMetadata, hasFetched, isLoading]);

  // HoverCard content with portal for proper z-index
  const HoverContent = (
    <HoverCardPrimitive.Portal>
      <HoverCardPrimitive.Content
        side="top"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        className={cn(
          "z-[9999] p-4 rounded-2xl",
          "border border-border/60",
          "bg-popover/98 backdrop-blur-xl",
          "shadow-xl shadow-black/10",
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
          onMouseEnter={handleMouseEnter}
          className="no-underline inline"
        >
          <LinkChip 
            domain={domain}
            favicon={metadata?.favicon || null}
            isArtifact={isArtifact}
            isVideo={!!youtubeId || metadata?.type === 'video'}
            isRawUrl={isRawUrl}
            title={metadata?.title || null}
            siteName={metadata?.siteName || null}
            isLoading={isLoading && isRawUrl}
            type={metadata?.type}
          >
            {children}
          </LinkChip>
        </a>
      </HoverCardPrimitive.Trigger>
      {HoverContent}
    </HoverCardPrimitive.Root>
  );
}
