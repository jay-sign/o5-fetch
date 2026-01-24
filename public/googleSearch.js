/**
 * Google Custom Search API Wrapper
 * Provides web search and image search capabilities for RAG
 */

// ============ Enums ============

const SearchType = Object.freeze({
    WEB: null,
    IMAGE: 'image'
});

const SafeSearch = Object.freeze({
    OFF: 'off',
    ACTIVE: 'active'
});

const ImageSize = Object.freeze({
    ICON: 'icon',
    SMALL: 'small',
    MEDIUM: 'medium',
    LARGE: 'large',
    XLARGE: 'xlarge',
    XXLARGE: 'xxlarge',
    HUGE: 'huge'
});

const ImageType = Object.freeze({
    CLIPART: 'clipart',
    FACE: 'face',
    LINEART: 'lineart',
    PHOTO: 'photo',
    ANIMATED: 'animated',
    STOCK: 'stock'
});

// ============ SearchResult Class ============

class SearchResult {
    /**
     * @param {Object} params
     * @param {string} params.title
     * @param {string} params.link
     * @param {string} params.snippet
     * @param {string} params.kind
     * @param {string|null} [params.thumbnailLink]
     * @param {string|null} [params.contextLink]
     * @param {Object|null} [params.image] - Image metadata for image results
     */
    constructor({ title, link, snippet, kind, thumbnailLink = null, contextLink = null, image = null }) {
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

class GoogleSearch {
    static BASE_URL = 'https://customsearch.googleapis.com/customsearch/v1';

    constructor(apiKey, searchEngineId) {
        this.apiKey = apiKey || 'AIzaSyA2i6-KjDeW5Lh2L3E0iY3bIHi-QQikSNk';
        this.searchEngineId = searchEngineId || '76c49406dcac34b8d';
    }

    /**
     * Internal helper to handle the raw request with retry logic.
     * @param {Object} params - Query parameters
     * @param {AbortSignal} [signal] - Optional abort signal
     * @param {number} [retryCount=0] - Current retry attempt
     * @returns {Promise<Object>} JSON response
     * @private
     */
    async _makeRequest(params, signal, retryCount = 0) {
        const MAX_RETRIES = 2;
        const BASE_DELAY = 1000; // 1 second

        params.key = this.apiKey;
        params.cx = this.searchEngineId;

        const queryString = new URLSearchParams(params).toString();
        const url = `${GoogleSearch.BASE_URL}?${queryString}`;

        try {
            const fetchOptions = signal ? { signal } : {};
            const response = await fetch(url, fetchOptions);

            if (!response.ok) {
                if (response.status === 403) {
                    throw new Error('PermissionError: Invalid API Key or Quota Exceeded.');
                } else if (response.status === 400) {
                    throw new Error('ValueError: Invalid search parameters.');
                } else if (response.status === 429) {
                    // Retry with exponential backoff for rate limits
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
        } catch (error) {
            if (error.name === 'AbortError') {
                throw error; // Re-throw abort errors
            }
            // Retry on network errors
            if (error.message.includes('fetch') && retryCount < MAX_RETRIES) {
                const delay = BASE_DELAY * Math.pow(2, retryCount);
                console.log(`[GoogleSearch] Network error, retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`);
                await this._sleep(delay);
                return this._makeRequest(params, signal, retryCount + 1);
            }
            if (error.message.includes('fetch')) {
                throw new Error('ConnectionError: Failed to connect to Google API.');
            }
            throw error;
        }
    }

    /**
     * Sleep helper for retry delays
     * @param {number} ms - Milliseconds to sleep
     * @returns {Promise<void>}
     * @private
     */
    _sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Parse raw API response into SearchResult objects
     * @param {Object} data - Raw API response
     * @returns {SearchResult[]}
     * @private
     */
    _parseResults(data) {
        const items = data.items || [];
        return items.map(item => {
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

    /**
     * Perform a web search
     * @param {string} query - Search query
     * @param {Object} [options] - Search options
     * @param {number} [options.numResults=10] - Number of results (1-10)
     * @param {number} [options.startIndex=1] - Starting index for pagination
     * @param {string} [options.language] - Language code (e.g., 'en', 'fr')
     * @param {string} [options.country] - Country code (e.g., 'us', 'uk')
     * @param {string} [options.dateRestrict] - Date restriction (e.g., 'd1' for past day, 'w1' for week)
     * @param {string} [options.siteSearch] - Limit to specific site
     * @param {string} [options.exactTerms] - Exact phrase to search
     * @param {string} [options.excludeTerms] - Terms to exclude
     * @param {string} [options.safeSearch='off'] - Safe search level
     * @returns {Promise<SearchResult[]>}
     */
    async webSearch(query, options = {}) {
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

        const params = {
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

    /**
     * Perform an image search
     * @param {string} query - Search query
     * @param {Object} [options] - Search options
     * @param {number} [options.numResults=10] - Number of results (1-10)
     * @param {number} [options.startIndex=1] - Starting index for pagination
     * @param {string} [options.imageSize] - Image size filter
     * @param {string} [options.imageType] - Image type filter
     * @param {string} [options.dominantColor] - Filter by dominant color
     * @param {string} [options.safeSearch='off'] - Safe search level
     * @returns {Promise<SearchResult[]>}
     */
    async imageSearch(query, options = {}) {
        const {
            numResults = 10,
            startIndex = 1,
            imageSize,
            imageType,
            dominantColor,
            safeSearch = SafeSearch.OFF,
            signal,
        } = options;

        const params = {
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

    /**
     * Search for news articles
     * @param {string} query - Search query
     * @param {Object} [options] - Search options
     * @returns {Promise<SearchResult[]>}
     */
    async newsSearch(query, options = {}) {
        return this.webSearch(query, {
            ...options,
            siteSearch: null,
            // Add news-related terms to improve relevance
        });
    }

    /**
     * Multi-query batch search
     * @param {string[]} queries - Array of search queries
     * @param {Object} [options] - Search options
     * @returns {Promise<Map<string, SearchResult[]>>}
     */
    async batchSearch(queries, options = {}) {
        const results = new Map();
        
        // Process in parallel with concurrency limit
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

// ============ Export for Browser ============

if (typeof window !== 'undefined') {
    window.GoogleSearch = GoogleSearch;
    window.SearchResult = SearchResult;
    window.SearchType = SearchType;
    window.SafeSearch = SafeSearch;
    window.ImageSize = ImageSize;
    window.ImageType = ImageType;
}

// ============ Export for Node.js ============

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        GoogleSearch,
        SearchResult,
        SearchType,
        SafeSearch,
        ImageSize,
        ImageType,
    };
}
