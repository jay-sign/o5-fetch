/**
 * Google Search Proxy - Client-side wrapper that calls the secure edge function
 * 
 * This replaces direct API calls with proxied calls through our secure backend.
 * API keys are now stored server-side.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ============ Enums ============

export const SearchType = Object.freeze({
  WEB: null,
  IMAGE: 'image'
});

export const SafeSearch = Object.freeze({
  OFF: 'off',
  ACTIVE: 'active'
});

export const ImageSize = Object.freeze({
  ICON: 'icon',
  SMALL: 'small',
  MEDIUM: 'medium',
  LARGE: 'large',
  XLARGE: 'xlarge',
  XXLARGE: 'xxlarge',
  HUGE: 'huge'
});

export const ImageType = Object.freeze({
  CLIPART: 'clipart',
  FACE: 'face',
  LINEART: 'lineart',
  PHOTO: 'photo',
  ANIMATED: 'animated',
  STOCK: 'stock'
});

// ============ SearchResult Class ============

interface ImageMetadata {
  height?: number;
  width?: number;
  byteSize?: number;
  thumbnailLink?: string;
  thumbnailHeight?: number;
  thumbnailWidth?: number;
}

interface SearchResultParams {
  title: string;
  link: string;
  snippet: string;
  kind: string;
  thumbnailLink?: string | null;
  contextLink?: string | null;
  image?: ImageMetadata | null;
}

export class SearchResult {
  title: string;
  link: string;
  snippet: string;
  kind: string;
  thumbnailLink: string | null;
  contextLink: string | null;
  image: ImageMetadata | null;

  constructor({ title, link, snippet, kind, thumbnailLink = null, contextLink = null, image = null }: SearchResultParams) {
    this.title = title;
    this.link = link;
    this.snippet = snippet;
    this.kind = kind;
    this.thumbnailLink = thumbnailLink;
    this.contextLink = contextLink;
    this.image = image;
  }

  toString() {
    const truncatedTitle = this.title.length > 30
      ? this.title.substring(0, 30) + '...'
      : this.title;
    return `<Result: ${truncatedTitle}>`;
  }

  toJSON() {
    return {
      title: this.title,
      link: this.link,
      snippet: this.snippet,
      kind: this.kind,
      thumbnailLink: this.thumbnailLink,
      contextLink: this.contextLink,
      image: this.image,
    };
  }
}

// ============ GoogleSearch Proxy Class ============

interface WebSearchOptions {
  numResults?: number;
  startIndex?: number;
  language?: string;
  country?: string;
  dateRestrict?: string;
  siteSearch?: string;
  exactTerms?: string;
  excludeTerms?: string;
  safeSearch?: string;
  signal?: AbortSignal;
}

interface ImageSearchOptions {
  numResults?: number;
  startIndex?: number;
  imageSize?: string;
  imageType?: string;
  dominantColor?: string;
  safeSearch?: string;
  signal?: AbortSignal;
}

export class GoogleSearch {
  // No API key needed - it's server-side now
  constructor(_apiKey?: string, _searchEngineId?: string) {
    // Parameters ignored - kept for API compatibility
  }

  private async _makeRequest(type: 'web' | 'image', query: string, options: any = {}): Promise<SearchResult[]> {
    const { signal, ...restOptions } = options;
    
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/google-search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          type,
          query,
          options: restOptions,
        }),
        signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      return (data.results || []).map((r: any) => new SearchResult(r));
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw error;
      }
      console.error('[GoogleSearch Proxy] Error:', error);
      throw error;
    }
  }

  async webSearch(query: string, options: WebSearchOptions = {}): Promise<SearchResult[]> {
    return this._makeRequest('web', query, options);
  }

  async imageSearch(query: string, options: ImageSearchOptions = {}): Promise<SearchResult[]> {
    return this._makeRequest('image', query, options);
  }

  async newsSearch(query: string, options: WebSearchOptions = {}): Promise<SearchResult[]> {
    return this.webSearch(query, {
      ...options,
      siteSearch: undefined,
    });
  }

  async batchSearch(queries: string[], options: WebSearchOptions = {}): Promise<Map<string, SearchResult[]>> {
    const results = new Map<string, SearchResult[]>();

    const batchSize = 3;
    for (let i = 0; i < queries.length; i += batchSize) {
      const batch = queries.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(query => this.webSearch(query, options).catch(err => {
          console.warn(`Search failed for "${query}":`, err.message);
          return [];
        }))
      );

      batch.forEach((query, idx) => {
        results.set(query, batchResults[idx]);
      });
    }

    return results;
  }
}

// ============ Set on window for global access ============

if (typeof window !== 'undefined') {
  (window as any).GoogleSearch = GoogleSearch;
  (window as any).SearchResult = SearchResult;
  (window as any).SearchType = SearchType;
  (window as any).SafeSearch = SafeSearch;
  (window as any).ImageSize = ImageSize;
  (window as any).ImageType = ImageType;
}
