import { ReactNode, useState, useCallback, forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Loader2 } from 'lucide-react';
import * as HoverCardPrimitive from '@radix-ui/react-hover-card';
import { supabase } from '@/integrations/supabase/client';

interface InlineLinkProps {
  href: string;
  children: ReactNode;
  variant?: 'default' | 'artifact' | 'user';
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

// Cache for metadata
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

// Compact inline chip for raw URLs (neutral styling)
function UrlChip({ 
  domain, 
  favicon,
  variant,
  isVideo 
}: { 
  domain: string; 
  favicon: string | null;
  variant: 'default' | 'artifact' | 'user';
  isVideo: boolean;
}) {
  const [faviconError, setFaviconError] = useState(false);
  const faviconSrc = favicon || getFaviconUrl(domain);
  const isUser = variant === 'user';

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 align-baseline",
      "px-2 py-0.5 -my-0.5 rounded-lg",
      "transition-all duration-200 group",
      isUser ? [
        // User variant: subtle, fits dark user bubble
        "bg-foreground/[0.08] hover:bg-foreground/[0.15]",
        "border border-foreground/10 hover:border-foreground/20"
      ] : [
        // Default/artifact variant
        "bg-muted/40 hover:bg-muted/60",
        "border border-border/50 hover:border-border/80"
      ]
    )}>
      <span className={cn(
        "w-4 h-4 rounded shrink-0 overflow-hidden flex items-center justify-center",
        isUser ? "bg-foreground/10" : "bg-muted/50"
      )}>
        {!faviconError ? (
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
          <Play className={cn(
            "w-2.5 h-2.5 fill-current",
            isUser ? "text-foreground/60" : "text-muted-foreground"
          )} />
        ) : (
          <Globe className={cn(
            "w-2.5 h-2.5",
            isUser ? "text-foreground/60" : "text-muted-foreground"
          )} />
        )}
      </span>
      <span className={cn(
        "font-medium truncate max-w-[180px]",
        variant === 'artifact' ? "text-[12px]" : "text-[11px]",
        isUser 
          ? "text-foreground/80 group-hover:text-foreground" 
          : "text-foreground/70 group-hover:text-foreground/90"
      )}>
        {domain}
      </span>
      <ExternalLink className={cn(
        "w-2.5 h-2.5 shrink-0",
        isUser 
          ? "text-foreground/30 group-hover:text-foreground/50" 
          : "text-muted-foreground/50 group-hover:text-muted-foreground"
      )} />
    </span>
  );
}

// Polished chip for custom anchor text [Link Text](URL)
function AnchorChip({ 
  children,
  domain, 
  variant
}: { 
  children: ReactNode;
  domain: string; 
  variant: 'default' | 'artifact' | 'user';
}) {
  const [faviconError, setFaviconError] = useState(false);
  const faviconSrc = getFaviconUrl(domain);
  const isUser = variant === 'user';

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 align-baseline",
      "px-2 py-0.5 -my-0.5 rounded-lg",
      "transition-all duration-200 group",
      isUser ? [
        // User variant: clean accent that works in user bubble
        "bg-foreground/[0.1] hover:bg-foreground/[0.18]",
        "border border-foreground/15 hover:border-foreground/25"
      ] : [
        // Default/artifact: primary accent
        "bg-primary/[0.08] hover:bg-primary/[0.14]",
        "border border-primary/20 hover:border-primary/35"
      ]
    )}>
      <span className={cn(
        "w-4 h-4 rounded shrink-0 overflow-hidden flex items-center justify-center",
        isUser ? "bg-foreground/10" : "bg-primary/10"
      )}>
        {!faviconError ? (
          <img
            src={faviconSrc}
            alt=""
            className="w-3 h-3 object-contain"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFaviconError(true)}
          />
        ) : (
          <Globe className={cn(
            "w-2.5 h-2.5",
            isUser ? "text-foreground/60" : "text-primary/70"
          )} />
        )}
      </span>
      <span className={cn(
        "font-medium",
        variant === 'artifact' ? "text-[13px]" : "text-[12px]",
        isUser 
          ? "text-foreground/90 group-hover:text-foreground" 
          : "text-primary/90 group-hover:text-primary"
      )}>
        {children}
      </span>
      <ExternalLink className={cn(
        "w-3 h-3 shrink-0",
        isUser 
          ? "text-foreground/30 group-hover:text-foreground/50" 
          : "text-primary/40 group-hover:text-primary/60"
      )} />
    </span>
  );
}

// Progressive image component with blur-up loading
function ProgressiveImage({ 
  src, 
  alt = "",
  className,
  aspectRatio = "video"
}: { 
  src: string;
  alt?: string;
  className?: string;
  aspectRatio?: "video" | "og";
}) {
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'error'>('loading');
  
  // Generate low-quality placeholder URL (using smaller size parameter if URL supports it)
  const getLowResUrl = (url: string) => {
    // For YouTube thumbnails, use default (lower res) instead of maxresdefault
    if (url.includes('img.youtube.com')) {
      return url.replace('maxresdefault', 'default').replace('hqdefault', 'default').replace('mqdefault', 'default');
    }
    // For other images, just use as-is (browser will handle)
    return url;
  };

  const lowResSrc = getLowResUrl(src);

  return (
    <div className={cn(
      "relative overflow-hidden bg-muted/30",
      aspectRatio === "video" ? "aspect-video" : "aspect-[1.91/1]",
      className
    )}>
      {/* Low-res placeholder with blur */}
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
      
      {/* High-res image */}
      <img
        src={src}
        alt={alt}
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
      
      {/* Error state - show low-res as final */}
      {loadState === 'error' && (
        <img
          src={lowResSrc}
          alt={alt}
          className="absolute inset-0 w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}

// Rich hover preview card - with forwardRef for HoverCard compatibility
const RichPreviewCard = forwardRef<
  HTMLDivElement,
  { 
    metadata: LinkMetadata | null;
    isLoading: boolean;
    youtubeId: string | null;
  }
>(({ metadata, isLoading, youtubeId }, ref) => {
  const [imgError, setImgError] = useState(false);

  // YouTube special case
  if (youtubeId) {
    const thumbUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    return (
      <div ref={ref} className="w-[280px]">
        <div className="relative rounded-lg overflow-hidden">
          <ProgressiveImage src={thumbUrl} aspectRatio="video" />
          <div className="absolute inset-0 bg-gradient-to-t from-background/70 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-background/60 backdrop-blur-sm flex items-center justify-center">
              <Play className="w-4 h-4 text-foreground/90 fill-foreground/90 ml-0.5" />
            </div>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">YouTube Video</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div ref={ref} className="w-[260px] flex items-center gap-3 py-1">
        <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
        <span className="text-[12px] text-muted-foreground">Loading preview...</span>
      </div>
    );
  }

  if (!metadata) return <div ref={ref} />;

  const hasImage = metadata.image && !imgError;
  const isVideo = metadata.type === 'video';

  return (
    <div ref={ref} className="w-[300px]">
      {/* Image with progressive loading */}
      {hasImage && (
        <div className="relative rounded-lg overflow-hidden mb-3">
          <ProgressiveImage 
            src={metadata.image!} 
            aspectRatio={isVideo ? "video" : "og"}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent pointer-events-none" />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-background/60 backdrop-blur-sm flex items-center justify-center">
                <Play className="w-4 h-4 text-foreground/90 fill-foreground/90 ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Content */}
      {metadata.title && (
        <p className="text-[13px] font-medium text-foreground/90 leading-snug line-clamp-2">
          {metadata.title}
        </p>
      )}
      {metadata.description && (
        <p className="mt-1.5 text-[11.5px] text-muted-foreground line-clamp-2 leading-relaxed">
          {metadata.description}
        </p>
      )}
      <p className="mt-2 text-[10.5px] text-muted-foreground/80 truncate">
        {metadata.siteName || metadata.domain}
      </p>
    </div>
  );
});
RichPreviewCard.displayName = 'RichPreviewCard';

/**
 * Premium inline link with hover preview.
 * Both raw URLs and anchor text show compact chips inline with rich hover preview.
 */
export function InlineLink({ href, children, variant = 'default' }: InlineLinkProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);

  const domain = getDomain(href);
  const isRawUrl = isUrlText(children, href);
  const youtubeId = extractYouTubeId(href);

  const fetchMetadata = useCallback(async () => {
    if (hasFetched || youtubeId) return;
    
    // Check cache
    if (metadataCache.has(href)) {
      setMetadata(metadataCache.get(href)!);
      setHasFetched(true);
      return;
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
        metadataCache.set(href, result);
        setMetadata(result);
      }
    } catch (err) {
      console.warn('Preview fetch failed:', err);
    } finally {
      setIsLoading(false);
      setHasFetched(true);
    }
  }, [href, domain, hasFetched, youtubeId]);

  // Custom HoverCard content with portal for proper z-index and no scroll issues
  const HoverContent = (
    <HoverCardPrimitive.Portal>
      <HoverCardPrimitive.Content
        side="top"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        className={cn(
          "z-[9999] p-3 rounded-lg border border-border/60",
          "bg-popover/98 backdrop-blur-xl shadow-2xl",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          "data-[side=bottom]:slide-in-from-top-2",
          "data-[side=left]:slide-in-from-right-2",
          "data-[side=right]:slide-in-from-left-2",
          "data-[side=top]:slide-in-from-bottom-2"
        )}
      >
        <RichPreviewCard metadata={metadata} isLoading={isLoading} youtubeId={youtubeId} />
      </HoverCardPrimitive.Content>
    </HoverCardPrimitive.Portal>
  );

  // For custom anchor text [Link Text](URL), show polished chip with hover preview
  if (!isRawUrl) {
    return (
      <HoverCardPrimitive.Root openDelay={300} closeDelay={100}>
        <HoverCardPrimitive.Trigger asChild>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={fetchMetadata}
            className="no-underline"
          >
            <AnchorChip domain={domain} variant={variant}>
              {children}
            </AnchorChip>
          </a>
        </HoverCardPrimitive.Trigger>
        {HoverContent}
      </HoverCardPrimitive.Root>
    );
  }

  // For raw URLs, show compact chip with hover preview (same pattern, neutral styling)
  return (
    <HoverCardPrimitive.Root openDelay={300} closeDelay={100}>
      <HoverCardPrimitive.Trigger asChild>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onMouseEnter={fetchMetadata}
          className="no-underline"
        >
          <UrlChip 
            domain={domain} 
            favicon={metadata?.favicon || null}
            variant={variant}
            isVideo={!!youtubeId || metadata?.type === 'video'}
          />
        </a>
      </HoverCardPrimitive.Trigger>
      {HoverContent}
    </HoverCardPrimitive.Root>
  );
}
