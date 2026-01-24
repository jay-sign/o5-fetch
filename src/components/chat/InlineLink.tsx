import { ReactNode, useState, useCallback, forwardRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Loader2 } from 'lucide-react';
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

// Sleek minimal inline link chip
function LinkChip({ 
  children,
  domain,
  favicon,
  isArtifact,
  isVideo,
  isRawUrl,
  title,
  isLoading,
}: { 
  children?: ReactNode;
  domain: string;
  favicon: string | null;
  isArtifact: boolean;
  isVideo: boolean;
  isRawUrl: boolean;
  title: string | null;
  isLoading: boolean;
}) {
  const [faviconError, setFaviconError] = useState(false);
  const faviconSrc = favicon || getFaviconUrl(domain);
  
  // Display text: custom anchor text > fetched title > domain
  const displayText = isRawUrl 
    ? (title || domain)
    : children;

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 align-baseline",
      "px-1.5 py-px rounded-md",
      "transition-colors duration-150 group",
      // Minimal underline style that blends in
      "border-b border-dashed",
      isRawUrl 
        ? "border-foreground/20 hover:border-foreground/40 hover:bg-foreground/[0.04]"
        : "border-primary/30 hover:border-primary/50 hover:bg-primary/[0.05]"
    )}>
      {/* Favicon */}
      <span className={cn(
        "w-3.5 h-3.5 rounded-sm shrink-0 overflow-hidden flex items-center justify-center",
        "transition-transform duration-150 group-hover:scale-105"
      )}>
        {isLoading ? (
          <Loader2 className="w-2.5 h-2.5 text-muted-foreground/50 animate-spin" />
        ) : !faviconError ? (
          <img
            src={faviconSrc}
            alt=""
            className="w-3 h-3 object-contain"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFaviconError(true)}
          />
        ) : isVideo ? (
          <Play className="w-2.5 h-2.5 text-muted-foreground/60 fill-muted-foreground/60" />
        ) : (
          <Globe className="w-2.5 h-2.5 text-muted-foreground/60" />
        )}
      </span>
      
      {/* Link text */}
      <span className={cn(
        "truncate max-w-[200px]",
        isArtifact ? "text-[14px]" : "text-[13px]",
        isRawUrl 
          ? "text-foreground/75 group-hover:text-foreground/90"
          : "text-primary/85 group-hover:text-primary"
      )}>
        {displayText}
      </span>
      
      {/* External indicator */}
      <ExternalLink className={cn(
        "w-3 h-3 shrink-0 transition-opacity duration-150",
        "opacity-0 group-hover:opacity-60",
        isRawUrl ? "text-muted-foreground" : "text-primary/60"
      )} />
    </span>
  );
}

// Rich hover preview card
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

  // YouTube special case with thumbnail
  if (youtubeId) {
    const thumbUrl = metadata?.image || `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    const title = metadata?.title || 'YouTube video';
    const channel = metadata?.description?.replace(/^By\s+/i, '') || null;
    
    return (
      <div ref={ref} className="w-[280px]">
        <div className="relative rounded-lg overflow-hidden aspect-video bg-muted/20">
          <img 
            src={thumbUrl} 
            alt="" 
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-11 h-11 rounded-full bg-red-600/90 flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 text-white fill-white ml-0.5" />
            </div>
          </div>
        </div>
        <p className="mt-2.5 text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2">
          {title}
        </p>
        {channel && (
          <p className="mt-1 text-[11px] text-muted-foreground truncate">
            {channel} • YouTube
          </p>
        )}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div ref={ref} className="w-[240px] flex items-center gap-2.5 py-1">
        <Loader2 className="w-3.5 h-3.5 text-muted-foreground/60 animate-spin" />
        <span className="text-[12px] text-muted-foreground/70">Loading preview...</span>
      </div>
    );
  }

  if (!metadata) {
    return (
      <div ref={ref} className="w-[200px] flex items-center gap-2 py-1">
        <Globe className="w-3.5 h-3.5 text-muted-foreground/50" />
        <span className="text-[12px] text-muted-foreground/60 truncate">{domain}</span>
      </div>
    );
  }

  const hasImage = metadata.image && !imgError;
  const isVideo = metadata.type === 'video';

  return (
    <div ref={ref} className="w-[280px]">
      {/* Image */}
      {hasImage && (
        <div className="relative rounded-lg overflow-hidden aspect-[1.91/1] bg-muted/20 mb-3">
          <img
            src={metadata.image!}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-background/70 backdrop-blur-sm flex items-center justify-center">
                <Play className="w-4 h-4 text-foreground/90 fill-foreground/90 ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Title */}
      {metadata.title && (
        <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2">
          {metadata.title}
        </p>
      )}
      
      {/* Description */}
      {metadata.description && (
        <p className="mt-1.5 text-[11px] text-muted-foreground/80 line-clamp-2 leading-relaxed">
          {metadata.description}
        </p>
      )}
      
      {/* Site info */}
      <div className="mt-2 flex items-center gap-1.5">
        <img 
          src={metadata.favicon || getFaviconUrl(metadata.domain)}
          alt=""
          className="w-3 h-3 rounded-sm"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
        <span className="text-[10px] text-muted-foreground/60 truncate">
          {metadata.siteName || metadata.domain}
        </span>
      </div>
    </div>
  );
});
RichPreviewCard.displayName = 'RichPreviewCard';

/**
 * Premium inline link with hover preview.
 * Minimal, sleek design that blends with content.
 * Fetches metadata for all links including YouTube.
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
    if (hasFetched) return;
    
    // Check cache first
    if (metadataCache.has(href)) {
      const cached = metadataCache.get(href)!;
      // Only use cache if it has useful data
      if (cached.title || cached.description || cached.image) {
        setMetadata(cached);
        setHasFetched(true);
        return;
      }
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
        body: { url: href },
      });

      if (!error && data?.success && data?.data) {
        const result: LinkMetadata = {
          ...data.data,
          domain: data.data.domain || domain,
          favicon: data.data.favicon || getFaviconUrl(domain),
        };
        
        // Cache only if has useful data
        if (result.title || result.description || result.image) {
          metadataCache.set(href, result);
        }
        setMetadata(result);
      }
    } catch (err) {
      console.warn('Preview fetch failed:', err);
    } finally {
      setIsLoading(false);
      setHasFetched(true);
    }
  }, [href, domain, hasFetched]);

  // Prefetch metadata for raw URLs on mount (non-blocking)
  useEffect(() => {
    if (isRawUrl && !hasFetched) {
      // Small delay to avoid blocking initial render
      const timer = setTimeout(() => {
        fetchMetadata();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isRawUrl, hasFetched, fetchMetadata]);

  // HoverCard content with portal for proper z-index
  const HoverContent = (
    <HoverCardPrimitive.Portal>
      <HoverCardPrimitive.Content
        side="top"
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className={cn(
          "z-[9999] p-3 rounded-xl",
          "border border-border/50",
          "bg-popover/95 backdrop-blur-xl shadow-xl",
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
    <HoverCardPrimitive.Root openDelay={250} closeDelay={100}>
      <HoverCardPrimitive.Trigger asChild>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onMouseEnter={fetchMetadata}
          className="no-underline"
        >
          <LinkChip 
            domain={domain}
            favicon={metadata?.favicon || null}
            isArtifact={isArtifact}
            isVideo={!!youtubeId || metadata?.type === 'video'}
            isRawUrl={isRawUrl}
            title={metadata?.title || null}
            isLoading={isLoading && isRawUrl}
          >
            {children}
          </LinkChip>
        </a>
      </HoverCardPrimitive.Trigger>
      {HoverContent}
    </HoverCardPrimitive.Root>
  );
}