import { useState, useEffect, useRef, forwardRef } from 'react';
import { Globe, ExternalLink, CircleAlert, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import type { Source } from '@/types/conversation';

interface RichSourceCardProps {
  source: Source;
  className?: string;
}

interface SourceMeta {
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  domain: string;
  finalUrl?: string;
}

// Cache for fetched metadata
const metaCache = new Map<string, SourceMeta>();
const pendingFetches = new Map<string, Promise<SourceMeta>>();

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(`https://${domain}`)}`;
}

/**
 * Rich source preview card with image, title, description.
 * Automatically fetches and displays metadata with redirect resolution.
 */
export const RichSourceCard = forwardRef<HTMLAnchorElement, RichSourceCardProps>(
  function RichSourceCard({ source, className }, ref) {
  const [meta, setMeta] = useState<SourceMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [faviconLoaded, setFaviconLoaded] = useState(false);
  const [faviconError, setFaviconError] = useState(false);
  const mounted = useRef(true);

  const domain = getDomain(source.url);

  useEffect(() => {
    mounted.current = true;
    
    async function fetchMeta() {
      const url = source.url;
      
      // Check cache first
      if (metaCache.has(url)) {
        const cached = metaCache.get(url)!;
        // Only use cache if it has useful data
        if (cached.title || cached.description || cached.image) {
          setMeta(cached);
          setLoading(false);
          return;
        }
      }

      // Check pending fetches
      if (pendingFetches.has(url)) {
        try {
          const result = await pendingFetches.get(url)!;
          if (mounted.current) {
            setMeta(result);
            setLoading(false);
          }
        } catch {
          if (mounted.current) setLoading(false);
        }
        return;
      }

      // Create fetch promise
      const fetchPromise = (async (): Promise<SourceMeta> => {
        try {
          const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
            body: { url, resolveRedirects: true }
          });

          if (error) throw error;

          if (data?.success && data?.data) {
            const result: SourceMeta = {
              title: data.data.title,
              description: data.data.description,
              image: data.data.image,
              siteName: data.data.siteName,
              favicon: data.data.favicon || getFaviconUrl(data.data.domain || domain),
              domain: data.data.domain || domain,
              finalUrl: data.data.finalUrl,
            };
            metaCache.set(url, result);
            return result;
          }
        } catch (e) {
          console.warn('Failed to fetch source meta:', e);
        }

        // Fallback
        const fallback: SourceMeta = {
          title: source.title || null,
          description: source.snippet || null,
          image: null,
          siteName: source.siteName || domain,
          favicon: getFaviconUrl(domain),
          domain,
        };
        metaCache.set(url, fallback);
        return fallback;
      })();

      pendingFetches.set(url, fetchPromise);

      try {
        const result = await fetchPromise;
        if (mounted.current) {
          setMeta(result);
          setLoading(false);
        }
      } catch {
        if (mounted.current) setLoading(false);
      } finally {
        pendingFetches.delete(url);
      }
    }

    fetchMeta();

    return () => {
      mounted.current = false;
    };
  }, [source.url, source.title, source.snippet, source.siteName, domain]);

  const displayTitle = meta?.title || source.title || source.siteName || domain;
  const displayDescription = meta?.description || source.snippet;
  const displayImage = meta?.image;
  const displayFavicon = meta?.favicon || getFaviconUrl(domain);
  const displaySiteName = meta?.siteName || source.siteName || domain;
  const hasImage = displayImage && !imgError;
  const hasUsefulMeta = meta?.title || meta?.description;

  return (
    <a
      ref={ref}
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-xl overflow-hidden group",
        "bg-white/[0.02] hover:bg-white/[0.04]",
        "border border-white/[0.05] hover:border-white/[0.1]",
        "transition-all duration-200",
        className
      )}
    >
      {/* Image preview area */}
      {loading ? (
        <div className="aspect-[16/9] bg-white/[0.02] flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-muted-foreground/30 animate-spin" />
        </div>
      ) : hasImage ? (
        <div className="aspect-[16/9] bg-white/[0.02] relative overflow-hidden">
          {!imgLoaded && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/[0.02]">
              <div className="w-8 h-8 rounded-lg bg-white/[0.04] flex items-center justify-center">
                <Globe className="w-4 h-4 text-muted-foreground/30" />
              </div>
            </div>
          )}
          <img
            src={displayImage}
            alt=""
            className={cn(
              "w-full h-full object-cover",
              "group-hover:scale-[1.02] transition-transform duration-300",
              !imgLoaded && "opacity-0"
            )}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            referrerPolicy="no-referrer"
            loading="lazy"
          />
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      ) : (
        <div className="aspect-[16/9] bg-white/[0.02] flex items-center justify-center relative">
          {/* Fallback: show large favicon or domain initial */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-xl bg-white/[0.04] flex items-center justify-center relative">
              {!faviconLoaded && (
                <Globe className="w-6 h-6 text-muted-foreground/30 absolute" />
              )}
              <img
                src={displayFavicon}
                alt=""
                className={cn(
                  "w-8 h-8 object-contain",
                  !faviconLoaded && "opacity-0"
                )}
                onLoad={() => setFaviconLoaded(true)}
                onError={() => setFaviconError(true)}
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="text-[10px] text-muted-foreground/40 uppercase tracking-wider">
              {displaySiteName}
            </span>
          </div>
          {/* Warning indicator if no useful meta */}
          {!hasUsefulMeta && !loading && (
            <div className="absolute top-2 right-2">
              <div className="p-1 rounded bg-amber-500/10" title="Limited preview available">
                <CircleAlert className="w-3 h-3 text-amber-400/50" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="p-3 sm:p-4 space-y-2">
        {/* Title */}
        <div className="flex items-start gap-2">
          <div className="w-5 h-5 rounded flex items-center justify-center bg-white/[0.04] flex-shrink-0 relative mt-0.5">
            {!faviconLoaded && !hasImage && (
              <Globe className="w-3 h-3 text-muted-foreground/40 absolute" />
            )}
            <img
              src={displayFavicon}
              alt=""
              className={cn(
                "w-3.5 h-3.5 object-contain",
                !faviconLoaded && "opacity-0"
              )}
              onLoad={() => setFaviconLoaded(true)}
              onError={() => setFaviconError(true)}
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-[13px] font-medium text-foreground/80 group-hover:text-foreground line-clamp-2 leading-snug transition-colors">
              {displayTitle}
            </h4>
            <p className="text-[11px] text-emerald-400/50 mt-0.5 truncate">
              {displaySiteName}
            </p>
          </div>
          <ExternalLink className="w-4 h-4 text-muted-foreground/20 group-hover:text-emerald-400/60 transition-colors flex-shrink-0" strokeWidth={1.5} />
        </div>

        {/* Description */}
        {displayDescription && (
          <p className="text-[12px] text-foreground/40 line-clamp-2 leading-relaxed">
            {displayDescription}
          </p>
        )}
      </div>
    </a>
  );
});

RichSourceCard.displayName = 'RichSourceCard';
