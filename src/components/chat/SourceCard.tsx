import { useState, useEffect, useRef } from 'react';
import { Globe, ExternalLink, AlertCircle, FileText, Newspaper, BookOpen, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import type { Source } from '@/types/conversation';

interface SourceCardProps {
  source: Source;
  className?: string;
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

// Global cache with quality tracking
const metadataCache = new Map<string, { data: LinkMetadata; quality: 'full' | 'partial' | 'fallback'; fetchedAt: number }>();
const pendingFetches = new Map<string, Promise<LinkMetadata | null>>();

// Check if metadata has "useful" content
function hasUsefulMetadata(meta: LinkMetadata | null): boolean {
  if (!meta) return false;
  return !!(meta.title && meta.title.length > 2) || !!(meta.description && meta.description.length > 10) || !!meta.image;
}

// Get quality level of metadata
function getMetadataQuality(meta: LinkMetadata): 'full' | 'partial' | 'fallback' {
  const hasGoodTitle = meta.title && meta.title.length > 5 && meta.title !== meta.domain;
  const hasDescription = meta.description && meta.description.length > 20;
  const hasImage = !!meta.image;
  
  if (hasGoodTitle && (hasDescription || hasImage)) return 'full';
  if (hasGoodTitle || hasDescription) return 'partial';
  return 'fallback';
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getGoogleFavicon(domain: string): string {
  return `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(`https://${domain}`)}`;
}

// Determine icon based on source type
function getSourceTypeIcon(type: Source['type']) {
  switch (type) {
    case 'news': return <Newspaper className="w-3.5 h-3.5" strokeWidth={1.5} />;
    case 'academic': return <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />;
    case 'report': return <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />;
    case 'social': return <Building2 className="w-3.5 h-3.5" strokeWidth={1.5} />;
    default: return <Globe className="w-3.5 h-3.5" strokeWidth={1.5} />;
  }
}

/**
 * Rich source card with embedded preview.
 * Fetches and displays metadata (image, title, description) directly.
 * Handles edge cases: redirect URLs, missing metadata, slow responses.
 */
export function SourceCard({ source, className }: SourceCardProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [faviconError, setFaviconError] = useState(false);
  const [faviconLoaded, setFaviconLoaded] = useState(false);
  const lastGoodFavicon = useRef<string | null>(null);
  const fetchAttempt = useRef(0);

  const domain = getDomain(source.url);
  const googleFavicon = getGoogleFavicon(domain);

  useEffect(() => {
    let mounted = true;
    
    async function fetchMetadata() {
      const url = source.url;
      const cacheKey = url;
      
      // Check cache first
      const cached = metadataCache.get(cacheKey);
      if (cached) {
        // If we have good quality data, use it
        if (cached.quality !== 'fallback' || Date.now() - cached.fetchedAt > 60000) {
          if (mounted) {
            setMetadata(cached.data);
            setIsLoading(false);
          }
          // If fallback and stale, try again in background
          if (cached.quality === 'fallback' && Date.now() - cached.fetchedAt > 60000) {
            // Background refresh
            fetchFresh(url, cacheKey, true);
          }
          return;
        }
      }
      
      // Check pending fetches
      const pending = pendingFetches.get(cacheKey);
      if (pending) {
        const result = await pending;
        if (mounted && result) {
          setMetadata(result);
          setIsLoading(false);
        }
        return;
      }
      
      await fetchFresh(url, cacheKey, false);
    }
    
    async function fetchFresh(url: string, cacheKey: string, isBackground: boolean) {
      if (!isBackground) setIsLoading(true);
      
      const fetchPromise = (async () => {
        try {
          const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
            body: { url }
          });
          
          if (error) throw error;
          
          if (data?.success && data.data) {
            const meta = data.data as LinkMetadata;
            // Ensure we have a favicon
            if (!meta.favicon || meta.favicon.includes('google.com/s2/favicons')) {
              meta.favicon = getGoogleFavicon(meta.domain || domain);
            }
            return meta;
          }
          return null;
        } catch (err) {
          console.warn('Failed to fetch metadata for:', url, err);
          return null;
        }
      })();
      
      pendingFetches.set(cacheKey, fetchPromise);
      
      try {
        const result = await fetchPromise;
        
        if (result) {
          const quality = getMetadataQuality(result);
          metadataCache.set(cacheKey, { data: result, quality, fetchedAt: Date.now() });
          
          if (mounted) {
            setMetadata(result);
            setIsLoading(false);
          }
          return result;
        } else {
          // Create fallback metadata from source
          const fallback: LinkMetadata = {
            url: source.url,
            title: source.title || null,
            description: source.snippet || null,
            image: source.image || null,
            siteName: source.siteName || domain,
            favicon: source.favicon || googleFavicon,
            domain,
            type: 'website'
          };
          metadataCache.set(cacheKey, { data: fallback, quality: 'fallback', fetchedAt: Date.now() });
          
          if (mounted) {
            setMetadata(fallback);
            setIsLoading(false);
          }
          return fallback;
        }
      } finally {
        pendingFetches.delete(cacheKey);
      }
    }
    
    fetchMetadata();
    
    return () => { mounted = false; };
  }, [source.url, source.title, source.snippet, domain, googleFavicon, source.image, source.siteName, source.favicon]);

  // Track good favicon
  useEffect(() => {
    const fav = metadata?.favicon || source.favicon;
    if (fav && !fav.includes('google.com/s2/favicons')) {
      lastGoodFavicon.current = fav;
    }
  }, [metadata?.favicon, source.favicon]);

  const displayTitle = metadata?.title || source.title || source.siteName || domain;
  const displayDescription = metadata?.description || source.snippet;
  const displayImage = !imageError ? (metadata?.image || source.image) : null;
  const displaySiteName = metadata?.siteName || source.siteName || domain;
  const displayFavicon = faviconError 
    ? googleFavicon 
    : (metadata?.favicon || source.favicon || lastGoodFavicon.current || googleFavicon);

  const hasRichPreview = displayImage || (displayDescription && displayDescription.length > 20);

  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "block rounded-xl overflow-hidden",
        "bg-white/[0.02] hover:bg-white/[0.05]",
        "border border-white/[0.04] hover:border-white/[0.12]",
        "transition-all duration-200 group",
        className
      )}
    >
      {/* Image preview - only show if we have a valid image */}
      {displayImage && (
        <div className="relative w-full aspect-[2/1] bg-white/[0.02] overflow-hidden">
          <img
            src={displayImage}
            alt=""
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            onError={() => setImageError(true)}
            loading="lazy"
          />
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a]/80 via-transparent to-transparent" />
          
          {/* Source type badge */}
          <div className="absolute top-2 left-2">
            <div className={cn(
              "flex items-center gap-1.5 px-2 py-1 rounded-md",
              "bg-black/50 backdrop-blur-sm",
              "text-[10px] font-medium text-white/70"
            )}>
              {getSourceTypeIcon(source.type)}
              <span className="capitalize">{source.type}</span>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className={cn("p-3 sm:p-4", displayImage && "pt-3")}>
        {/* Header with favicon and site name */}
        <div className="flex items-center gap-2 mb-2">
          <div className="w-5 h-5 rounded flex items-center justify-center bg-white/[0.04] relative flex-shrink-0">
            {!faviconLoaded && (
              <Globe className="w-3 h-3 text-muted-foreground/40 absolute" strokeWidth={1.5} />
            )}
            <img
              src={displayFavicon}
              alt=""
              className={cn(
                "w-3.5 h-3.5 object-contain",
                !faviconLoaded && "opacity-0"
              )}
              onLoad={() => setFaviconLoaded(true)}
              onError={() => {
                if (!faviconError && displayFavicon !== googleFavicon) {
                  setFaviconError(true);
                }
              }}
              referrerPolicy="no-referrer"
            />
          </div>
          <span className="text-[11px] text-emerald-400/60 truncate flex-1">
            {displaySiteName}
          </span>
          {!displayImage && (
            <div className={cn(
              "flex items-center gap-1 px-1.5 py-0.5 rounded",
              "bg-white/[0.03] text-[9px] text-foreground/30"
            )}>
              {getSourceTypeIcon(source.type)}
            </div>
          )}
        </div>

        {/* Title */}
        <h4 className={cn(
          "text-[13px] font-medium text-foreground/85 group-hover:text-foreground",
          "transition-colors leading-snug",
          displayImage ? "line-clamp-2" : "line-clamp-2"
        )}>
          {isLoading ? (
            <span className="inline-block w-3/4 h-4 bg-white/[0.06] rounded animate-pulse" />
          ) : displayTitle}
        </h4>

        {/* Description - only show if we have meaningful content */}
        {!isLoading && displayDescription && displayDescription.length > 10 && (
          <p className="mt-1.5 text-[12px] text-foreground/40 line-clamp-2 leading-relaxed">
            {displayDescription}
          </p>
        )}

        {/* Loading skeleton for description */}
        {isLoading && (
          <div className="mt-2 space-y-1.5">
            <div className="w-full h-3 bg-white/[0.04] rounded animate-pulse" />
            <div className="w-2/3 h-3 bg-white/[0.04] rounded animate-pulse" />
          </div>
        )}

        {/* Footer with external link hint */}
        <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/[0.04]">
          <span className="text-[10px] text-foreground/25 truncate max-w-[70%]">
            {domain}
          </span>
          <ExternalLink 
            className="w-3.5 h-3.5 text-muted-foreground/20 group-hover:text-emerald-400/60 transition-colors" 
            strokeWidth={1.5} 
          />
        </div>
      </div>

      {/* No-metadata fallback indicator (subtle) */}
      {!isLoading && !hasRichPreview && (
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="p-1 rounded bg-white/[0.05]" title="Limited preview available">
            <AlertCircle className="w-3 h-3 text-foreground/20" strokeWidth={1.5} />
          </div>
        </div>
      )}
    </a>
  );
}
