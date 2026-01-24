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

// Global cache shared across all hook instances
const metadataCache = new Map<string, SourceMetadata>();
const pendingFetches = new Map<string, Promise<SourceMetadata | null>>();

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getFaviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
}

function isGoogleFavicon(favicon?: string | null) {
  return !!favicon && favicon.includes('google.com/s2/favicons');
}

function isGoodFavicon(favicon?: string | null) {
  return !!favicon && !isGoogleFavicon(favicon);
}

function pickFavicon(params: {
  current?: string | null;
  cached?: string | null;
  domain: string;
}) {
  const { current, cached, domain } = params;

  // Never downgrade a good favicon to a fallback.
  if (isGoodFavicon(current)) return current;

  // Prefer a good cached favicon over a fallback current.
  if (isGoodFavicon(cached)) return cached;

  // Otherwise keep what we already have, then fall back.
  return current || cached || getFaviconUrl(domain);
}

/**
 * Hook to fetch and cache metadata for sources.
 * Automatically fetches missing metadata and updates sources with favicons/titles.
 */
export function useSourceMetadata(sources: Source[]): Source[] {
  const [enrichedSources, setEnrichedSources] = useState<Source[]>(sources);
  const fetchedUrls = useRef<Set<string>>(new Set());

  const fetchMetadata = useCallback(async (url: string): Promise<SourceMetadata | null> => {
    // Check cache first
    if (metadataCache.has(url)) {
      return metadataCache.get(url)!;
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
            favicon: data.data.favicon || getFaviconUrl(data.data.domain || getDomain(url)),
            siteName: data.data.siteName,
            description: data.data.description,
            image: data.data.image,
          };
          
          // Only cache if we got useful data
          if (metadata.title || metadata.favicon) {
            metadataCache.set(url, metadata);
          }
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
        favicon: getFaviconUrl(domain),
        siteName: domain,
        description: null,
        image: null,
      };
      metadataCache.set(url, fallback);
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
          // Skip if already fetched this session
          if (fetchedUrls.current.has(source.url)) {
            // Still check cache for updates
            const cached = metadataCache.get(source.url);
            if (cached) {
              const domain = getDomain(source.url);
              return {
                ...source,
                favicon: pickFavicon({ current: source.favicon, cached: cached.favicon, domain }),
                title: cached.title || source.title,
                siteName: cached.siteName || source.siteName,
              };
            }
            return source;
          }

          // Check if source already has good favicon
          const hasGoodFavicon = source.favicon && 
            !source.favicon.includes('google.com/s2/favicons') &&
            source.favicon.length > 0;
          
          // Check cache
          const cached = metadataCache.get(source.url);
          if (cached) {
            fetchedUrls.current.add(source.url);
            const domain = getDomain(source.url);
            return {
              ...source,
              favicon: pickFavicon({ current: source.favicon, cached: cached.favicon, domain }),
              title: cached.title || source.title,
              siteName: cached.siteName || source.siteName,
            };
          }

          // Fetch metadata if missing important fields
          if (!hasGoodFavicon || !source.title) {
            fetchedUrls.current.add(source.url);
            const metadata = await fetchMetadata(source.url);
            if (metadata) {
              const domain = getDomain(source.url);
              return {
                ...source,
                favicon: pickFavicon({ current: source.favicon, cached: metadata.favicon, domain }),
                title: metadata.title || source.title,
                siteName: metadata.siteName || source.siteName,
              };
            }
          }

          return source;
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
  }, [sources, fetchMetadata]);

  return enrichedSources;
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
            metadataCache.set(url, {
              title: data.data.title,
              favicon: data.data.favicon || getFaviconUrl(data.data.domain || getDomain(url)),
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
