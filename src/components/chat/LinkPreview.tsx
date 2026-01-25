import { forwardRef, useCallback, useEffect, useMemo, useState, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ExternalLink, Globe, Image as ImageIcon, Loader2, Play } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { InlineLink } from './InlineLink';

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

function getFaviconFallback(domain: string) {
  // Google S2 is fast and reliable; keep this as a fallback only.
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
}

function resolveAspect(type: LinkMetadata['type']) {
  return type === 'video' ? 'aspect-video' : 'aspect-[1.91/1]';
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
        "block rounded-2xl overflow-hidden group",
        "bg-card/55 border border-border/55",
        "hover:bg-card/70 hover:border-border transition-colors duration-200",
        variant === 'compact' ? "max-w-[260px]" : "max-w-[300px]"
      )}
    >
      {/* Thumbnail */}
      <div className={cn(
        "relative bg-muted/20",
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
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
        />
        {/* Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-background/20 to-transparent" />
        {/* Play button */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(
            "rounded-full flex items-center justify-center",
            "bg-background/60 backdrop-blur-md ring-1 ring-border/60",
            "group-hover:bg-background/70 group-hover:scale-[1.04]",
            "transition-all duration-300 ease-out",
            variant === 'compact' ? "w-10 h-10" : "w-12 h-12"
          )}>
            <Play className={cn(
              "text-foreground/90 fill-foreground/90 ml-0.5",
              variant === 'compact' ? "w-4 h-4" : "w-5 h-5"
            )} />
          </div>
        </div>
      </div>
      
      {/* Footer */}
      <div className="px-3 py-2.5 flex items-center gap-2.5 bg-card/50">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-muted/30 border border-border/50 shrink-0">
          <Play className="w-2.5 h-2.5 text-foreground/70 fill-foreground/70 ml-px" />
        </div>
        <span className="text-[11px] text-muted-foreground font-medium">YouTube</span>
      </div>
    </a>
  );
}


function Favicon({ src, domain }: { src: string | null; domain: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = src || getFaviconFallback(domain);

  return (
    <div className="w-9 h-9 rounded-xl bg-muted/25 border border-border/50 flex items-center justify-center shrink-0 overflow-hidden">
      {!failed ? (
        <img
          src={resolved}
          alt=""
          className="w-5 h-5 object-contain"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <Globe className="w-4 h-4 text-muted-foreground" />
      )}
    </div>
  );
}

function LinkCard({ metadata, variant }: { metadata: LinkMetadata; variant: LinkPreviewProps['variant'] }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const hasImage = Boolean(metadata.image) && !imgError;
  const isVideo = metadata.type === 'video';
  const title = metadata.title || metadata.siteName || metadata.domain;

  return (
    <a
      href={metadata.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-2xl overflow-hidden group",
        "bg-card/55 border border-border/55",
        "hover:bg-card/70 hover:border-border transition-colors duration-200",
        variant === 'compact' ? "max-w-[320px]" : "max-w-[420px]"
      )}
    >
      {/* Media */}
      {hasImage && (
        <div className={cn("relative overflow-hidden bg-muted/20", resolveAspect(metadata.type))}>
          {!imgLoaded && (
            <div className="absolute inset-0 flex items-center justify-center">
              <ImageIcon className="w-6 h-6 text-muted-foreground/40" />
            </div>
          )}
          <img
            src={metadata.image!}
            alt=""
            className={cn(
              "w-full h-full object-cover",
              "transition-transform duration-500 group-hover:scale-[1.02]",
              imgLoaded ? "opacity-100" : "opacity-0"
            )}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-background/15 to-transparent" />
          {isVideo && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className={cn(
                "w-12 h-12 rounded-full",
                "bg-background/60 backdrop-blur-md ring-1 ring-border/60",
                "flex items-center justify-center",
                "transition-transform duration-300 group-hover:scale-[1.05]"
              )}>
                <Play className="w-5 h-5 ml-0.5 text-foreground/90 fill-foreground/90" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Body */}
      <div className={cn("flex items-start gap-3", variant === 'compact' ? "px-3 py-2.5" : "px-4 py-3.5")}>
        <Favicon src={metadata.favicon} domain={metadata.domain} />

        <div className="min-w-0 flex-1">
          <p className={cn(
            "font-medium text-foreground/90 leading-snug",
            variant === 'compact' ? "text-[12.5px] line-clamp-2" : "text-[13.5px] line-clamp-2"
          )}>
            {title}
          </p>

          {metadata.description && (
            <p className={cn(
              "mt-1 text-muted-foreground/90 line-clamp-2",
              variant === 'compact' ? "text-[10.5px]" : "text-[11.5px]"
            )}>
              {metadata.description}
            </p>
          )}

          <p className={cn(
            "mt-1 truncate text-muted-foreground",
            variant === 'compact' ? "text-[10px]" : "text-[11px]"
          )}>
            {metadata.siteName || metadata.domain} · {metadata.domain}
          </p>
        </div>

        <ExternalLink className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0 mt-1" />
      </div>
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

export const LinkPreview = forwardRef<HTMLDivElement, LinkPreviewProps>(function LinkPreview(
  { url, className, variant = 'default' },
  ref
) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [_error, setError] = useState(false);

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
        const domain = data.data.domain || getDomain(url);
        const hydrated: LinkMetadata = {
          ...data.data,
          domain,
          favicon: data.data.favicon || getFaviconFallback(domain),
        };
        metadataCache.set(url, hydrated);
        setMetadata(hydrated);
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
        favicon: getFaviconFallback(domain),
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
      <div ref={ref} className={className}>
        <YouTubePreview videoId={youtubeId} url={url} variant={variant} />
      </div>
    );
  }

  // Loading state
  if (loading) {
    return (
      <div ref={ref} className={className}>
        <LinkPreviewSkeleton variant={variant} />
      </div>
    );
  }

  // Render based on metadata richness
  if (metadata) {
    return (
      <div ref={ref} className={className}>
        <LinkCard metadata={metadata} variant={variant} />
      </div>
    );
  }

  return null;
});

// Parse message content and extract URLs
// Check if a string looks like code (method calls, property chains, etc.)
function looksLikeCode(text: string): boolean {
  // Method calls: something.method() or obj.prop.method()
  if (/\w+\.\w+\([^)]*\)/.test(text)) return true;
  
  // Property chains with many dots (3+ segments typical of code): self.agent.project.data
  if ((text.match(/\./g) || []).length >= 2 && /^[a-z_]\w*(\.[a-z_]\w*)+$/i.test(text)) return true;
  
  // Starts with self., this., or common code prefixes
  if (/^(self|this|super|const|let|var|function|class|import|export)\./i.test(text)) return true;
  
  // Contains parentheses (function calls)
  if (/\(.*\)/.test(text)) return true;
  
  // Contains brackets (array access)
  if (/\[.*\]/.test(text)) return true;
  
  // Contains operators common in code
  if (/[=+\-*/<>!&|]/.test(text)) return true;
  
  // Contains underscores (common in code, rare in domains)
  if (/_/.test(text)) return true;
  
  return false;
}

// List of common valid TLDs to reduce false positives
const COMMON_TLDS = new Set([
  'com', 'org', 'net', 'edu', 'gov', 'io', 'co', 'dev', 'app', 'ai',
  'me', 'us', 'uk', 'ca', 'de', 'fr', 'jp', 'cn', 'ru', 'br', 'in',
  'xyz', 'info', 'biz', 'tech', 'online', 'site', 'blog', 'cloud'
]);

export function extractUrls(text: string): string[] {
  if (!text) return [];

  // Capture a few common formats:
  // 1) full urls: https://...
  // 2) www urls:  www.example.com/...
  // 3) bare domains: example.com/path (but we'll filter more strictly)
  const patterns: RegExp[] = [
    /https?:\/\/[\w\-._~:/?#\[\]@!$&'()*+,;=%]+/gi,
    /\bwww\.[\w\-._~:/?#\[\]@!$&'()*+,;=%]+/gi,
    /\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(?:\/[\w\-._~:/?#\[\]@!$&'()*+,;=%]*)?/g,
  ];

  const candidates: string[] = [];
  for (const re of patterns) {
    const matches = text.match(re);
    if (matches?.length) candidates.push(...matches);
  }

  const cleaned: string[] = [];
  for (const raw of candidates) {
    let u = raw.trim();

    // Skip if it looks like code
    if (looksLikeCode(u)) continue;

    // Trim surrounding markdown/autolink wrappers.
    u = u.replace(/^[<([{]+/, '').replace(/[>\])}]+$/, '');

    // Remove common trailing punctuation.
    // e.g. "https://a.com)." -> "https://a.com"
    while (/[.,;:!?]+$/.test(u)) u = u.replace(/[.,;:!?]+$/, '');
    while (/[)\]}]+$/.test(u) && !u.includes('(')) u = u.replace(/[)\]}]+$/, '');

    // For bare domains (no scheme), verify it has a valid TLD
    const hasScheme = /^(https?:\/\/|www\.)/i.test(u);
    if (!hasScheme) {
      const parts = u.split('.');
      const tld = parts[parts.length - 1]?.split('/')[0]?.toLowerCase();
      if (!tld || !COMMON_TLDS.has(tld)) continue;
    }

    // Normalize scheme.
    if (u.startsWith('www.')) u = `https://${u}`;
    if (!/^https?:\/\//i.test(u)) u = `https://${u}`;

    try {
      const parsed = new URL(u);
      // Skip mailto and other schemes (shouldn't happen after normalization, but safe)
      if (!['http:', 'https:'].includes(parsed.protocol)) continue;
      cleaned.push(parsed.toString());
    } catch {
      // ignore
    }
  }

  // Deduplicate while preserving order.
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of cleaned) {
    if (seen.has(u)) continue;
    seen.add(u);
    out.push(u);
  }
  return out;
}

export function LinkPreviewsList({
  urls,
  variant = 'default',
  className,
  initialCount,
  maxCount = 10,
}: {
  urls: string[];
  variant?: LinkPreviewProps['variant'];
  className?: string;
  initialCount?: number;
  maxCount?: number;
}) {
  const [expanded, setExpanded] = useState(false);

  const startCount = initialCount ?? (variant === 'compact' ? 3 : 5);
  const safeUrls = urls.slice(0, maxCount);
  const visible = expanded ? safeUrls : safeUrls.slice(0, startCount);
  const hiddenCount = Math.max(0, safeUrls.length - visible.length);

  if (!urls.length) return null;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {visible.map((url, idx) => (
        <LinkPreview key={`${url}-${idx}`} url={url} variant={variant} />
      ))}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={cn(
            'text-left text-[12px] font-medium',
            'text-muted-foreground hover:text-foreground transition-colors',
            'px-1'
          )}
        >
          {expanded ? 'Show fewer link previews' : `Show ${hiddenCount} more link preview${hiddenCount === 1 ? '' : 's'}`}
        </button>
      )}
    </div>
  );
}

// Component to render message with inline link chips (hover to preview)
interface MessageWithLinksProps {
  content: string;
  className?: string;
  variant?: 'default' | 'compact';
}

/**
 * Renders plain text content with URLs replaced by inline link chips.
 * Each chip shows a hover preview on mouseover.
 */
export function MessageWithLinks({ content, className, variant = 'default' }: MessageWithLinksProps) {
  const segments = useMemo(() => {
    if (!content) return [];

    // Pattern to find URLs in text
    const urlPattern = /https?:\/\/[\w\-._~:/?#\[\]@!$&'()*+,;=%]+|\bwww\.[\w\-._~:/?#\[\]@!$&'()*+,;=%]+/gi;
    
    const result: Array<{ type: 'text' | 'url'; value: string }> = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = urlPattern.exec(content)) !== null) {
      // Add text before the URL
      if (match.index > lastIndex) {
        result.push({ type: 'text', value: content.slice(lastIndex, match.index) });
      }

      // Clean and normalize the URL
      let url = match[0].trim();
      while (/[.,;:!?)]+$/.test(url)) url = url.replace(/[.,;:!?)]+$/, '');
      if (url.startsWith('www.')) url = `https://${url}`;

      result.push({ type: 'url', value: url });
      lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < content.length) {
      result.push({ type: 'text', value: content.slice(lastIndex) });
    }

    return result;
  }, [content]);

  // If no URLs found, render as plain text
  const hasUrls = segments.some(s => s.type === 'url');
  if (!hasUrls) {
    return (
      <p className={cn("whitespace-pre-wrap break-words", className)}>
        {content}
      </p>
    );
  }

  return (
    <p className={cn("whitespace-pre-wrap break-words", className)}>
      {segments.map((segment, idx) => {
        if (segment.type === 'text') {
          return <span key={idx}>{segment.value}</span>;
        }
        return (
          <InlineLink 
            key={idx} 
            href={segment.value}
            variant={variant === 'compact' ? 'default' : 'artifact'}
          >
            {segment.value}
          </InlineLink>
        );
      })}
    </p>
  );
}
