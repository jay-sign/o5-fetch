/**
 * Secure AI Agent Edge Function
 * 
 * Handles all Gemini API calls server-side, keeping credentials secure.
 * Streams responses back to the client via SSE.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Credential types and configuration
interface TokenData {
  email: string;
  access_token: string;
  refresh_token?: string;
  expiry_date?: number;
  project_id?: string;
}

interface ClientConfig {
  id: string;
  secret: string;
}

// Get credentials from environment
function getCredentials(): TokenData[] {
  const credsJson = Deno.env.get("GEMINI_CREDENTIALS");
  if (!credsJson) {
    console.error("[Agent] GEMINI_CREDENTIALS not configured");
    return [];
  }
  
  try {
    const creds = JSON.parse(credsJson);
    return Array.isArray(creds) ? creds : [creds];
  } catch (e) {
    console.error("[Agent] Failed to parse GEMINI_CREDENTIALS:", e);
    return [];
  }
}

function getClientConfig(): ClientConfig {
  return {
    id: Deno.env.get("GEMINI_CLIENT_ID") || "681255809395-oo8ft2oprdrnp9e3aqf6av3hmdib135j.apps.googleusercontent.com",
    secret: Deno.env.get("GEMINI_CLIENT_SECRET") || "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",
  };
}

// Token refresh
async function refreshToken(cred: TokenData, config: ClientConfig): Promise<TokenData> {
  if (!cred.refresh_token) return cred;
  
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.id,
        client_secret: config.secret,
        refresh_token: cred.refresh_token,
        grant_type: "refresh_token",
      }),
    });
    
    if (!response.ok) {
      console.warn("[Agent] Token refresh failed, using existing token");
      return cred;
    }
    
    const data = await response.json();
    return {
      ...cred,
      access_token: data.access_token,
      expiry_date: Date.now() + data.expires_in * 1000,
    };
  } catch (e) {
    console.error("[Agent] Token refresh error:", e);
    return cred;
  }
}

// Check if token is expired
function isExpired(cred: TokenData): boolean {
  if (!cred.expiry_date) return false;
  return Date.now() >= cred.expiry_date;
}

// Main streaming generation
async function* streamGenerate(
  cred: TokenData,
  payload: any,
  signal?: AbortSignal
): AsyncGenerator<string> {
  const baseUrl = "https://daily-cloudcode-pa.googleapis.com/v1internal";
  const url = `${baseUrl}:streamGenerateContent`;
  
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${cred.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal,
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API Error ${response.status}: ${errorText}`);
  }
  
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");
  
  const decoder = new TextDecoder();
  let buffer = "";
  
  while (true) {
    if (signal?.aborted) {
      reader.cancel();
      return;
    }
    
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    
    // Parse JSON objects from buffer
    while (true) {
      const start = buffer.indexOf("{");
      if (start === -1) break;
      
      let depth = 0, end = -1, inStr = false;
      for (let i = start; i < buffer.length; i++) {
        const c = buffer[i];
        if (c === '"' && buffer[i - 1] !== "\\") {
          inStr = !inStr;
          continue;
        }
        if (!inStr) {
          if (c === "{") depth++;
          else if (c === "}" && --depth === 0) {
            end = i;
            break;
          }
        }
      }
      
      if (end === -1) break;
      
      const json = buffer.substring(start, end + 1);
      buffer = buffer.substring(end + 1);
      
      yield json;
    }
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  
  try {
    const { 
      contents, 
      systemPrompt, 
      model = "gemini-3-pro-preview",
      enableTools = true,
      responseFormat,
    } = await req.json();
    
    // Get and validate credentials
    const credentials = getCredentials();
    if (credentials.length === 0) {
      return new Response(
        JSON.stringify({ error: "Agent credentials not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    const config = getClientConfig();
    let cred = credentials[0];
    
    // Refresh token if needed
    if (isExpired(cred)) {
      cred = await refreshToken(cred, config);
    }
    
    if (!cred.project_id) {
      return new Response(
        JSON.stringify({ error: "No project ID in credentials" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    // Build payload
    const payload: any = {
      project: cred.project_id,
      model,
      request: {
        contents,
        generationConfig: {
          temperature: 1.0,
          topK: 64,
          topP: 0.95,
          thinkingConfig: { thinking_level: "HIGH", include_thoughts: true },
        },
        systemInstruction: { parts: [{ text: systemPrompt || "You are a helpful assistant." }] },
      },
      userAgent: "antigravity",
      requestType: "agent",
      requestId: `agent-${crypto.randomUUID()}`,
    };
    
    if (enableTools) {
      payload.request.tools = [{ googleSearch: {} }, { urlContext: {} }];
    }
    
    if (responseFormat) {
      payload.request.generationConfig.responseMimeType = "application/json";
      payload.request.generationConfig.responseSchema = responseFormat;
    }
    
    // Stream response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamGenerate(cred, payload)) {
            controller.enqueue(encoder.encode(`data: ${chunk}\n\n`));
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : "Unknown error";
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: errorMsg })}\n\n`));
          controller.close();
        }
      },
    });
    
    return new Response(stream, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
    
  } catch (error) {
    console.error("[Agent] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
