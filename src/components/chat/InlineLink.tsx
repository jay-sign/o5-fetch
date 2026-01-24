import { ReactNode, useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Play, Loader2 } from 'lucide-react';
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

// Rich inline preview for raw URLs (shown directly, no hover needed)
function RichInlinePreview({ 
  href,
  domain, 
  isArtifact,
  youtubeId 
}: { 
  href: string;
  domain: string; 
  isArtifact: boolean;
  youtubeId: string | null;
}) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [faviconError, setFaviconError] = useState(false);

  useEffect(() => {
    // Check cache first
    if (metadataCache.has(href)) {
      setMetadata(metadataCache.get(href)!);
      return;
    }

    // Fetch metadata
    const fetchData = async () => {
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
      }
    };

    fetchData();
  }, [href, domain]);

  const faviconSrc = metadata?.favicon || getFaviconUrl(domain);
  const hasImage = metadata?.image && !imgError;
  const isVideo = !!youtubeId || metadata?.type === 'video';

  // YouTube special case - inline card
  if (youtubeId) {
    const thumbUrl = `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex flex-col gap-2 my-2 rounded-xl overflow-hidden",
          "bg-card/50 hover:bg-card/70 border border-border/50 hover:border-border/80",
          "transition-all duration-200 max-w-[320px] no-underline group"
        )}
      >
        <div className="relative aspect-video bg-muted/30 overflow-hidden">
          <img
            src={thumbUrl}
            alt=""
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-background/70 backdrop-blur-sm flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Play className="w-5 h-5 text-foreground fill-foreground ml-0.5" />
            </div>
          </div>
        </div>
        <div className="px-3 pb-3">
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded shrink-0 overflow-hidden bg-muted/30 flex items-center justify-center">
              <Play className="w-2.5 h-2.5 text-muted-foreground fill-muted-foreground" />
            </span>
            <span className="text-[11px] text-muted-foreground truncate">YouTube</span>
            <ExternalLink className="w-2.5 h-2.5 text-muted-foreground/50 shrink-0 ml-auto" />
          </div>
        </div>
      </a>
    );
  }

  // Regular rich inline card
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex rounded-xl overflow-hidden my-1.5",
        "bg-card/40 hover:bg-card/60 border border-border/40 hover:border-border/70",
        "transition-all duration-200 no-underline group",
        hasImage ? "flex-col max-w-[300px]" : "items-center gap-2.5 px-3 py-2"
      )}
    >
      {hasImage && (
        <div className={cn(
          "relative overflow-hidden bg-muted/20 shrink-0",
          isVideo ? "aspect-video" : "aspect-[2/1]"
        )}>
          <img
            src={metadata.image!}
            alt=""
            className={cn(
              "w-full h-full object-cover transition-all duration-300",
              imgLoaded ? "opacity-100 group-hover:scale-[1.02]" : "opacity-0"
            )}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/50 to-transparent" />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-background/60 backdrop-blur-sm flex items-center justify-center">
                <Play className="w-4 h-4 text-foreground/90 fill-foreground/90 ml-0.5" />
              </div>
            </div>
          )}
        </div>
      )}
      
      <div className={cn(hasImage && "px-3 py-2.5")}>
        {metadata?.title && (
          <p className={cn(
            "font-medium text-foreground/85 group-hover:text-foreground leading-snug line-clamp-2 transition-colors",
            isArtifact ? "text-[13px]" : "text-[12px]"
          )}>
            {metadata.title}
          </p>
        )}
        {metadata?.description && hasImage && (
          <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
            {metadata.description}
          </p>
        )}
        <div className={cn("flex items-center gap-2", metadata?.title && "mt-2")}>
          <span className="w-4 h-4 rounded shrink-0 overflow-hidden bg-muted/30 flex items-center justify-center">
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
              <Globe className="w-2.5 h-2.5 text-muted-foreground" />
            )}
          </span>
          <span className={cn(
            "text-muted-foreground truncate",
            isArtifact ? "text-[11px]" : "text-[10.5px]"
          )}>
            {metadata?.siteName || domain}
          </span>
          <ExternalLink className="w-2.5 h-2.5 text-muted-foreground/50 shrink-0 ml-auto" />
        </div>
      </div>
    </a>
  );
}

// Polished minimal chip for custom anchor text [Link Text](URL)
function AnchorChip({ 
  children,
  domain, 
  isArtifact
}: { 
  children: ReactNode;
  domain: string; 
  isArtifact: boolean;
}) {
  const [faviconError, setFaviconError] = useState(false);
  const faviconSrc = getFaviconUrl(domain);

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 align-baseline",
      "px-2 py-0.5 -my-0.5 rounded-lg",
      "bg-primary/[0.08] hover:bg-primary/[0.14]",
      "border border-primary/20 hover:border-primary/35",
      "transition-all duration-200 group cursor-pointer"
    )}>
      <span className="w-4 h-4 rounded shrink-0 overflow-hidden flex items-center justify-center bg-primary/10">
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
          <Globe className="w-2.5 h-2.5 text-primary/70" />
        )}
      </span>
      <span className={cn(
        "font-medium",
        isArtifact ? "text-[13px]" : "text-[12px]",
        "text-primary/90 group-hover:text-primary"
      )}>
        {children}
      </span>
      <ExternalLink className="w-3 h-3 text-primary/40 group-hover:text-primary/60 shrink-0" />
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
 * Shows minimal chip inline, expands to rich preview on hover.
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

  // For custom anchor text [Link Text](URL), show polished chip with hover preview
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
            <AnchorChip domain={domain} isArtifact={isArtifact}>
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

  // For raw URLs, show rich inline preview directly
  return (
    <RichInlinePreview 
      href={href}
      domain={domain} 
      isArtifact={isArtifact}
      youtubeId={youtubeId}
    />
  );
}
