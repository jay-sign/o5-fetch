/**
 * GroundingAccumulator - Merges grounding data from multiple sources
 * 
 * Architecture:
 * - PRIMARY: Built-in Gemini grounding (always available, model-verified)
 * - SECONDARY: Custom Google Search (additive enrichment, may fail)
 * 
 * This ensures the research pipeline NEVER returns "0 sources" when
 * the model has grounding data, even if external search fails.
 * 
 * Key features:
 * - Deduplication by URL
 * - Priority ordering (Gemini grounding > custom search)
 * - Real-time streaming support
 * - Graceful degradation
 */

import type { Source, GroundingMetadata, GroundingChunk, GroundingSupport } from '@/types/conversation';
import type { AgentGroundingMetadata } from './agentCore';

// ============================================================================
// TYPES
// ============================================================================

export interface AccumulatedSource {
  id: string;
  url: string;
  title: string;
  domain: string;
  snippet?: string;
  type: Source['type'];
  origin: 'gemini-grounding' | 'custom-search' | 'url-extraction';
  timestamp: number;
  /** Index in the grounding chunks (for citation mapping) */
  groundingIndex?: number;
}

export interface AccumulatedGrounding {
  /** Merged search queries from all stages */
  searchQueries: string[];
  /** Deduplicated sources from all origins */
  sources: AccumulatedSource[];
  /** Citation supports (text → source mapping) */
  supports: GroundingSupport[];
  /** Search entry point HTML (if available) */
  searchEntryPointHtml?: string;
}

// ============================================================================
// ACCUMULATOR CLASS
// ============================================================================

export class GroundingAccumulator {
  private seenUrls = new Set<string>();
  private seenQueries = new Set<string>();
  private sources: AccumulatedSource[] = [];
  private supports: GroundingSupport[] = [];
  private searchQueries: string[] = [];
  private searchEntryPointHtml?: string;
  
  /** Callback for real-time source streaming */
  private onSourceCallback?: (source: Source) => void;
  private onQueriesCallback?: (queries: string[]) => void;
  private onGroundingCallback?: (grounding: GroundingMetadata) => void;
  
  constructor(callbacks?: {
    onSource?: (source: Source) => void;
    onQueries?: (queries: string[]) => void;
    onGrounding?: (grounding: GroundingMetadata) => void;
  }) {
    this.onSourceCallback = callbacks?.onSource;
    this.onQueriesCallback = callbacks?.onQueries;
    this.onGroundingCallback = callbacks?.onGrounding;
  }
  
  /**
   * Add grounding metadata from Gemini's built-in search
   * This is the PRIMARY source of truth
   */
  addGeminiGrounding(raw: AgentGroundingMetadata | null): void {
    if (!raw) return;
    
    // Add search queries (with dedup)
    const newQueries: string[] = [];
    for (const query of raw.webSearchQueries || []) {
      if (!this.seenQueries.has(query.toLowerCase())) {
        this.seenQueries.add(query.toLowerCase());
        this.searchQueries.push(query);
        newQueries.push(query);
      }
    }
    
    // Stream new queries to UI
    if (newQueries.length > 0 && this.onQueriesCallback) {
      this.onQueriesCallback(newQueries);
    }
    
    // Add grounding chunks as sources
    const newSources: AccumulatedSource[] = [];
    for (let i = 0; i < (raw.groundingChunks || []).length; i++) {
      const chunk = raw.groundingChunks[i];
      if (!chunk.uri || this.seenUrls.has(chunk.uri)) continue;
      
      this.seenUrls.add(chunk.uri);
      
      const source: AccumulatedSource = {
        id: crypto.randomUUID(),
        url: chunk.uri,
        title: chunk.title || this.extractDomain(chunk.uri),
        domain: chunk.domain || this.extractDomain(chunk.uri),
        type: this.guessSourceType(chunk.uri),
        origin: 'gemini-grounding',
        timestamp: Date.now(),
        groundingIndex: i,
      };
      
      this.sources.push(source);
      newSources.push(source);
      
      // Stream to UI
      if (this.onSourceCallback) {
        this.onSourceCallback(this.toSource(source));
      }
    }
    
    // Add supports (citation mappings)
    for (const support of raw.groundingSupports || []) {
      if (support.text && support.startIndex !== null && support.endIndex !== null) {
        this.supports.push({
          text: support.text,
          startIndex: support.startIndex,
          endIndex: support.endIndex,
          chunkIndices: support.chunkIndices || [],
        });
      }
    }
    
    // Store search entry point
    if (raw.searchEntryPointHtml) {
      this.searchEntryPointHtml = raw.searchEntryPointHtml;
    }
    
    // Send complete grounding update to UI
    if ((newSources.length > 0 || this.supports.length > 0) && this.onGroundingCallback) {
      this.onGroundingCallback(this.toGroundingMetadata());
    }
  }
  
  /**
   * Add sources from custom Google Search API
   * This is the SECONDARY enrichment layer
   */
  addCustomSearchSource(
    url: string,
    title: string,
    snippet?: string,
    type?: Source['type']
  ): AccumulatedSource | null {
    if (this.seenUrls.has(url)) return null;
    
    this.seenUrls.add(url);
    
    const source: AccumulatedSource = {
      id: crypto.randomUUID(),
      url,
      title,
      domain: this.extractDomain(url),
      snippet,
      type: type || this.guessSourceType(url),
      origin: 'custom-search',
      timestamp: Date.now(),
    };
    
    this.sources.push(source);
    
    // Stream to UI
    if (this.onSourceCallback) {
      this.onSourceCallback(this.toSource(source));
    }
    
    return source;
  }
  
  /**
   * Add a URL extracted from model text (lowest priority)
   */
  addExtractedUrl(url: string): AccumulatedSource | null {
    if (this.seenUrls.has(url)) return null;
    
    this.seenUrls.add(url);
    
    const source: AccumulatedSource = {
      id: crypto.randomUUID(),
      url,
      title: this.extractDomain(url),
      domain: this.extractDomain(url),
      type: this.guessSourceType(url),
      origin: 'url-extraction',
      timestamp: Date.now(),
    };
    
    this.sources.push(source);
    
    // Stream to UI
    if (this.onSourceCallback) {
      this.onSourceCallback(this.toSource(source));
    }
    
    return source;
  }
  
  /**
   * Add a custom search query (for transparency)
   */
  addSearchQuery(query: string): boolean {
    const normalizedQuery = query.toLowerCase().trim();
    if (this.seenQueries.has(normalizedQuery)) return false;
    
    this.seenQueries.add(normalizedQuery);
    this.searchQueries.push(query);
    
    if (this.onQueriesCallback) {
      this.onQueriesCallback([query]);
    }
    
    return true;
  }
  
  /**
   * Check if a URL has already been seen
   */
  hasUrl(url: string): boolean {
    return this.seenUrls.has(url);
  }
  
  /**
   * Get all accumulated sources
   */
  getSources(): AccumulatedSource[] {
    // Sort by origin priority: gemini-grounding > custom-search > url-extraction
    const priorityOrder: Record<AccumulatedSource['origin'], number> = {
      'gemini-grounding': 0,
      'custom-search': 1,
      'url-extraction': 2,
    };
    
    return [...this.sources].sort((a, b) => 
      priorityOrder[a.origin] - priorityOrder[b.origin]
    );
  }
  
  /**
   * Get source count by origin
   */
  getSourceCounts(): Record<AccumulatedSource['origin'], number> {
    const counts: Record<AccumulatedSource['origin'], number> = {
      'gemini-grounding': 0,
      'custom-search': 0,
      'url-extraction': 0,
    };
    
    for (const source of this.sources) {
      counts[source.origin]++;
    }
    
    return counts;
  }
  
  /**
   * Get total source count
   */
  getTotalSourceCount(): number {
    return this.sources.length;
  }
  
  /**
   * Convert to GroundingMetadata for UI
   */
  toGroundingMetadata(): GroundingMetadata {
    return {
      webSearchQueries: [...this.searchQueries],
      groundingChunks: this.sources
        .filter(s => s.origin === 'gemini-grounding')
        .map(s => ({
          uri: s.url,
          title: s.title,
          domain: s.domain,
        })),
      groundingSupports: [...this.supports],
      searchEntryPointHtml: this.searchEntryPointHtml,
    };
  }
  
  /**
   * Format sources for LLM context injection
   */
  formatForContext(): string {
    const parts: string[] = [];
    
    const geminiSources = this.sources.filter(s => s.origin === 'gemini-grounding');
    const customSources = this.sources.filter(s => s.origin === 'custom-search');
    const extractedSources = this.sources.filter(s => s.origin === 'url-extraction');
    
    if (geminiSources.length > 0) {
      parts.push('=== VERIFIED SOURCES (Model Grounding) ===');
      geminiSources.forEach((s, i) => {
        parts.push(`[${i + 1}] ${s.title}`);
        parts.push(`    URL: ${s.url}`);
        parts.push(`    Domain: ${s.domain} (${s.type})`);
        if (s.snippet) parts.push(`    Excerpt: ${s.snippet}`);
        parts.push('');
      });
    }
    
    if (customSources.length > 0) {
      parts.push('\n=== ADDITIONAL SOURCES (Web Search) ===');
      customSources.forEach((s, i) => {
        parts.push(`[${geminiSources.length + i + 1}] ${s.title}`);
        parts.push(`    URL: ${s.url}`);
        parts.push(`    Domain: ${s.domain} (${s.type})`);
        if (s.snippet) parts.push(`    Excerpt: ${s.snippet}`);
        parts.push('');
      });
    }
    
    if (extractedSources.length > 0) {
      parts.push('\n=== REFERENCED URLS ===');
      extractedSources.forEach((s, i) => {
        parts.push(`- ${s.url}`);
      });
    }
    
    return parts.join('\n');
  }
  
  /**
   * Get status summary for UI feedback
   */
  getStatusSummary(): string {
    const counts = this.getSourceCounts();
    const parts: string[] = [];
    
    if (counts['gemini-grounding'] > 0) {
      parts.push(`${counts['gemini-grounding']} verified`);
    }
    if (counts['custom-search'] > 0) {
      parts.push(`${counts['custom-search']} from search`);
    }
    if (counts['url-extraction'] > 0) {
      parts.push(`${counts['url-extraction']} referenced`);
    }
    
    const total = this.sources.length;
    if (total === 0) {
      return 'No sources collected yet';
    }
    
    return `Found ${total} sources (${parts.join(', ')})`;
  }
  
  /**
   * Get a compact source list for context injection (more efficient than formatForContext)
   * Returns a condensed format suitable for LLM context with source type grouping
   */
  getCompactSourceList(): string {
    const byType: Record<string, AccumulatedSource[]> = {};
    
    for (const source of this.sources) {
      const type = source.type || 'other';
      if (!byType[type]) byType[type] = [];
      byType[type].push(source);
    }
    
    const parts: string[] = [];
    const typeOrder = ['academic', 'report', 'news', 'article', 'social', 'other'];
    
    for (const type of typeOrder) {
      const sources = byType[type];
      if (!sources || sources.length === 0) continue;
      
      parts.push(`[${type.toUpperCase()}]`);
      for (const s of sources.slice(0, 5)) {
        const verified = s.origin === 'gemini-grounding' ? ' ✓' : '';
        parts.push(`• ${s.title}${verified}: ${s.url}`);
      }
      if (sources.length > 5) {
        parts.push(`  (+${sources.length - 5} more)`);
      }
    }
    
    return parts.join('\n');
  }
  
  /**
   * Reset the accumulator
   */
  reset(): void {
    this.seenUrls.clear();
    this.seenQueries.clear();
    this.sources = [];
    this.supports = [];
    this.searchQueries = [];
    this.searchEntryPointHtml = undefined;
  }
  
  // ==========================================================================
  // PRIVATE HELPERS
  // ==========================================================================
  
  private toSource(accum: AccumulatedSource): Source {
    return {
      id: accum.id,
      url: accum.url,
      title: accum.title,
      siteName: accum.domain,
      type: accum.type,
      snippet: accum.snippet,
      timestamp: accum.timestamp,
    };
  }
  
  private extractDomain(url: string): string {
    try {
      const domain = new URL(url).hostname;
      return domain.replace(/^www\./, '');
    } catch {
      return url.slice(0, 30);
    }
  }
  
  private guessSourceType(url: string): Source['type'] {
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
    
    return 'article';
  }
}
