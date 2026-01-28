import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Google Custom Search API credentials (moved from client-side)
const API_KEY = "AIzaSyA2i6-KjDeW5Lh2L3E0iY3bIHi-QQikSNk";
const SEARCH_ENGINE_ID = "76c49406dcac34b8d";
const BASE_URL = "https://customsearch.googleapis.com/customsearch/v1";

// ============================================================================
// Types
// ============================================================================

interface SearchResult {
  title: string;
  link: string;
  snippet: string;
  kind: string;
  thumbnailLink: string | null;
  contextLink: string | null;
  image: {
    height?: number;
    width?: number;
    byteSize?: number;
    thumbnailLink?: string;
    thumbnailHeight?: number;
    thumbnailWidth?: number;
  } | null;
}

// ============================================================================
// Helper Functions
// ============================================================================

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parseResults(data: any): SearchResult[] {
  const items = data.items || [];
  return items.map((item: any) => {
    const image = item.image || null;
    return {
      title: item.title || "",
      link: item.link || "",
      snippet: item.snippet || "",
      kind: item.kind || "customsearch#result",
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
    };
  });
}

async function makeRequest(params: Record<string, any>, retryCount = 0): Promise<any> {
  const MAX_RETRIES = 2;
  const BASE_DELAY = 1000;

  params.key = API_KEY;
  params.cx = SEARCH_ENGINE_ID;

  const queryString = new URLSearchParams(params).toString();
  const url = `${BASE_URL}?${queryString}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      if (response.status === 403) {
        throw new Error("PermissionError: Invalid API Key or Quota Exceeded.");
      } else if (response.status === 400) {
        throw new Error("ValueError: Invalid search parameters.");
      } else if (response.status === 429) {
        if (retryCount < MAX_RETRIES) {
          const delay = BASE_DELAY * Math.pow(2, retryCount);
          console.log(`[GoogleSearch] Rate limited, retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`);
          await sleep(delay);
          return makeRequest(params, retryCount + 1);
        }
        throw new Error("RateLimitError: Search quota exceeded. Results may be limited.");
      }
      throw new Error(`HTTPError: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  } catch (error: any) {
    if (error.message?.includes("fetch") && retryCount < MAX_RETRIES) {
      const delay = BASE_DELAY * Math.pow(2, retryCount);
      console.log(`[GoogleSearch] Network error, retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`);
      await sleep(delay);
      return makeRequest(params, retryCount + 1);
    }
    if (error.message?.includes("fetch")) {
      throw new Error("ConnectionError: Failed to connect to Google API.");
    }
    throw error;
  }
}

// ============================================================================
// Main Handler
// ============================================================================

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { type, query, options = {} } = body;

    if (!query) {
      return new Response(JSON.stringify({ error: "Query is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let params: Record<string, any> = {
      q: query,
      num: Math.min(Math.max(options.numResults || 10, 1), 10),
      start: options.startIndex || 1,
      safe: options.safeSearch || "off",
    };

    // Handle different search types
    if (type === "image") {
      params.searchType = "image";
      if (options.imageSize) params.imgSize = options.imageSize;
      if (options.imageType) params.imgType = options.imageType;
      if (options.dominantColor) params.imgDominantColor = options.dominantColor;
    } else {
      // Web search
      if (options.language) params.lr = `lang_${options.language}`;
      if (options.country) params.cr = `country${options.country.toUpperCase()}`;
      if (options.dateRestrict) params.dateRestrict = options.dateRestrict;
      if (options.siteSearch) params.siteSearch = options.siteSearch;
      if (options.exactTerms) params.exactTerms = options.exactTerms;
      if (options.excludeTerms) params.excludeTerms = options.excludeTerms;
    }

    const data = await makeRequest(params);
    const results = parseResults(data);

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[GoogleSearch] Error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
