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

// If we only have fallback/partial data, allow revalidation
const FALLBACK_REVALIDATE_MS = 30_000; // 30 seconds for partial/fallback
const RICH_TTL_MS = 5 * 60_000; // 5 minutes for rich data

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
  
  if (entry.quality === 'rich') {
    return age > RICH_TTL_MS;
  }
  return age > FALLBACK_REVALIDATE_MS;
}

function computeQuality(meta: SourceMetadata): CachedEntry['quality'] {
  // Rich = has real title AND (description OR image OR good favicon)
  if (meta.title && (meta.description || meta.image || isGoodFavicon(meta.favicon))) {
    return 'rich';
  }
  // Partial = has some data but missing key fields
  if (meta.title || meta.description || meta.image) {
    return 'partial';
  }
  return 'fallback';
}

function upsertCache(url: string, incoming: SourceMetadata, forceQuality?: CachedEntry['quality']) {
  const existing = metadataCache.get(url);

  const merged: SourceMetadata = {
    title: incoming.title || existing?.data.title || null,
    description: incoming.description || existing?.data.description || null,
    image: incoming.image || existing?.data.image || null,
    siteName: incoming.siteName || existing?.data.siteName || null,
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
 * Force-fetch metadata for a URL, bypassing cache
 */
async function forceFetchMetadata(url: string): Promise<SourceMetadata> {
  const domain = getDomain(url);
  
  try {
    // Add cache-busting param to signal we want fresh data
    const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
      body: { url, forceRefresh: true },
    });

    if (!error && data?.success && data?.data) {
      const metadata: SourceMetadata = {
        title: data.data.title,
        favicon: data.data.favicon || getFaviconUrl(domain),
        siteName: data.data.siteName,
        description: data.data.description,
        image: data.data.image,
      };

      return upsertCache(url, metadata);
    }
  } catch (err) {
    console.warn('Force fetch failed:', url, err);
  }

  // Return fallback
  const fallback: SourceMetadata = {
    title: null,
    favicon: getFaviconUrl(domain),
    siteName: domain,
    description: null,
    image: null,
  };
  upsertCache(url, fallback, 'fallback');
  return fallback;
}

/**
 * Hook to fetch and cache metadata for sources.
 * Automatically fetches missing metadata and updates sources with favicons/titles.
 */
export function useSourceMetadata(sources: Source[]): Source[] {
  const [enrichedSources, setEnrichedSources] = useState<Source[]>(sources);
  const fetchedUrls = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);

  const fetchMetadata = useCallback(async (url: string, force = false): Promise<SourceMetadata | null> => {
    const cached = getCached(url);
    
    // If we have rich data and not forcing, use cache
    if (!force && cached && cached.quality === 'rich' && !shouldRevalidate(cached)) {
      return cached.data;
    }

    // Check if already fetching
    if (!force && pendingFetches.has(url)) {
      return pendingFetches.get(url)!;
    }

    const domain = getDomain(url);

    // Start fetch
    const fetchPromise = (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
          body: { url },
        });

        if (!error && data?.success && data?.data) {
          const metadata: SourceMetadata = {
            title: data.data.title,
            favicon: data.data.favicon || getFaviconUrl(domain),
            siteName: data.data.siteName,
            description: data.data.description,
            image: data.data.image,
          };

          return upsertCache(url, metadata);
        }
      } catch (err) {
        console.warn('Failed to fetch source metadata:', url, err);
      } finally {
        pendingFetches.delete(url);
      }

      // Fallback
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
      // Process all sources in parallel
      const enriched = await Promise.all(
        sources.map(async (source) => {
          const domain = getDomain(source.url);
          const cached = getCached(source.url);

          // Prime cache with existing data
          if (source.title || isGoodFavicon(source.favicon)) {
            upsertCache(source.url, {
              title: source.title ?? null,
              siteName: source.siteName ?? null,
              description: source.snippet ?? null,
              image: null,
              favicon: source.favicon ?? null,
            });
          }

          // Determine if we need to fetch
          const needsFetch = 
            !cached || 
            cached.quality !== 'rich' ||
            shouldRevalidate(cached) ||
            !fetchedUrls.current.has(source.url);

          if (needsFetch) {
            fetchedUrls.current.add(source.url);
            const metadata = await fetchMetadata(source.url);
            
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
          }

          // Use cached or existing data
          const data = cached?.data;
          return {
            ...source,
            favicon: pickBestFavicon(data?.favicon, source.favicon, getFaviconUrl(domain)) ?? undefined,
            title: data?.title || source.title,
            siteName: data?.siteName || source.siteName,
            snippet: data?.description || source.snippet,
            image: data?.image || source.image,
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
      forceFetchMetadata(url).catch(() => {});
    }
  });
}

/**
 * Force refresh metadata for a specific URL
 */
export { forceFetchMetadata };
