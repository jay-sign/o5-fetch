import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Source } from '@/types/conversation';

interface SourceMetadata {
  title: string | null;
  favicon: string | null;
  siteName: string | null;
  description: string | null;
  image: string | null;
}

type CachedEntry = {
  data: SourceMetadata;
  fetchedAt: number;
  quality: 'rich' | 'partial' | 'fallback';
};

// Global cache shared across all hook instances
const metadataCache = new Map<string, CachedEntry>();
const pendingFetches = new Map<string, Promise<SourceMetadata | null>>();

// Revalidate fallback/partial data after a short period
const FALLBACK_REVALIDATE_MS = 30_000;
const PARTIAL_REVALIDATE_MS = 60_000;

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string, size: number = 64): string {
  const domainUrl = `https://${domain}`;
  return `https://www.google.com/s2/favicons?sz=${size}&domain_url=${encodeURIComponent(domainUrl)}`;
}

function isGoogleFavicon(url: string | null | undefined): boolean {
  return !!url && url.includes('google.com/s2/favicons');
}

function isGoodFavicon(url: string | null | undefined): boolean {
  return !!url && url.length > 0 && !isGoogleFavicon(url);
}

function pickBestFavicon(...candidates: Array<string | null | undefined>): string | null {
  const good = candidates.find((c) => isGoodFavicon(c));
  if (good) return good;
  return candidates.find((c) => !!c && c.length > 0) ?? null;
}

function getCached(url: string): CachedEntry | null {
  return metadataCache.get(url) ?? null;
}

function shouldRevalidate(entry: CachedEntry | null): boolean {
  if (!entry) return true;
  const age = Date.now() - entry.fetchedAt;
  if (entry.quality === 'fallback') return age > FALLBACK_REVALIDATE_MS;
  if (entry.quality === 'partial') return age > PARTIAL_REVALIDATE_MS;
  return false;
}

function computeQuality(meta: SourceMetadata): CachedEntry['quality'] {
  const hasTitle = !!meta.title;
  const hasDescription = !!meta.description;
  const hasGoodFavicon = isGoodFavicon(meta.favicon);
  
  if (hasTitle && hasDescription && hasGoodFavicon) return 'rich';
  if (hasTitle || hasDescription) return 'partial';
  return 'fallback';
}

function upsertCache(url: string, incoming: SourceMetadata, forceQuality?: CachedEntry['quality']) {
  const existing = metadataCache.get(url);

  const merged: SourceMetadata = {
    title: incoming.title ?? existing?.data.title ?? null,
    description: incoming.description ?? existing?.data.description ?? null,
    image: incoming.image ?? existing?.data.image ?? null,
    siteName: incoming.siteName ?? existing?.data.siteName ?? null,
    favicon: pickBestFavicon(existing?.data.favicon, incoming.favicon) ?? null,
  };

  const quality = forceQuality ?? computeQuality(merged);

  metadataCache.set(url, {
    data: merged,
    fetchedAt: Date.now(),
    quality,
  });
  
  return merged;
}

/**
 * Force fetch metadata for a URL, bypassing cache
 */
async function forceFetchMetadata(url: string): Promise<SourceMetadata | null> {
  try {
    const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
      body: { url },
    });

    if (!error && data?.success && data?.data) {
      const domain = data.data.domain || getDomain(url);
      const metadata: SourceMetadata = {
        title: data.data.title,
        favicon: data.data.favicon || getFaviconUrl(domain),
        siteName: data.data.siteName,
        description: data.data.description,
        image: data.data.image,
      };
      return metadata;
    }
  } catch (err) {
    console.warn('Failed to fetch source metadata:', url, err);
  }
  return null;
}

/**
 * Hook to fetch and cache metadata for sources.
 * Fetches the actual URL's metadata (title, description, favicon).
 * Forces fresh fetch when cached data is incomplete.
 */
export function useSourceMetadata(sources: Source[]): Source[] {
  const [enrichedSources, setEnrichedSources] = useState<Source[]>(sources);
  const fetchedUrls = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);

  const fetchMetadata = useCallback(async (url: string, forceRefresh = false): Promise<SourceMetadata | null> => {
    // Check cache (unless forcing refresh)
    if (!forceRefresh) {
      const cached = getCached(url);
      if (cached && !shouldRevalidate(cached)) {
        return cached.data;
      }
    }

    // Check if already fetching
    if (pendingFetches.has(url)) {
      return pendingFetches.get(url)!;
    }

    // Start fetch
    const fetchPromise = (async () => {
      try {
        const metadata = await forceFetchMetadata(url);
        
        if (metadata) {
          upsertCache(url, metadata);
          return metadata;
        }
      } finally {
        pendingFetches.delete(url);
      }
      
      // Return fallback with Google favicon
      const domain = getDomain(url);
      const fallback: SourceMetadata = {
        title: null,
        favicon: getFaviconUrl(domain),
        siteName: domain,
        description: null,
        image: null,
      };

      upsertCache(url, fallback, 'fallback');
      return fallback;
    })();

    pendingFetches.set(url, fetchPromise);
    return fetchPromise;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    
    if (sources.length === 0) {
      setEnrichedSources([]);
      return;
    }

    const enrichSources = async () => {
      const enriched = await Promise.all(
        sources.map(async (source) => {
          const domain = getDomain(source.url);
          const cached = getCached(source.url);
          
          // Determine if we need to fetch
          const needsFetch = !fetchedUrls.current.has(source.url) || shouldRevalidate(cached);
          
          if (needsFetch) {
            fetchedUrls.current.add(source.url);
            const metadata = await fetchMetadata(source.url, shouldRevalidate(cached));
            
            if (metadata && mountedRef.current) {
              return {
                ...source,
                favicon: pickBestFavicon(metadata.favicon, source.favicon, getFaviconUrl(domain)) ?? undefined,
                title: metadata.title || source.title,
                siteName: metadata.siteName || source.siteName,
                snippet: metadata.description || source.snippet,
                image: metadata.image || source.image,
              };
            }
          } else if (cached) {
            return {
              ...source,
              favicon: pickBestFavicon(cached.data.favicon, source.favicon, getFaviconUrl(domain)) ?? undefined,
              title: cached.data.title || source.title,
              siteName: cached.data.siteName || source.siteName,
              snippet: cached.data.description || source.snippet,
              image: cached.data.image || source.image,
            };
          }

          // Ensure stable favicon
          return {
            ...source,
            favicon: pickBestFavicon(source.favicon, getFaviconUrl(domain)) ?? undefined,
          };
        })
      );

      if (mountedRef.current) {
        setEnrichedSources(enriched);
      }
    };

    enrichSources();

    return () => {
      mountedRef.current = false;
    };
  }, [sources, fetchMetadata]);

  return enrichedSources;
}

/**
 * Preload metadata for a list of URLs without blocking.
 */
export function preloadSourceMetadata(urls: string[]) {
  urls.forEach(url => {
    const cached = getCached(url);
    if (!cached || shouldRevalidate(cached)) {
      if (!pendingFetches.has(url)) {
        const promise = forceFetchMetadata(url).then(meta => {
          if (meta) upsertCache(url, meta);
          pendingFetches.delete(url);
          return meta;
        });
        pendingFetches.set(url, promise);
      }
    }
  });
}

/**
 * Clear cache for specific URLs or all if none provided
 */
export function clearMetadataCache(urls?: string[]) {
  if (urls) {
    urls.forEach(url => metadataCache.delete(url));
  } else {
    metadataCache.clear();
  }
}

