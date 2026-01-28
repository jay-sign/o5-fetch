/**
 * Agent Proxy - Client-side wrapper that calls the secure edge function
 * 
 * This replaces direct API calls with proxied calls through our secure backend.
 * All credentials are now stored server-side.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ============================================================================
// Data Models (kept client-side for type safety)
// ============================================================================

export class Response {
  thought: string | null;
  text: string | null;
  finishReason: string | null;
  error: string | null;
  grounding: GroundingMetadata | null;

  constructor({ thought = null, text = null, finishReason = null, error = null, grounding = null } = {}) {
    this.thought = thought;
    this.text = text;
    this.finishReason = finishReason;
    this.error = error;
    this.grounding = grounding;
  }

  get json() {
    if (!this.text) return null;
    const match = this.text.trim().match(/```(?:json)?\s*([\s\S]*?)```/i);
    const jsonStr = match ? match[1].trim() : this.text.trim();
    try {
      return JSON.parse(jsonStr);
    } catch {
      return null;
    }
  }
}

export class StreamChunk {
  text: string | null;
  thought: string | null;
  thoughtTopic: string | null;
  finishReason: string | null;
  error: string | null;
  grounding: GroundingMetadata | null;

  constructor({
    text = null,
    thought = null,
    thoughtTopic = null,
    finishReason = null,
    error = null,
    grounding = null,
  } = {}) {
    this.text = text;
    this.thought = thought;
    this.thoughtTopic = thoughtTopic;
    this.finishReason = finishReason;
    this.error = error;
    this.grounding = grounding;
  }

  toString() {
    return this.text || this.thought || this.error || "";
  }
}

export class GroundingChunk {
  uri: string | null;
  title: string | null;
  domain: string | null;

  constructor({ uri = null, title = null, domain = null } = {}) {
    this.uri = uri;
    this.title = title;
    this.domain = domain;
  }
}

export class GroundingSupport {
  text: string | null;
  startIndex: number | null;
  endIndex: number | null;
  chunkIndices: number[];

  constructor({ text = null, startIndex = null, endIndex = null, chunkIndices = [] } = {}) {
    this.text = text;
    this.startIndex = startIndex;
    this.endIndex = endIndex;
    this.chunkIndices = chunkIndices;
  }
}

export class GroundingMetadata {
  webSearchQueries: string[];
  groundingChunks: GroundingChunk[];
  groundingSupports: GroundingSupport[];
  searchEntryPointHtml: string | null;

  constructor({
    webSearchQueries = [],
    groundingChunks = [],
    groundingSupports = [],
    searchEntryPointHtml = null,
  } = {}) {
    this.webSearchQueries = webSearchQueries;
    this.groundingChunks = groundingChunks;
    this.groundingSupports = groundingSupports;
    this.searchEntryPointHtml = searchEntryPointHtml;
  }
}

// ============================================================================
// Agent Proxy Class
// ============================================================================

interface AgentOptions {
  model?: string;
  clientType?: string;
  systemPrompt?: string;
  enableTools?: boolean;
}

interface StreamOptions {
  files?: any[];
  _retryCount?: number;
  signal?: AbortSignal;
}

export class Agent {
  static PRIMARY_MODEL = "gemini-3-pro-preview";
  static FALLBACK_MODEL = "gemini-3-flash-preview";

  model: string;
  originalModel: string;
  clientType: string;
  systemPrompt: string;
  tools: any[];
  responseFormat: any;
  history: any[];
  _usingFallbackModel: boolean;

  constructor(options: AgentOptions = {}) {
    const {
      model = Agent.PRIMARY_MODEL,
      clientType = "GEMINI-CLI",
      systemPrompt = "You are a helpful assistant.",
      enableTools = true,
    } = options;

    this.model = model;
    this.originalModel = model;
    this.clientType = clientType.toUpperCase();
    this.systemPrompt = systemPrompt;
    this.tools = enableTools ? [{ googleSearch: {} }, { urlContext: {} }] : [];
    this.responseFormat = null;
    this.history = [];
    this._usingFallbackModel = false;
  }

  async init() {
    // No initialization needed - credentials are server-side
    return this;
  }

  static async create(options: AgentOptions = {}) {
    return new Agent(options).init();
  }

  async _processFile(file: any) {
    const mimeTypes: Record<string, string> = {
      md: "text/plain",
      txt: "text/plain",
      py: "text/plain",
      js: "text/plain",
      ts: "text/plain",
      tsx: "text/plain",
      jsx: "text/plain",
      json: "text/plain",
      xml: "text/plain",
      yaml: "text/plain",
      yml: "text/plain",
      csv: "text/plain",
      html: "text/html",
      css: "text/css",
      pdf: "application/pdf",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      gif: "image/gif",
    };

    const unsupportedMimes = [
      "application/json",
      "application/xml",
      "application/x-yaml",
      "text/yaml",
      "text/csv",
    ];

    const getMime = (name: string) => mimeTypes[name.split(".").pop()?.toLowerCase() || ""] || "text/plain";
    const sanitizeMime = (mime: string | null) => (!mime || unsupportedMimes.includes(mime)) ? "text/plain" : mime;

    if (typeof File !== "undefined" && file instanceof File) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve({
            inlineData: {
              mimeType: sanitizeMime(file.type) || getMime(file.name),
              data: (reader.result as string).split(",")[1],
            },
          });
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    if (file?.data) {
      return { inlineData: { mimeType: sanitizeMime(file.mimeType) || "text/plain", data: file.data } };
    }

    if (typeof file === "string" && file.startsWith("http")) {
      try {
        const res = await fetch(file);
        const blob = await res.blob();
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string).split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        const headerMime = res.headers.get("Content-Type")?.split(";")[0] || null;
        return {
          inlineData: { mimeType: sanitizeMime(headerMime) || getMime(file), data: base64 },
        };
      } catch {
        return { text: `[File Error: ${file}]` };
      }
    }

    if (typeof file === "string" && file.startsWith("data:")) {
      const [header, data] = file.split(",");
      const dataMime = header.match(/data:([^;]+)/)?.[1] || "text/plain";
      return { inlineData: { mimeType: sanitizeMime(dataMime) || "text/plain", data } };
    }

    return { text: "[Unsupported file]" };
  }

  _extractGroundingMetadata(gm: any): GroundingMetadata | null {
    if (!gm) return null;

    const chunks = (gm.groundingChunks || []).map((gc: any) => {
      const web = gc.web || {};
      return new GroundingChunk({
        uri: web.uri,
        title: web.title,
        domain: web.domain,
      });
    });

    const supports = (gm.groundingSupports || []).map((gs: any) => {
      const segment = gs.segment || {};
      return new GroundingSupport({
        text: segment.text,
        startIndex: segment.startIndex,
        endIndex: segment.endIndex,
        chunkIndices: gs.groundingChunkIndices || [],
      });
    });

    const searchHtml = gm.searchEntryPoint?.renderedContent || null;

    return new GroundingMetadata({
      webSearchQueries: gm.webSearchQueries || [],
      groundingChunks: chunks,
      groundingSupports: supports,
      searchEntryPointHtml: searchHtml,
    });
  }

  _flattenSchema(schema: any) {
    if (!schema) return null;
    if (schema.mime && schema.schema) schema = schema.schema;

    const resolve = (node: any, defs: any): any => {
      if (Array.isArray(node)) return node.map((n) => resolve(n, defs));
      if (node && typeof node === "object") {
        if (node.$ref) {
          const name = node.$ref.split("/").pop();
          return defs[name] ? resolve(defs[name], defs) : node;
        }
        const out: any = {};
        for (const [k, v] of Object.entries(node)) {
          if (k !== "$defs" && k !== "definitions") out[k] = resolve(v, defs);
        }
        return out;
      }
      return node;
    };

    return resolve(schema, schema.$defs || schema.definitions || {});
  }

  isUsingFallbackModel() {
    return this._usingFallbackModel;
  }

  resetCredentialPool() {
    this._usingFallbackModel = false;
    this.model = this.originalModel;
  }

  async *stream(prompt: string | any[], options: StreamOptions = {}): AsyncGenerator<StreamChunk> {
    const { files = [], _retryCount = 0, signal } = options;

    let contents;
    if (Array.isArray(prompt)) {
      contents = prompt;
    } else {
      const parts: any[] = [{ text: prompt }];
      for (const f of files) parts.push(await this._processFile(f));
      contents = [{ role: "user", parts }];
    }

    const payload = {
      contents,
      systemPrompt: this.systemPrompt,
      model: this.model,
      clientType: this.clientType,
      tools: this.tools,
      responseFormat: this.responseFormat ? this._flattenSchema(this.responseFormat) : null,
      retryCount: _retryCount,
    };

    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/gemini-stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify(payload),
        signal,
      });

      // Handle retry response
      if (response.status === 429) {
        const retryData = await response.json();
        if (retryData.retry && _retryCount < 20) {
          console.log(`[Agent Proxy] ${retryData.message}`);
          yield* this.stream(prompt, { ...options, _retryCount: retryData.retryCount });
          return;
        }
        yield new StreamChunk({ error: retryData.error || "Rate limited" });
        return;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
        yield new StreamChunk({ error: errorData.error });
        return;
      }

      // Parse streaming response
      const reader = response.body!.getReader();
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

          try {
            let data = JSON.parse(json);
            if (data.response) data = data.response;

            const parts = data.candidates?.[0]?.content?.parts || [];

            for (const part of parts) {
              let txt = part.text || "";
              if (part.thought) {
                thoughtBuf += txt;
                let topic = null;
                const m = headingRe.exec(thoughtBuf);
                if (m) {
                  topic = m[1].trim();
                  thoughtBuf = thoughtBuf.slice(m.index + m[0].length);
                  txt = txt.replace(/^\s*\*\*[^*]+\*\*\s*/, "").trim();
                } else if (thoughtBuf.length > 200) thoughtBuf = thoughtBuf.slice(-50);
                if (txt || topic) {
                  yield new StreamChunk({ thought: txt || null, thoughtTopic: topic });
                }
              } else {
                thoughtBuf = "";
                yield new StreamChunk({ text: txt });
              }
            }

            const groundingMeta = data.candidates?.[0]?.groundingMetadata;
            if (groundingMeta) {
              const grounding = this._extractGroundingMetadata(groundingMeta);
              yield new StreamChunk({ grounding });
            }

            const finish = data.candidates?.[0]?.finishReason;
            if (finish) yield new StreamChunk({ finishReason: finish });
          } catch {
            yield new StreamChunk({ text: json });
          }
        }
      }
    } catch (error: any) {
      if (error.name === "AbortError") return;
      yield new StreamChunk({ error: error.message || "Stream error" });
    }
  }

  clearMemory() {
    this.history = [];
  }

  async *ask(prompt: string, options: StreamOptions = {}) {
    yield* this.stream(prompt, options);
  }

  async *chat(prompt: string, options: StreamOptions = {}) {
    const { files = [], signal } = options;

    const parts: any[] = [{ text: prompt }];
    for (const f of files) parts.push(await this._processFile(f));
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

  async collect(prompt: string, options: StreamOptions = {}) {
    const chunks: { text: string[]; thought: string[]; grounding: GroundingMetadata | null } = {
      text: [],
      thought: [],
      grounding: null,
    };
    for await (const c of this.stream(prompt, options)) {
      if (c.text) chunks.text.push(c.text);
      if (c.thought) chunks.thought.push(c.thought);
      if (c.grounding) chunks.grounding = c.grounding;
    }
    return new Response({
      text: chunks.text.join("") || null,
      thought: chunks.thought.join("") || null,
      grounding: chunks.grounding,
    });
  }

  withContext(systemPrompt: string, options: { enableTools?: boolean; model?: string; clientType?: string } = {}) {
    const { enableTools = true, model = this.model, clientType = this.clientType } = options;
    const agent = new Agent({
      model,
      clientType,
      systemPrompt,
      enableTools,
    });
    agent._usingFallbackModel = this._usingFallbackModel;
    agent.originalModel = this.originalModel;

    const defaultTools = [{ googleSearch: {} }, { urlContext: {} }];
    if (enableTools) {
      agent.tools = this.tools && this.tools.length > 0 ? [...this.tools] : defaultTools;
    } else {
      agent.tools = [];
    }

    return agent;
  }
}

// ============================================================================
// Set on window for global access (maintains compatibility)
// ============================================================================

if (typeof window !== "undefined") {
  (window as any).Agent = Agent;
  (window as any).Response = Response;
  (window as any).StreamChunk = StreamChunk;
  (window as any).GroundingChunk = GroundingChunk;
  (window as any).GroundingSupport = GroundingSupport;
  (window as any).GroundingMetadata = GroundingMetadata;
}
