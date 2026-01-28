/**
 * Secure Web Search Edge Function
 * 
 * Handles Google Custom Search API calls server-side, keeping API keys secure.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const BASE_URL = "https://customsearch.googleapis.com/customsearch/v1";

interface SearchParams {
  query: string;
  numResults?: number;
  startIndex?: number;
  searchType?: "web" | "image";
  language?: string;
  country?: string;
  dateRestrict?: string;
  siteSearch?: string;
  exactTerms?: string;
  excludeTerms?: string;
  safeSearch?: "off" | "active";
  imageSize?: string;
  imageType?: string;
  dominantColor?: string;
}

interface SearchResult {
  title: string;
  link: string;
  snippet: string;
  kind: string;
  thumbnailLink: string | null;
  contextLink: string | null;
  image: {
    height: number;
    width: number;
    byteSize: number;
    thumbnailLink: string;
    thumbnailHeight: number;
    thumbnailWidth: number;
  } | null;
}

async function performSearch(params: SearchParams): Promise<SearchResult[]> {
  const apiKey = Deno.env.get("GOOGLE_SEARCH_API_KEY");
  const searchEngineId = Deno.env.get("GOOGLE_SEARCH_ENGINE_ID");
  
  if (!apiKey || !searchEngineId) {
    throw new Error("Search API not configured");
  }
  
  const queryParams: Record<string, string> = {
    key: apiKey,
    cx: searchEngineId,
    q: params.query,
    num: String(Math.min(Math.max(params.numResults || 10, 1), 10)),
    start: String(params.startIndex || 1),
    safe: params.safeSearch || "off",
  };
  
  if (params.searchType === "image") {
    queryParams.searchType = "image";
    if (params.imageSize) queryParams.imgSize = params.imageSize;
    if (params.imageType) queryParams.imgType = params.imageType;
    if (params.dominantColor) queryParams.imgDominantColor = params.dominantColor;
  }
  
  if (params.language) queryParams.lr = `lang_${params.language}`;
  if (params.country) queryParams.cr = `country${params.country.toUpperCase()}`;
  if (params.dateRestrict) queryParams.dateRestrict = params.dateRestrict;
  if (params.siteSearch) queryParams.siteSearch = params.siteSearch;
  if (params.exactTerms) queryParams.exactTerms = params.exactTerms;
  if (params.excludeTerms) queryParams.excludeTerms = params.excludeTerms;
  
  const url = `${BASE_URL}?${new URLSearchParams(queryParams).toString()}`;
  
  const response = await fetch(url);
  
  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("RateLimitError: Search quota exceeded");
    }
    if (response.status === 403) {
      throw new Error("PermissionError: Invalid API Key or Quota Exceeded");
    }
    throw new Error(`HTTPError: ${response.status} ${response.statusText}`);
  }
  
  const data = await response.json();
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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  
  try {
    const params: SearchParams = await req.json();
    
    if (!params.query) {
      return new Response(
        JSON.stringify({ error: "Query is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    const results = await performSearch(params);
    
    return new Response(
      JSON.stringify({ results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("[Search] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const status = errorMessage.includes("RateLimit") ? 429 : 500;
    
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
