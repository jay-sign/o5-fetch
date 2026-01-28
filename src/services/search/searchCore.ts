/**
 * Google Search Core - TypeScript wrapper for GoogleSearch
 * 
 * Provides typed interface to the GoogleSearch class (from src/lib/googleSearch.ts)
 * for use in the research pipeline. Enables both web search and image search for comprehensive RAG.
 */

// ============ Types ============

export interface SearchResultData {
  title: string;
  link: string;
  snippet: string;
  kind: string;
  thumbnailLink: string | null;
  contextLink: string | null;
  image: ImageMetadata | null;
}

export interface ImageMetadata {
  height: number;
  width: number;
  byteSize: number;
  thumbnailLink: string;
  thumbnailHeight: number;
  thumbnailWidth: number;
}

export interface WebSearchOptions {
  numResults?: number;
  startIndex?: number;
  language?: string;
  country?: string;
  dateRestrict?: string; // 'd1' = past day, 'w1' = week, 'm1' = month
  siteSearch?: string;
  exactTerms?: string;
  excludeTerms?: string;
  safeSearch?: 'off' | 'active';
  signal?: AbortSignal;
}

export interface ImageSearchOptions {
  numResults?: number;
  startIndex?: number;
  imageSize?: 'icon' | 'small' | 'medium' | 'large' | 'xlarge' | 'xxlarge' | 'huge';
  imageType?: 'clipart' | 'face' | 'lineart' | 'photo' | 'animated' | 'stock';
  dominantColor?: string;
  safeSearch?: 'off' | 'active';
  signal?: AbortSignal;
}

export interface EnrichedSource {
  id: string;
  url: string;
  title: string;
  snippet: string;
  siteName: string;
  type: 'article' | 'academic' | 'news' | 'report' | 'social' | 'image' | 'other';
  thumbnail?: string;
  image?: ImageMetadata;
  timestamp: number;
  relevanceScore?: number;
}

// ============ Interface matching googleSearch.js ============

interface ISearchResult {
  title: string;
  link: string;
  snippet: string;
  kind: string;
  thumbnailLink: string | null;
  contextLink: string | null;
  image: ImageMetadata | null;
  toJSON(): SearchResultData;
}

interface IGoogleSearch {
  webSearch(query: string, options?: WebSearchOptions): Promise<ISearchResult[]>;
  imageSearch(query: string, options?: ImageSearchOptions): Promise<ISearchResult[]>;
  batchSearch(queries: string[], options?: WebSearchOptions): Promise<Map<string, ISearchResult[]>>;
}

interface GoogleSearchConstructor {
  new(apiKey?: string, searchEngineId?: string): IGoogleSearch;
}

// ============ Global Window Extension ============

declare global {
  interface Window {
    GoogleSearch: GoogleSearchConstructor;
    SearchResult: any;
    SearchType: { WEB: null; IMAGE: 'image' };
    SafeSearch: { OFF: 'off'; ACTIVE: 'active' };
    ImageSize: Record<string, string>;
    ImageType: Record<string, string>;
  }
}

// ============ Search Service Class ============

export class SearchService {
  private client: IGoogleSearch | null = null;
  private isInitialized = false;
  
  /**
   * Initialize the search service
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) return true;
    
    if (typeof window === 'undefined' || !window.GoogleSearch) {
      console.warn('[SearchService] GoogleSearch not loaded. Ensure src/lib/googleSearch.ts is imported in main.tsx.');
      return false;
    }
    
    try {
      this.client = new window.GoogleSearch();
      this.isInitialized = true;
      console.log('[SearchService] Initialized successfully');
      return true;
    } catch (error) {
      console.error('[SearchService] Initialization failed:', error);
      return false;
    }
  }
  
  /**
   * Check if service is available
   */
  isAvailable(): boolean {
    return typeof window !== 'undefined' && !!window.GoogleSearch;
  }
  
  /**
   * Check if an error is a rate limit error
   */
  private isRateLimitError(error: unknown): boolean {
    const msg = error instanceof Error ? error.message : String(error);
    return msg.includes('RateLimit') || msg.includes('429') || msg.includes('quota');
  }

  /**
   * Notify about rate limit (only once per session)
   */
  private rateLimitNotified = false;
  private notifyRateLimit(): void {
    if (this.rateLimitNotified) return;
    this.rateLimitNotified = true;
    
    // Dispatch custom event for UI to handle
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('search-rate-limited', {
        detail: { message: 'Search quota reached. Using cached results.' }
      }));
    }
  }

  /**
   * Perform web search with retry
   */
  async webSearch(query: string, options?: WebSearchOptions): Promise<EnrichedSource[]> {
    if (!this.client) {
      await this.initialize();
    }
    
    if (!this.client) {
      console.warn('[SearchService] Client not initialized');
      return [];
    }
    
    // Try with 1 retry for transient failures
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const results = await this.client.webSearch(query, options);
        return results.map(result => this.toEnrichedSource(result, 'article'));
      } catch (error) {
        if (this.isRateLimitError(error)) {
          console.warn('[SearchService] Rate limit reached, continuing with available sources');
          this.notifyRateLimit();
          return [];
        }
        
        if (attempt === 0) {
          console.warn('[SearchService] Web search failed, retrying in 500ms...');
          await new Promise(r => setTimeout(r, 500));
          continue;
        }
        
        console.error('[SearchService] Web search failed after retry:', error);
        return [];
      }
    }
    
    return [];
  }
  
  /**
   * Perform image search
   */
  async imageSearch(query: string, options?: ImageSearchOptions): Promise<EnrichedSource[]> {
    if (!this.client) {
      await this.initialize();
    }
    
    if (!this.client) {
      console.warn('[SearchService] Client not initialized');
      return [];
    }
    
    try {
      const results = await this.client.imageSearch(query, options);
      return results.map(result => this.toEnrichedSource(result, 'image'));
    } catch (error) {
      if (this.isRateLimitError(error)) {
        console.warn('[SearchService] Image search rate limited, skipping');
        this.notifyRateLimit();
      } else {
        console.error('[SearchService] Image search failed:', error);
      }
      return [];
    }
  }
  
  /**
   * Perform batch search with multiple queries
   */
  async batchSearch(queries: string[], options?: WebSearchOptions): Promise<Map<string, EnrichedSource[]>> {
    if (!this.client) {
      await this.initialize();
    }
    
    if (!this.client) {
      return new Map();
    }
    
    try {
      const rawResults = await this.client.batchSearch(queries, options);
      const enrichedResults = new Map<string, EnrichedSource[]>();
      
      rawResults.forEach((results, query) => {
        enrichedResults.set(query, results.map(r => this.toEnrichedSource(r, 'article')));
      });
      
      return enrichedResults;
    } catch (error) {
      console.error('[SearchService] Batch search failed:', error);
      return new Map();
    }
  }
  
  /**
   * Combined search - web + images for comprehensive RAG
   */
  async comprehensiveSearch(
    query: string, 
    options?: { 
      webResults?: number; 
      imageResults?: number;
      dateRestrict?: string;
    }
  ): Promise<{ web: EnrichedSource[]; images: EnrichedSource[] }> {
    const { webResults = 10, imageResults = 5, dateRestrict } = options || {};
    
    const [web, images] = await Promise.all([
      this.webSearch(query, { numResults: webResults, dateRestrict }),
      this.imageSearch(query, { numResults: imageResults }),
    ]);
    
    return { web, images };
  }
  
  /**
   * Convert raw search result to enriched source
   */
  private toEnrichedSource(result: ISearchResult, defaultType: EnrichedSource['type']): EnrichedSource {
    const url = result.link;
    const domain = this.extractDomain(url);
    const type = result.image ? 'image' : this.guessSourceType(url, defaultType);
    
    return {
      id: crypto.randomUUID(),
      url,
      title: result.title,
      snippet: result.snippet,
      siteName: domain,
      type,
      thumbnail: result.thumbnailLink || undefined,
      image: result.image || undefined,
      timestamp: Date.now(),
    };
  }
  
  /**
   * Extract domain from URL
   */
  private extractDomain(url: string): string {
    try {
      const domain = new URL(url).hostname;
      return domain.replace(/^www\./, '');
    } catch {
      return url.slice(0, 30);
    }
  }
  
  /**
   * Guess source type from URL
   */
  private guessSourceType(url: string, defaultType: EnrichedSource['type']): EnrichedSource['type'] {
    const lowerUrl = url.toLowerCase();
    
    // Academic sources
    if (lowerUrl.includes('arxiv') || lowerUrl.includes('scholar') || 
        lowerUrl.includes('.edu') || lowerUrl.includes('pubmed') ||
        lowerUrl.includes('researchgate') || lowerUrl.includes('ieee') ||
        lowerUrl.includes('jstor') || lowerUrl.includes('springer')) {
      return 'academic';
    }
    // News sources
    if (lowerUrl.includes('news') || lowerUrl.includes('cnn') || 
        lowerUrl.includes('bbc') || lowerUrl.includes('reuters') ||
        lowerUrl.includes('nytimes') || lowerUrl.includes('theguardian') ||
        lowerUrl.includes('washingtonpost') || lowerUrl.includes('aljazeera')) {
      return 'news';
    }
    // Official/report sources
    if (lowerUrl.includes('.gov') || lowerUrl.includes('who.int') ||
        lowerUrl.includes('statista') || lowerUrl.includes('report') ||
        lowerUrl.includes('worldbank') || lowerUrl.includes('imf.org')) {
      return 'report';
    }
    // Social media
    if (lowerUrl.includes('twitter') || lowerUrl.includes('reddit') || 
        lowerUrl.includes('linkedin') || lowerUrl.includes('facebook') ||
        lowerUrl.includes('x.com') || lowerUrl.includes('threads')) {
      return 'social';
    }
    // Video sources
    if (lowerUrl.includes('youtube') || lowerUrl.includes('youtu.be') ||
        lowerUrl.includes('vimeo') || lowerUrl.includes('dailymotion') ||
        lowerUrl.includes('twitch')) {
      return 'other'; // Could add 'video' type if needed
    }
    
    return defaultType;
  }
}

// ============ Singleton Instance ============

let searchServiceInstance: SearchService | null = null;

export function getSearchService(): SearchService {
  if (!searchServiceInstance) {
    searchServiceInstance = new SearchService();
  }
  return searchServiceInstance;
}
