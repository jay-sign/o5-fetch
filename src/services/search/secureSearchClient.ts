/**
 * Secure Search Client
 * 
 * Client-side wrapper that calls the secure backend Edge Function.
 * NO API keys are exposed to the client.
 */

// ============================================================================
// TYPES
// ============================================================================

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
  dateRestrict?: string;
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

// ============================================================================
// SECURE SEARCH CLIENT
// ============================================================================

export class SecureSearchClient {
  private rateLimitNotified = false;
  
  /**
   * Check if service is available
   */
  isAvailable(): boolean {
    return !!import.meta.env.VITE_SUPABASE_URL;
  }
  
  /**
   * Perform web search via secure backend
   */
  async webSearch(query: string, options?: WebSearchOptions): Promise<EnrichedSource[]> {
    try {
      const results = await this.performSearch({
        query,
        searchType: 'web',
        ...options,
      });
      return results.map(result => this.toEnrichedSource(result, 'article'));
    } catch (error) {
      if (this.isRateLimitError(error)) {
        this.notifyRateLimit();
        return [];
      }
      console.error('[SecureSearch] Web search failed:', error);
      return [];
    }
  }
  
  /**
   * Perform image search via secure backend
   */
  async imageSearch(query: string, options?: ImageSearchOptions): Promise<EnrichedSource[]> {
    try {
      const results = await this.performSearch({
        query,
        searchType: 'image',
        ...options,
      });
      return results.map(result => this.toEnrichedSource(result, 'image'));
    } catch (error) {
      if (this.isRateLimitError(error)) {
        this.notifyRateLimit();
        return [];
      }
      console.error('[SecureSearch] Image search failed:', error);
      return [];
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
   * Batch search with multiple queries
   */
  async batchSearch(queries: string[], options?: WebSearchOptions): Promise<Map<string, EnrichedSource[]>> {
    const results = new Map<string, EnrichedSource[]>();
    
    // Process in parallel with concurrency limit
    const batchSize = 3;
    for (let i = 0; i < queries.length; i += batchSize) {
      const batch = queries.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(query => this.webSearch(query, options).catch(() => []))
      );
      
      batch.forEach((query, idx) => {
        results.set(query, batchResults[idx]);
      });
    }
    
    return results;
  }
  
  /**
   * Make request to backend search endpoint
   */
  private async performSearch(params: any): Promise<SearchResultData[]> {
    const baseUrl = import.meta.env.VITE_SUPABASE_URL;
    
    const response = await fetch(`${baseUrl}/functions/v1/web-search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify(params),
      signal: params.signal,
    });
    
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Search failed: ${text}`);
    }
    
    const data = await response.json();
    return data.results || [];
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
  private notifyRateLimit(): void {
    if (this.rateLimitNotified) return;
    this.rateLimitNotified = true;
    
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('search-rate-limited', {
        detail: { message: 'Search quota reached. Using cached results.' }
      }));
    }
  }
  
  /**
   * Convert raw search result to enriched source
   */
  private toEnrichedSource(result: SearchResultData, defaultType: EnrichedSource['type']): EnrichedSource {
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
    
    if (lowerUrl.includes('arxiv') || lowerUrl.includes('scholar') || 
        lowerUrl.includes('.edu') || lowerUrl.includes('pubmed') ||
        lowerUrl.includes('researchgate') || lowerUrl.includes('ieee') ||
        lowerUrl.includes('jstor') || lowerUrl.includes('springer')) {
      return 'academic';
    }
    if (lowerUrl.includes('news') || lowerUrl.includes('cnn') || 
        lowerUrl.includes('bbc') || lowerUrl.includes('reuters') ||
        lowerUrl.includes('nytimes') || lowerUrl.includes('theguardian') ||
        lowerUrl.includes('washingtonpost') || lowerUrl.includes('aljazeera')) {
      return 'news';
    }
    if (lowerUrl.includes('.gov') || lowerUrl.includes('who.int') ||
        lowerUrl.includes('statista') || lowerUrl.includes('report') ||
        lowerUrl.includes('worldbank') || lowerUrl.includes('imf.org')) {
      return 'report';
    }
    if (lowerUrl.includes('twitter') || lowerUrl.includes('reddit') || 
        lowerUrl.includes('linkedin') || lowerUrl.includes('facebook') ||
        lowerUrl.includes('x.com') || lowerUrl.includes('threads')) {
      return 'social';
    }
    
    return defaultType;
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

let searchClientInstance: SecureSearchClient | null = null;

export function getSecureSearchClient(): SecureSearchClient {
  if (!searchClientInstance) {
    searchClientInstance = new SecureSearchClient();
  }
  return searchClientInstance;
}
