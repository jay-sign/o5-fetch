import { ReactNode, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Loader2, FileText, ShoppingBag, Newspaper } from 'lucide-react';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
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

// Cache for metadata
const metadataCache = new Map<string, LinkMetadata>();

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getShortDomain(domain: string): string {
  // Remove common TLDs for cleaner display
  const parts = domain.split('.');
  if (parts.length >= 2) {
    return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  }
  return domain;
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

// Detect link type from domain
function getLinkType(domain: string): 'video' | 'article' | 'product' | 'website' {
  const videoSites = ['youtube.com', 'youtu.be', 'vimeo.com', 'twitch.tv', 'dailymotion.com'];
  const newsSites = ['medium.com', 'substack.com', 'nytimes.com', 'theguardian.com', 'bbc.com', 'cnn.com', 'reuters.com', 'bloomberg.com', 'techcrunch.com', 'wired.com', 'theverge.com', 'arstechnica.com'];
  const shopSites = ['amazon.com', 'ebay.com', 'etsy.com', 'shopify.com', 'aliexpress.com'];
  
  if (videoSites.some(s => domain.includes(s))) return 'video';
  if (newsSites.some(s => domain.includes(s))) return 'article';
  if (shopSites.some(s => domain.includes(s))) return 'product';
  return 'website';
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

// Enhanced inline chip for raw URLs
function UrlChip({ 
  domain, 
  favicon,
  title,
  isArtifact,
  linkType 
}: { 
  domain: string; 
  favicon: string | null;
  title: string | null;
  isArtifact: boolean;
  linkType: 'video' | 'article' | 'product' | 'website';
}) {
  const [faviconError, setFaviconError] = useState(false);
  const faviconSrc = favicon || getFaviconUrl(domain);
  const shortDomain = getShortDomain(domain);
  
  // Show title if available and short enough, otherwise domain
  const displayText = title && title.length <= 50 ? title : shortDomain;
  const showFullDomain = !title || title.length > 50;

  const TypeIcon = linkType === 'video' ? Play 
    : linkType === 'article' ? Newspaper
    : linkType === 'product' ? ShoppingBag
    : FileText;

  return (
    <span className={cn(
      "inline-flex items-center gap-2 align-baseline",
      "px-2.5 py-1 -my-0.5 rounded-xl",
      "bg-gradient-to-r from-muted/50 to-muted/30",
      "hover:from-muted/70 hover:to-muted/50",
      "border border-border/60 hover:border-border",
      "shadow-sm hover:shadow",
      "transition-all duration-200 group"
    )}>
      {/* Favicon with type indicator */}
      <span className="relative w-5 h-5 rounded-md shrink-0 overflow-hidden flex items-center justify-center bg-background/80 border border-border/40">
        {!faviconError ? (
          <img
            src={faviconSrc}
            alt=""
            className="w-4 h-4 object-contain"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFaviconError(true)}
          />
        ) : (
          <TypeIcon className={cn(
            "w-3 h-3",
            linkType === 'video' ? "text-red-500/80 fill-red-500/80" : "text-muted-foreground"
          )} />
        )}
      </span>
      
      {/* Content */}
      <span className="flex flex-col min-w-0">
        <span className={cn(
          "font-medium truncate leading-tight",
          isArtifact ? "text-[12.5px] max-w-[200px]" : "text-[11.5px] max-w-[180px]",
          "text-foreground/80 group-hover:text-foreground"
        )}>
          {displayText}
        </span>
        {!showFullDomain && (
          <span className="text-[9.5px] text-muted-foreground/70 truncate max-w-[180px]">
            {domain}
          </span>
        )}
      </span>
      
      <ExternalLink className="w-3 h-3 text-muted-foreground/40 group-hover:text-muted-foreground/70 shrink-0 ml-auto" />
    </span>
  );
}

// Premium chip for custom anchor text [Link Text](URL)
function AnchorChip({ 
  children,
  domain, 
  siteName,
  isArtifact
}: { 
  children: ReactNode;
  domain: string;
  siteName: string | null;
  isArtifact: boolean;
}) {
  const [faviconError, setFaviconError] = useState(false);
  const faviconSrc = getFaviconUrl(domain);
  const displaySource = siteName || getShortDomain(domain);

  return (
    <span className={cn(
      "inline-flex items-center gap-2 align-baseline",
      "pl-2 pr-2.5 py-1 -my-0.5 rounded-xl",
      "bg-gradient-to-r from-primary/[0.12] to-primary/[0.06]",
      "hover:from-primary/[0.18] hover:to-primary/[0.10]",
      "border border-primary/25 hover:border-primary/40",
      "shadow-sm shadow-primary/5 hover:shadow-md hover:shadow-primary/10",
      "transition-all duration-200 group"
    )}>
      {/* Favicon */}
      <span className="w-5 h-5 rounded-md shrink-0 overflow-hidden flex items-center justify-center bg-primary/10 border border-primary/20">
        {!faviconError ? (
          <img
            src={faviconSrc}
            alt=""
            className="w-4 h-4 object-contain"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFaviconError(true)}
          />
        ) : (
          <Globe className="w-3 h-3 text-primary/60" />
        )}
      </span>
      
      {/* Content */}
      <span className="flex flex-col min-w-0">
        <span className={cn(
          "font-semibold leading-tight",
          isArtifact ? "text-[13px]" : "text-[12px]",
          "text-primary/90 group-hover:text-primary"
        )}>
          {children}
        </span>
        <span className="text-[9.5px] text-primary/50 group-hover:text-primary/60 truncate max-w-[160px]">
          {displaySource}
        </span>
      </span>
      
      <ExternalLink className="w-3 h-3 text-primary/30 group-hover:text-primary/50 shrink-0 ml-auto" />
    </span>
  );
}

// Rich hover preview card
function RichPreviewCard({ 
  metadata, 
  isLoading,
  youtubeId 
}: { 
  metadata: LinkMetadata | null;
  isLoading: boolean;
  youtubeId: string | null;
}) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  // YouTube special case
  if (youtubeId) {
    const thumbUrl = `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;
    return (
      <div className="w-[280px]">
        <div className="relative aspect-video bg-muted/30 rounded-lg overflow-hidden">
          <img
            src={thumbUrl}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
          />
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
      <div className="w-[260px] flex items-center gap-3 py-1">
        <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
        <span className="text-[12px] text-muted-foreground">Loading preview...</span>
      </div>
    );
  }

  if (!metadata) return null;

  const hasImage = metadata.image && !imgError;
  const isVideo = metadata.type === 'video';

  return (
    <div className="w-[300px]">
      {/* Image */}
      {hasImage && (
        <div className={cn(
          "relative overflow-hidden rounded-lg mb-3 bg-muted/20",
          isVideo ? "aspect-video" : "aspect-[1.91/1]"
        )}>
          <img
            src={metadata.image!}
            alt=""
            className={cn(
              "w-full h-full object-cover transition-opacity",
              imgLoaded ? "opacity-100" : "opacity-0"
            )}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent" />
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
}

/**
 * Premium inline link with hover preview.
 * Both raw URLs and anchor text show enhanced chips inline with rich hover preview.
 */
export function InlineLink({ href, children, variant = 'default' }: InlineLinkProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);

  const domain = getDomain(href);
  const isRawUrl = isUrlText(children, href);
  const isArtifact = variant === 'artifact';
  const youtubeId = extractYouTubeId(href);
  const linkType = getLinkType(domain);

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

  // For custom anchor text [Link Text](URL), show premium chip with source
  if (!isRawUrl) {
    return (
      <HoverCard openDelay={300} closeDelay={100}>
        <HoverCardTrigger asChild>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={fetchMetadata}
            className="no-underline"
          >
            <AnchorChip 
              domain={domain} 
              siteName={metadata?.siteName || null}
              isArtifact={isArtifact}
            >
              {children}
            </AnchorChip>
          </a>
        </HoverCardTrigger>
        <HoverCardContent 
          side="top" 
          align="start" 
          className="p-3 border-border/60 bg-popover/95 backdrop-blur-lg shadow-xl"
          sideOffset={8}
        >
          <RichPreviewCard metadata={metadata} isLoading={isLoading} youtubeId={youtubeId} />
        </HoverCardContent>
      </HoverCard>
    );
  }

  // For raw URLs, show enhanced chip with title when available
  return (
    <HoverCard openDelay={300} closeDelay={100}>
      <HoverCardTrigger asChild>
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
            title={metadata?.title || null}
            isArtifact={isArtifact}
            linkType={youtubeId ? 'video' : (metadata?.type || linkType)}
          />
        </a>
      </HoverCardTrigger>
      <HoverCardContent 
        side="top" 
        align="start" 
        className="p-3 border-border/60 bg-popover/95 backdrop-blur-lg shadow-xl"
        sideOffset={8}
      >
        <RichPreviewCard metadata={metadata} isLoading={isLoading} youtubeId={youtubeId} />
      </HoverCardContent>
    </HoverCard>
  );
}
