import { ReactNode, useCallback, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Github, Globe, Linkedin, Loader2, Music2, Play, ShoppingBag, Text, Twitter, Video } from 'lucide-react';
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
const errorCooldownCache = new Map<string, number>();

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

function getFaviconUrlAlt(domain: string) {
  // Alternate provider. Some domains fail on Google S2.
  return `https://icons.duckduckgo.com/ip3/${domain}.ico`;
}

type Platform =
  | 'youtube'
  | 'github'
  | 'twitter'
  | 'linkedin'
  | 'spotify'
  | 'video'
  | 'article'
  | 'product'
  | 'website';

function detectPlatform(domain: string, href: string, typeHint?: LinkMetadata['type']): Platform {
  const d = domain.toLowerCase();
  const u = href.toLowerCase();

  if (d.includes('youtube.com') || d.includes('youtu.be') || u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  if (d.includes('github.com')) return 'github';
  if (d.includes('twitter.com') || d.includes('x.com')) return 'twitter';
  if (d.includes('linkedin.com')) return 'linkedin';
  if (d.includes('spotify.com')) return 'spotify';

  if (typeHint === 'video') return 'video';
  if (typeHint === 'article') return 'article';
  if (typeHint === 'product') return 'product';
  return 'website';
}

function platformLabel(p: Platform) {
  switch (p) {
    case 'youtube':
      return 'YouTube';
    case 'github':
      return 'GitHub';
    case 'twitter':
      return 'X';
    case 'linkedin':
      return 'LinkedIn';
    case 'spotify':
      return 'Spotify';
    case 'video':
      return 'Video';
    case 'article':
      return 'Article';
    case 'product':
      return 'Product';
    default:
      return 'Link';
  }
}

function PlatformIcon({ platform }: { platform: Platform }) {
  const cls = 'w-3.5 h-3.5 text-foreground/70';
  switch (platform) {
    case 'youtube':
      return <Play className={cn(cls, 'fill-foreground/70 ml-0.5')} />;
    case 'github':
      return <Github className={cls} />;
    case 'twitter':
      return <Twitter className={cls} />;
    case 'linkedin':
      return <Linkedin className={cls} />;
    case 'spotify':
      return <Music2 className={cls} />;
    case 'video':
      return <Video className={cls} />;
    case 'article':
      return <Text className={cls} />;
    case 'product':
      return <ShoppingBag className={cls} />;
    default:
      return <Globe className={cls} />;
  }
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

// Premium minimal inline chip
function MinimalChip({ 
  domain, 
  favicon, 
  isArtifact,
  platform
}: { 
  domain: string; 
  favicon: string | null;
  isArtifact: boolean;
  platform: Platform;
}) {
  const [faviconError, setFaviconError] = useState(false);
  const [faviconLoaded, setFaviconLoaded] = useState(false);
  const [faviconSrc, setFaviconSrc] = useState(() => favicon || getFaviconUrl(domain));

  // Get a nice shortened domain for display
  const displayDomain = domain.length > 24 ? domain.slice(0, 22) + '…' : domain;

  return (
    <span className={cn(
      // Layout
      "inline-flex items-center gap-2 align-baseline",
      "pl-1.5 pr-2.5 py-1 -my-0.5",
      // Shape & background
      "rounded-full",
      "bg-gradient-to-r from-muted/50 to-muted/30",
      "hover:from-muted/70 hover:to-muted/50",
      // Border with subtle glow
      "ring-1 ring-inset ring-border/50",
      "hover:ring-border/80",
      // Shadow for depth
      "shadow-sm shadow-black/5",
      "hover:shadow-md hover:shadow-black/10",
      // Interaction
      "transition-all duration-200 ease-out",
      "cursor-pointer group"
    )}>
      {/* Icon container - always visible */}
      <span className={cn(
        "w-5 h-5 rounded-full shrink-0",
        "flex items-center justify-center",
        "bg-background/80 ring-1 ring-border/40",
        "shadow-sm",
        "overflow-hidden relative"
      )}>
        {/* Always-visible fallback icon until favicon loads */}
        {(!faviconLoaded || faviconError) && (
          <span className="absolute inset-0 flex items-center justify-center">
            <PlatformIcon platform={platform} />
          </span>
        )}

        {!faviconError && (
          <img
            src={faviconSrc}
            alt=""
            className={cn(
              "w-3.5 h-3.5 object-contain",
              "transition-opacity duration-200",
              faviconLoaded ? "opacity-100" : "opacity-0"
            )}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setFaviconLoaded(true)}
            onError={() => {
              // Try alternate favicon provider once
              if (faviconSrc.includes('google.com/s2/favicons')) {
                setFaviconSrc(getFaviconUrlAlt(domain));
                return;
              }
              setFaviconError(true);
            }}
          />
        )}
      </span>

      {/* Domain text */}
      <span className={cn(
        "font-medium tracking-tight",
        isArtifact ? "text-[13px]" : "text-[12px]",
        "text-foreground/75 group-hover:text-foreground/95",
        "transition-colors duration-150"
      )}>
        {displayDomain}
      </span>

      <span className={cn(
        "ml-0.5",
        "text-[10px] font-medium",
        "text-muted-foreground/60 group-hover:text-muted-foreground",
        "transition-colors duration-150",
        "hidden sm:inline"
      )}>
        {platformLabel(platform)}
      </span>

      {/* External link indicator */}
      <ExternalLink className={cn(
        "w-3 h-3 shrink-0",
        "text-muted-foreground/40 group-hover:text-muted-foreground/70",
        "transition-colors duration-150"
      )} />
    </span>
  );
}

// Rich hover preview card
function RichPreviewCard({ 
  metadata, 
  isLoading,
  youtubeId,
  href,
  domain,
  platform,
  status
}: { 
  metadata: LinkMetadata | null;
  isLoading: boolean;
  youtubeId: string | null;
  href: string;
  domain: string;
  platform: Platform;
  status: 'idle' | 'loading' | 'success' | 'error';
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

  if (!metadata) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "block w-[300px]",
          "rounded-xl p-3",
          "bg-card/50 border border-border/60",
          "hover:bg-card/70 hover:border-border transition-colors"
        )}
      >
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-muted/30 border border-border/50 flex items-center justify-center">
            <PlatformIcon platform={platform} />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-foreground/90 truncate">{domain}</p>
            <p className="text-[11px] text-muted-foreground">
              {status === 'error' ? 'Preview unavailable (open link)' : 'Open link'}
            </p>
          </div>
          <ExternalLink className="w-4 h-4 text-muted-foreground/60 ml-auto" />
        </div>
      </a>
    );
  }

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
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const domain = getDomain(href);
  const isRawUrl = isUrlText(children, href);
  const isArtifact = variant === 'artifact';
  const youtubeId = extractYouTubeId(href);

  const platform = useMemo(() => {
    return detectPlatform(domain, href, metadata?.type);
  }, [domain, href, metadata?.type]);

  const fetchMetadata = useCallback(async () => {
    if (youtubeId) return;

    // If we already have a success, no need to refetch.
    if (status === 'success' || status === 'loading') return;

    // Cooldown for repeated errors
    const until = errorCooldownCache.get(href);
    if (status === 'error' && until && Date.now() < until) return;
    
    // Check cache
    if (metadataCache.has(href)) {
      setMetadata(metadataCache.get(href)!);
      setStatus('success');
      return;
    }

    setStatus('loading');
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
        setStatus('success');
      } else {
        setStatus('error');
        errorCooldownCache.set(href, Date.now() + 10_000);
      }
    } catch (err) {
      console.warn('Preview fetch failed:', err);
      setStatus('error');
      errorCooldownCache.set(href, Date.now() + 10_000);
    } finally {
      // noop
    }
  }, [href, domain, status, youtubeId]);

  // For custom anchor text, show elegant text link with small domain badge
  if (!isRawUrl) {
    return (
      <HoverCard openDelay={300} closeDelay={100}>
        <HoverCardTrigger asChild>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onPointerEnter={fetchMetadata}
            onFocus={fetchMetadata}
            className={cn(
              "inline-flex items-center gap-1.5",
              "transition-all duration-150 group/link"
            )}
          >
            {/* Link text with animated underline */}
            <span className={cn(
              "relative",
              isArtifact ? "text-[16px]" : "text-inherit",
              "text-foreground/90 group-hover/link:text-foreground",
              // Animated underline
              "after:absolute after:left-0 after:bottom-0",
              "after:w-full after:h-[1.5px]",
              "after:bg-gradient-to-r after:from-foreground/30 after:to-foreground/10",
              "group-hover/link:after:from-foreground/50 group-hover/link:after:to-foreground/30",
              "after:transition-all after:duration-200"
            )}>
              {children}
            </span>
            
            {/* Domain badge */}
            <span className={cn(
              "inline-flex items-center gap-1",
              "px-1.5 py-0.5 rounded-md",
              "bg-muted/40 group-hover/link:bg-muted/60",
              "ring-1 ring-inset ring-border/30 group-hover/link:ring-border/50",
              "transition-all duration-150"
            )}>
              <Globe className="w-2.5 h-2.5 text-muted-foreground/60" />
              <span className="text-[10px] font-medium text-muted-foreground/70 group-hover/link:text-muted-foreground">
                {domain.length > 16 ? domain.slice(0, 14) + '…' : domain}
              </span>
            </span>
          </a>
        </HoverCardTrigger>
        <HoverCardContent 
          side="top" 
          align="start" 
          className="p-3 border-border/60 bg-popover/95 backdrop-blur-lg shadow-xl"
          sideOffset={8}
        >
          <RichPreviewCard
            metadata={metadata}
            isLoading={status === 'loading'}
            youtubeId={youtubeId}
            href={href}
            domain={domain}
            platform={platform}
            status={status}
          />
        </HoverCardContent>
      </HoverCard>
    );
  }

  // For raw URLs, show minimal chip with hover preview
  return (
    <HoverCard openDelay={300} closeDelay={100}>
      <HoverCardTrigger asChild>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onPointerEnter={fetchMetadata}
          onFocus={fetchMetadata}
          className="no-underline"
        >
          <MinimalChip 
            domain={domain} 
            favicon={metadata?.favicon || null}
            isArtifact={isArtifact}
            platform={platform}
          />
        </a>
      </HoverCardTrigger>
      <HoverCardContent 
        side="top" 
        align="start" 
        className="p-3 border-border/60 bg-popover/95 backdrop-blur-lg shadow-xl"
        sideOffset={8}
      >
        <RichPreviewCard
          metadata={metadata}
          isLoading={status === 'loading'}
          youtubeId={youtubeId}
          href={href}
          domain={domain}
          platform={platform}
          status={status}
        />
      </HoverCardContent>
    </HoverCard>
  );
}
