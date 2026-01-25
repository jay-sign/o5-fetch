import { ReactNode, useState, useCallback, forwardRef, useEffect, Ref } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Loader2, FileText, ShoppingBag } from 'lucide-react';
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

// Get type icon
function TypeIcon({ type, isVideo }: { type: LinkMetadata['type'] | null; isVideo: boolean }) {
  if (isVideo) return <Play className="w-2.5 h-2.5 fill-current" />;
  if (type === 'article') return <FileText className="w-2.5 h-2.5" />;
  if (type === 'product') return <ShoppingBag className="w-2.5 h-2.5" />;
  return <Globe className="w-2.5 h-2.5" />;
}

// Minimal inline link chip
function LinkChip({ 
  children,
  domain,
  favicon,
  isArtifact,
  isVideo,
  isRawUrl,
  title,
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
  isLoading: boolean;
  type: LinkMetadata['type'] | null;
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
      "px-2 py-0.5 rounded-md",
      "transition-all duration-150 group cursor-pointer",
      "bg-muted/40 hover:bg-muted/70",
      "border border-border/40 hover:border-border/60"
    )}>
      {/* Favicon */}
      <span className={cn(
        "w-4 h-4 rounded shrink-0 overflow-hidden flex items-center justify-center",
        "bg-background/50"
      )}>
        {isLoading ? (
          <Loader2 className="w-2.5 h-2.5 text-muted-foreground animate-spin" />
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
          <TypeIcon type={type} isVideo={isVideo} />
        )}
      </span>
      
      {/* Link text */}
      <span className={cn(
        "truncate max-w-[220px] font-medium",
        isArtifact ? "text-[13px]" : "text-[12px]",
        "text-foreground/80 group-hover:text-foreground"
      )}>
        {displayText}
      </span>
      
      {/* External indicator */}
      <ExternalLink className={cn(
        "w-3 h-3 shrink-0 transition-all duration-150",
        "text-muted-foreground/50 group-hover:text-muted-foreground"
      )} />
    </span>
  );
}

// Rich hover preview card - clean, no glassmorphism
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
    const channel = metadata?.siteName || 'YouTube';
    
    return (
      <div ref={ref} className="w-[300px] p-1">
        <div className="relative rounded-lg overflow-hidden aspect-video bg-muted">
          <img 
            src={thumbUrl} 
            alt="" 
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 text-white fill-white ml-0.5" />
            </div>
          </div>
          {/* Title overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-3">
            <p className="text-sm font-medium text-white leading-tight line-clamp-2 drop-shadow-md">
              {title}
            </p>
            <p className="mt-1 text-xs text-white/80">{channel}</p>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div ref={ref} className="w-[280px] p-3 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-muted animate-pulse" />
          <div className="h-3 rounded bg-muted animate-pulse flex-1" />
        </div>
        <div className="h-[120px] rounded-lg bg-muted animate-pulse" />
        <div className="space-y-1.5">
          <div className="h-4 rounded bg-muted animate-pulse w-3/4" />
          <div className="h-3 rounded bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (!metadata || (!metadata.title && !metadata.description && !metadata.image)) {
    // Minimal fallback for failed/empty metadata
    return (
      <div ref={ref} className="w-[240px] p-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
            <img 
              src={getFaviconUrl(domain)}
              alt=""
              className="w-5 h-5"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground truncate">{domain}</p>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{href}</p>
          </div>
        </div>
      </div>
    );
  }

  const hasImage = metadata.image && !imgError;
  const isVideo = metadata.type === 'video';

  return (
    <div ref={ref} className="w-[300px] p-1">
      {/* Image */}
      {hasImage && (
        <div className="relative rounded-lg overflow-hidden aspect-[1.91/1] bg-muted mb-3">
          <img
            src={metadata.image!}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20">
              <div className="w-10 h-10 rounded-full bg-background/90 flex items-center justify-center">
                <Play className="w-4 h-4 text-foreground fill-foreground ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="px-2 pb-2">
        {/* Site info */}
        <div className="flex items-center gap-2 mb-2">
          <img 
            src={metadata.favicon || getFaviconUrl(metadata.domain)}
            alt=""
            className="w-4 h-4 rounded"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <span className="text-xs text-muted-foreground truncate">
            {metadata.siteName || metadata.domain}
          </span>
          {metadata.type && metadata.type !== 'website' && (
            <span className="text-[10px] text-muted-foreground/70 capitalize px-1.5 py-0.5 bg-muted rounded">
              {metadata.type}
            </span>
          )}
        </div>

        {/* Title */}
        {metadata.title && (
          <p className="text-sm font-medium text-foreground leading-snug line-clamp-2">
            {metadata.title}
          </p>
        )}
        
        {/* Description */}
        {metadata.description && (
          <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {metadata.description}
          </p>
        )}
      </div>
    </div>
  );
});
RichPreviewCard.displayName = 'RichPreviewCard';

/**
 * Minimal inline link with rich hover preview.
 * Clean design, no glassmorphism.
 * Uses forwardRef to properly work with Radix UI primitives.
 */
export const InlineLink = forwardRef<HTMLAnchorElement, InlineLinkProps>(
  function InlineLink({ href, children, variant = 'default' }, ref) {
    const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [fetchAttempts, setFetchAttempts] = useState(0);

    const domain = getDomain(href);
    const isRawUrl = isUrlText(children, href);
    const isArtifact = variant === 'artifact';
    const youtubeId = extractYouTubeId(href);

    const fetchMetadata = useCallback(async (bypassCache = false) => {
      // Check cache first (unless bypassing)
      if (!bypassCache && metadataCache.has(href)) {
        const cached = metadataCache.get(href)!;
        // Only use cache if it has useful data
        if (cached.title || cached.description || cached.image) {
          setMetadata(cached);
          return;
        }
        // Remove stale cache entry
        metadataCache.delete(href);
      }

      // Don't retry too many times
      if (fetchAttempts >= 2) return;

      setIsLoading(true);
      setFetchAttempts(prev => prev + 1);
      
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
          
          // Only cache if we got useful data
          const hasUsefulData = !!(result.title || result.description || result.image);
          if (hasUsefulData) {
            metadataCache.set(href, result);
          }
          setMetadata(result);
        }
      } catch (err) {
        console.warn('Preview fetch failed:', err);
      } finally {
        setIsLoading(false);
      }
    }, [href, domain, fetchAttempts]);

    // Prefetch metadata for raw URLs on mount (non-blocking)
    useEffect(() => {
      if (isRawUrl && fetchAttempts === 0) {
        const timer = setTimeout(() => fetchMetadata(false), 100);
        return () => clearTimeout(timer);
      }
    }, [isRawUrl, fetchAttempts, fetchMetadata]);

    // Fetch on hover if we don't have metadata yet
    const handleMouseEnter = useCallback(() => {
      if (!metadata && fetchAttempts < 2) {
        fetchMetadata(fetchAttempts > 0); // Bypass cache on retry
      }
    }, [metadata, fetchAttempts, fetchMetadata]);

    return (
      <HoverCardPrimitive.Root openDelay={200} closeDelay={100}>
        <HoverCardPrimitive.Trigger asChild>
          <a
            ref={ref}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={handleMouseEnter}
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
              type={metadata?.type || null}
            >
              {children}
            </LinkChip>
          </a>
        </HoverCardPrimitive.Trigger>
        <HoverCardPrimitive.Portal>
          <HoverCardPrimitive.Content
            side="top"
            align="start"
            sideOffset={8}
            collisionPadding={16}
            className={cn(
              "z-[9999] rounded-xl overflow-hidden",
              "border border-border bg-popover shadow-lg",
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
      </HoverCardPrimitive.Root>
    );
  }
);