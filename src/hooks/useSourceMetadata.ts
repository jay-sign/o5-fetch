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
  quality: 'rich' | 'fallback';
};

// Global cache shared across all hook instances
const metadataCache = new Map<string, CachedEntry>();
const pendingFetches = new Map<string, Promise<SourceMetadata | null>>();

// If we only have fallback data, allow revalidation after a short period so
// a transient fetch failure doesn't permanently "lock in" the fallback.
const FALLBACK_REVALIDATE_MS = 60_000;

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string, size: number = 32): string {
  // domain_url is more reliable than domain for some edge cases
  const domainUrl = `https://${domain}`;
  return `https://www.google.com/s2/favicons?sz=${size}&domain_url=${encodeURIComponent(domainUrl)}`;
}

function isGoogleFavicon(url: string | null | undefined): boolean {
  return !!url && url.includes('google.com/s2/favicons');
}

function isGoodFavicon(url: string | null | undefined): boolean {
  return !!url && url.length > 0 && !isGoogleFavicon(url);
}

function pickBestFavicon(
  ...candidates: Array<string | null | undefined>
): string | null {
  const good = candidates.find((c) => isGoodFavicon(c));
  if (good) return good;
  return candidates.find((c) => !!c && c.length > 0) ?? null;
}

function getCached(url: string): CachedEntry | null {
  return metadataCache.get(url) ?? null;
}

function isStaleFallback(entry: CachedEntry | null): boolean {
  if (!entry) return false;
  if (entry.quality !== 'fallback') return false;
  return Date.now() - entry.fetchedAt > FALLBACK_REVALIDATE_MS;
}

function upsertCache(url: string, incoming: SourceMetadata, qualityHint?: CachedEntry['quality']) {
  const existing = metadataCache.get(url);

  const merged: SourceMetadata = {
    title: incoming.title ?? existing?.data.title ?? null,
    description: incoming.description ?? existing?.data.description ?? null,
    image: incoming.image ?? existing?.data.image ?? null,
    siteName: incoming.siteName ?? existing?.data.siteName ?? null,
    // Never downgrade a good favicon to the Google fallback.
    favicon: pickBestFavicon(existing?.data.favicon, incoming.favicon) ?? null,
  };

  const computedQuality: CachedEntry['quality'] =
    qualityHint ??
    (merged.title || merged.description || merged.image || isGoodFavicon(merged.favicon)
      ? 'rich'
      : 'fallback');

  metadataCache.set(url, {
    data: merged,
    fetchedAt: Date.now(),
    quality: computedQuality,
  });
}

/**
 * Hook to fetch and cache metadata for sources.
 * Automatically fetches missing metadata and updates sources with favicons/titles.
 */
export function useSourceMetadata(sources: Source[], forceRefresh = false): Source[] {
  const [enrichedSources, setEnrichedSources] = useState<Source[]>(sources);
  const fetchedUrls = useRef<Set<string>>(new Set());
  const refreshCounter = useRef(0);

  // Clear fetch tracking when force refresh is triggered
  useEffect(() => {
    if (forceRefresh) {
      refreshCounter.current += 1;
      fetchedUrls.current.clear();
      // Clear cache for these sources to force fresh fetch
      sources.forEach(s => {
        metadataCache.delete(s.url);
        pendingFetches.delete(s.url);
      });
    }
  }, [forceRefresh, sources]);

  const fetchMetadata = useCallback(async (url: string, bypassCache = false): Promise<SourceMetadata | null> => {
    // Check cache first (but don't let stale fallback lock us in)
    if (!bypassCache) {
      const cached = getCached(url);
      if (cached && !isStaleFallback(cached)) {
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
        const { data, error } = await supabase.functions.invoke('fetch-link-preview', {
          body: { url },
        });

        if (!error && data?.success && data?.data) {
          const metadata: SourceMetadata = {
            title: data.data.title,
            favicon: data.data.favicon || getFaviconUrl(data.data.domain || getDomain(url), 64),
            siteName: data.data.siteName,
            description: data.data.description,
            image: data.data.image,
          };

          // Cache, but never downgrade an existing better favicon
          upsertCache(url, metadata);
          return metadata;
        }
      } catch (err) {
        console.warn('Failed to fetch source metadata:', url, err);
      } finally {
        pendingFetches.delete(url);
      }
      
      // Return fallback with Google favicon
      const domain = getDomain(url);
      const fallback: SourceMetadata = {
        title: null,
        favicon: getFaviconUrl(domain, 64),
        siteName: domain,
        description: null,
        image: null,
      };

      // Mark fallback explicitly (so we can revalidate it later)
      upsertCache(url, fallback, 'fallback');
      return fallback;
    })();

    pendingFetches.set(url, fetchPromise);
    return fetchPromise;
  }, []);

  useEffect(() => {
    if (sources.length === 0) {
      setEnrichedSources([]);
      return;
    }

    // Start with current sources (may have some metadata already)
    let mounted = true;

    const enrichSources = async () => {
      const enriched = await Promise.all(
        sources.map(async (source) => {
          // Prime cache from any metadata already present on the source object.
          // This prevents a failed network fetch from overwriting a perfectly-good favicon.
          const domain = getDomain(source.url);
          const prime: SourceMetadata = {
            title: source.title ?? null,
            siteName: source.siteName ?? null,
            description: null,
            image: null,
            favicon: source.favicon ?? null,
          };
          if (prime.title || isGoodFavicon(prime.favicon)) {
            upsertCache(source.url, prime, 'rich');
          }

          const cachedNow = getCached(source.url);
          const shouldBypassCache = forceRefresh;

          // Skip if already fetched this session (unless force refreshing)
          if (!shouldBypassCache && fetchedUrls.current.has(source.url)) {
            // Still allow revalidation if we only have a stale fallback cached
            if (cachedNow && isStaleFallback(cachedNow)) {
              // fall through to fetch below
            } else if (cachedNow) {
              return {
                ...source,
                favicon:
                  pickBestFavicon(source.favicon, cachedNow.data.favicon, getFaviconUrl(domain, 32)) ??
                  undefined,
                title: cachedNow.data.title || source.title,
                siteName: cachedNow.data.siteName || source.siteName,
                description: cachedNow.data.description || undefined,
              };
            } else {
              return {
                ...source,
                favicon:
                  pickBestFavicon(source.favicon, getFaviconUrl(domain, 32)) ?? undefined,
              };
            }
          }

          // Check if source already has good favicon
          const hasGoodFavicon = source.favicon && 
            !source.favicon.includes('google.com/s2/favicons') &&
            source.favicon.length > 0;

          // Check cache (prefer existing good favicon over cached fallback)
          if (!shouldBypassCache && cachedNow && !isStaleFallback(cachedNow)) {
            fetchedUrls.current.add(source.url);
            return {
              ...source,
              favicon:
                pickBestFavicon(source.favicon, cachedNow.data.favicon, getFaviconUrl(domain, 32)) ??
                undefined,
              title: cachedNow.data.title || source.title,
              siteName: cachedNow.data.siteName || source.siteName,
              description: cachedNow.data.description || undefined,
            };
          }

          // Fetch metadata if missing important fields or force refreshing
          if (shouldBypassCache || !hasGoodFavicon || !source.title) {
            fetchedUrls.current.add(source.url);
            const metadata = await fetchMetadata(source.url, shouldBypassCache);
            if (metadata) {
              return {
                ...source,
                favicon:
                  pickBestFavicon(source.favicon, metadata.favicon, getFaviconUrl(domain, 32)) ??
                  undefined,
                title: metadata.title || source.title,
                siteName: metadata.siteName || source.siteName,
                description: metadata.description || undefined,
              };
            }
          }

          // Ensure we at least return a stable Google favicon instead of an empty/no-icon state
          return {
            ...source,
            favicon: pickBestFavicon(source.favicon, getFaviconUrl(domain, 32)) ?? undefined,
          };
        })
      );

      if (mounted) {
        setEnrichedSources(enriched);
      }
    };

    enrichSources();

    return () => {
      mounted = false;
    };
  }, [sources, fetchMetadata, forceRefresh]);

  return enrichedSources;
}

/**
 * Clear all cached metadata - useful for forcing fresh fetches
 */
export function clearMetadataCache() {
  metadataCache.clear();
  pendingFetches.clear();
}

/**
 * Preload metadata for a list of URLs without blocking.
 * Useful for prefetching when sources are known ahead of time.
 */
export function preloadSourceMetadata(urls: string[]) {
  urls.forEach(url => {
    if (!metadataCache.has(url) && !pendingFetches.has(url)) {
      // Fire and forget
      supabase.functions.invoke('fetch-link-preview', { body: { url } })
        .then(({ data, error }) => {
          if (!error && data?.success && data?.data) {
            upsertCache(url, {
              title: data.data.title,
              favicon: data.data.favicon || getFaviconUrl(data.data.domain || getDomain(url), 64),
              siteName: data.data.siteName,
              description: data.data.description,
              image: data.data.image,
            });
          }
        })
        .catch(() => {});
    }
  });
}
