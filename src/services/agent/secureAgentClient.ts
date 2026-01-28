/**
 * Secure Agent Client
 * 
 * Client-side wrapper that calls the secure backend Edge Function.
 * NO credentials are exposed to the client.
 */

import type { GroundingMetadata, GroundingChunk, GroundingSupport } from '@/types/conversation';

// ============================================================================
// TYPES
// ============================================================================

export interface AgentStreamChunk {
  text: string | null;
  thought: string | null;
  thoughtTopic: string | null;
  finishReason: string | null;
  error: string | null;
  grounding: GroundingMetadata | null;
}

export interface AgentOptions {
  model?: string;
  systemPrompt?: string;
  enableTools?: boolean;
  responseFormat?: any;
}

export interface StreamOptions {
  files?: { data: string; mimeType: string }[];
  signal?: AbortSignal;
}

// ============================================================================
// SECURE AGENT CLIENT
// ============================================================================

export class SecureAgentClient {
  private model: string;
  private systemPrompt: string;
  private enableTools: boolean;
  private responseFormat: any;
  private history: any[] = [];
  
  constructor(options: AgentOptions = {}) {
    this.model = options.model || 'gemini-3-pro-preview';
    this.systemPrompt = options.systemPrompt || 'You are a helpful assistant.';
    this.enableTools = options.enableTools ?? true;
    this.responseFormat = options.responseFormat;
  }
  
  /**
   * Stream a response from the secure backend
   */
  async *stream(prompt: string | any[], options: StreamOptions = {}): AsyncGenerator<AgentStreamChunk> {
    const { files = [], signal } = options;
    
    // Build contents
    let contents: any[];
    if (Array.isArray(prompt)) {
      contents = prompt;
    } else {
      const parts: any[] = [{ text: prompt }];
      for (const file of files) {
        parts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
      }
      contents = [{ role: "user", parts }];
    }
    
    const payload = {
      contents,
      systemPrompt: this.systemPrompt,
      model: this.model,
      enableTools: this.enableTools,
      responseFormat: this.responseFormat,
    };
    
    const baseUrl = import.meta.env.VITE_SUPABASE_URL;
    const response = await fetch(`${baseUrl}/functions/v1/ai-agent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify(payload),
      signal,
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      yield { text: null, thought: null, thoughtTopic: null, finishReason: null, error: `Error: ${errorText}`, grounding: null };
      return;
    }
    
    const reader = response.body?.getReader();
    if (!reader) {
      yield { text: null, thought: null, thoughtTopic: null, finishReason: null, error: "No response body", grounding: null };
      return;
    }
    
    const decoder = new TextDecoder();
    let buffer = "";
    let thoughtBuf = "";
    const headingRe = /\*\*(.*?)\*\*/;
    
    while (true) {
      if (signal?.aborted) {
        reader.cancel();
        return;
      }
      
      const { done, value } = await reader.read();
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      
      // Parse SSE events
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        
        const data = line.slice(6).trim();
        if (data === "[DONE]") return;
        
        try {
          let parsed = JSON.parse(data);
          if (parsed.error) {
            yield { text: null, thought: null, thoughtTopic: null, finishReason: null, error: parsed.error, grounding: null };
            continue;
          }
          
          if (parsed.response) parsed = parsed.response;
          
          const parts = parsed.candidates?.[0]?.content?.parts || [];
          
          for (const part of parts) {
            let txt = part.text || "";
            if (part.thought) {
              thoughtBuf += txt;
              let topic: string | null = null;
              const m = headingRe.exec(thoughtBuf);
              if (m) {
                topic = m[1].trim();
                thoughtBuf = thoughtBuf.slice(m.index + m[0].length);
                txt = txt.replace(/^\s*\*\*[^*]+\*\*\s*/, "").trim();
              } else if (thoughtBuf.length > 200) {
                thoughtBuf = thoughtBuf.slice(-50);
              }
              if (txt || topic) {
                yield { text: null, thought: txt || null, thoughtTopic: topic, finishReason: null, error: null, grounding: null };
              }
            } else {
              thoughtBuf = "";
              yield { text: txt, thought: null, thoughtTopic: null, finishReason: null, error: null, grounding: null };
            }
          }
          
          // Grounding metadata
          const groundingMeta = parsed.candidates?.[0]?.groundingMetadata;
          if (groundingMeta) {
            const grounding = this.parseGroundingMetadata(groundingMeta);
            yield { text: null, thought: null, thoughtTopic: null, finishReason: null, error: null, grounding };
          }
          
          const finish = parsed.candidates?.[0]?.finishReason;
          if (finish) {
            yield { text: null, thought: null, thoughtTopic: null, finishReason: finish, error: null, grounding: null };
          }
        } catch {
          // Skip malformed JSON
        }
      }
    }
  }
  
  /**
   * Chat with history
   */
  async *chat(prompt: string, options: StreamOptions = {}): AsyncGenerator<AgentStreamChunk> {
    const { files = [], signal } = options;
    
    const parts: any[] = [{ text: prompt }];
    for (const file of files) {
      parts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
    }
    this.history.push({ role: "user", parts });
    
    const fullText: string[] = [];
    
    for await (const chunk of this.stream(this.history, { signal })) {
      if (signal?.aborted) return;
      if (chunk.text) fullText.push(chunk.text);
      yield chunk;
    }
    
    const responseText = fullText.join("").trim();
    if (responseText) {
      this.history.push({ role: "model", parts: [{ text: responseText }] });
    }
  }
  
  /**
   * Collect full response
   */
  async collect(prompt: string | any[], options: StreamOptions = {}): Promise<{ text: string | null; thought: string | null; grounding: GroundingMetadata | null }> {
    const chunks = { text: [] as string[], thought: [] as string[], grounding: null as GroundingMetadata | null };
    
    for await (const c of this.stream(prompt, options)) {
      if (c.text) chunks.text.push(c.text);
      if (c.thought) chunks.thought.push(c.thought);
      if (c.grounding) chunks.grounding = c.grounding;
    }
    
    return {
      text: chunks.text.join("") || null,
      thought: chunks.thought.join("") || null,
      grounding: chunks.grounding,
    };
  }
  
  /**
   * Create a new agent with different context (shares no state)
   */
  withContext(systemPrompt: string, options: Partial<AgentOptions> = {}): SecureAgentClient {
    return new SecureAgentClient({
      model: options.model || this.model,
      systemPrompt,
      enableTools: options.enableTools ?? this.enableTools,
      responseFormat: options.responseFormat,
    });
  }
  
  /**
   * Clear conversation history
   */
  clearMemory(): void {
    this.history = [];
  }
  
  /**
   * Parse grounding metadata from API response
   */
  private parseGroundingMetadata(gm: any): GroundingMetadata | null {
    if (!gm) return null;
    
    const chunks: GroundingChunk[] = (gm.groundingChunks || [])
      .map((gc: any) => {
        const web = gc.web || {};
        return {
          uri: web.uri,
          title: web.title,
          domain: web.domain,
        };
      })
      .filter((c: any) => c.uri && c.title && c.domain);
    
    const supports: GroundingSupport[] = (gm.groundingSupports || [])
      .map((gs: any) => {
        const segment = gs.segment || {};
        return {
          text: segment.text,
          startIndex: segment.startIndex,
          endIndex: segment.endIndex,
          chunkIndices: gs.groundingChunkIndices || [],
        };
      })
      .filter((s: any) => s.text && s.startIndex !== null && s.endIndex !== null);
    
    return {
      webSearchQueries: gm.webSearchQueries || [],
      groundingChunks: chunks,
      groundingSupports: supports,
      searchEntryPointHtml: gm.searchEntryPoint?.renderedContent || undefined,
    };
  }
}

// ============================================================================
// FACTORY FUNCTIONS
// ============================================================================

export async function createSecureAgent(options: AgentOptions = {}): Promise<SecureAgentClient> {
  return new SecureAgentClient(options);
}

export function isSecureAgentAvailable(): boolean {
  return !!import.meta.env.VITE_SUPABASE_URL;
}
