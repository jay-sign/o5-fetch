/**
 * Google Custom Search API Wrapper
 * Provides web search and image search capabilities for RAG
 */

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

// ============ GoogleSearch Class ============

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
  static BASE_URL = 'https://customsearch.googleapis.com/customsearch/v1';

  private apiKey: string;
  private searchEngineId: string;

  constructor(apiKey?: string, searchEngineId?: string) {
    this.apiKey = apiKey || import.meta.env.VITE_GOOGLE_SEARCH_API_KEY || '';
    this.searchEngineId = searchEngineId || import.meta.env.VITE_GOOGLE_SEARCH_CX || '';
  }

  /**
   * Internal helper to handle the raw request with retry logic.
   */
  private async _makeRequest(params: Record<string, any>, signal?: AbortSignal, retryCount = 0): Promise<any> {
    const MAX_RETRIES = 2;
    const BASE_DELAY = 1000;

    params.key = this.apiKey;
    params.cx = this.searchEngineId;

    const queryString = new URLSearchParams(params).toString();
    const url = `${GoogleSearch.BASE_URL}?${queryString}`;

    try {
      const fetchOptions: RequestInit = signal ? { signal } : {};
      const response = await fetch(url, fetchOptions);

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('PermissionError: Invalid API Key or Quota Exceeded.');
        } else if (response.status === 400) {
          throw new Error('ValueError: Invalid search parameters.');
        } else if (response.status === 429) {
          if (retryCount < MAX_RETRIES) {
            const delay = BASE_DELAY * Math.pow(2, retryCount);
            console.log(`[GoogleSearch] Rate limited, retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`);
            await this._sleep(delay);
            return this._makeRequest(params, signal, retryCount + 1);
          }
          throw new Error('RateLimitError: Search quota exceeded. Results may be limited.');
        }
        throw new Error(`HTTPError: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw error;
      }
      if (error.message?.includes('fetch') && retryCount < MAX_RETRIES) {
        const delay = BASE_DELAY * Math.pow(2, retryCount);
        console.log(`[GoogleSearch] Network error, retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`);
        await this._sleep(delay);
        return this._makeRequest(params, signal, retryCount + 1);
      }
      if (error.message?.includes('fetch')) {
        throw new Error('ConnectionError: Failed to connect to Google API.');
      }
      throw error;
    }
  }

  private _sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private _parseResults(data: any): SearchResult[] {
    const items = data.items || [];
    return items.map((item: any) => {
      const image = item.image || null;
      return new SearchResult({
        title: item.title || '',
        link: item.link || '',
        snippet: item.snippet || '',
        kind: item.kind || 'customsearch#result',
        thumbnailLink: image?.thumbnailLink || item.pagemap?.cse_thumbnail?.[0]?.src || null,
        contextLink: image?.contextLink || null,
        image: image ? {
          height: image.height,
          width: image.width,
          byteSize: image.byteSize,
          thumbnailLink: image.thumbnailLink,
          thumbnailHeight: image.thumbnailHeight,
          thumbnailWidth: image.thumbnailWidth,
        } : null,
      });
    });
  }

  async webSearch(query: string, options: WebSearchOptions = {}): Promise<SearchResult[]> {
    const {
      numResults = 10,
      startIndex = 1,
      language,
      country,
      dateRestrict,
      siteSearch,
      exactTerms,
      excludeTerms,
      safeSearch = SafeSearch.OFF,
      signal,
    } = options;

    const params: Record<string, any> = {
      q: query,
      num: Math.min(Math.max(numResults, 1), 10),
      start: startIndex,
      safe: safeSearch,
    };

    if (language) params.lr = `lang_${language}`;
    if (country) params.cr = `country${country.toUpperCase()}`;
    if (dateRestrict) params.dateRestrict = dateRestrict;
    if (siteSearch) params.siteSearch = siteSearch;
    if (exactTerms) params.exactTerms = exactTerms;
    if (excludeTerms) params.excludeTerms = excludeTerms;

    const data = await this._makeRequest(params, signal);
    return this._parseResults(data);
  }

  async imageSearch(query: string, options: ImageSearchOptions = {}): Promise<SearchResult[]> {
    const {
      numResults = 10,
      startIndex = 1,
      imageSize,
      imageType,
      dominantColor,
      safeSearch = SafeSearch.OFF,
      signal,
    } = options;

    const params: Record<string, any> = {
      q: query,
      searchType: 'image',
      num: Math.min(Math.max(numResults, 1), 10),
      start: startIndex,
      safe: safeSearch,
    };

    if (imageSize) params.imgSize = imageSize;
    if (imageType) params.imgType = imageType;
    if (dominantColor) params.imgDominantColor = dominantColor;

    const data = await this._makeRequest(params, signal);
    return this._parseResults(data);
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
