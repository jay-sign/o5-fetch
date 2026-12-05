/**
 * Agent Core - TypeScript wrapper for Agent (`src/lib/agent.ts`)
 *
 * Defaults to zero-credential `GEMINI-WEB` (`auto` -> `4 Hydrogen`).
 */

import { Agent as ImportedAgent } from '@/lib/agent';
import { getGeminiWebCookies, type AgentClientType, type TokenData } from './credentials';
import type { GroundingMetadata, GroundingChunk, GroundingSupport } from '@/types/conversation';

// ============================================================================
// GROUNDING TYPES - Matching agent.ts models
// ============================================================================

export interface AgentGroundingChunk {
  uri: string | null;
  title: string | null;
  domain: string | null;
}

export interface AgentGroundingSupport {
  text: string | null;
  startIndex: number | null;
  endIndex: number | null;
  chunkIndices: number[];
}

export interface AgentGroundingMetadata {
  webSearchQueries: string[];
  groundingChunks: AgentGroundingChunk[];
  groundingSupports: AgentGroundingSupport[];
  searchEntryPointHtml: string | null;
}

// ============================================================================
// STREAM CHUNK AND RESPONSE TYPES
// ============================================================================

export interface AgentStreamChunk {
  text: string | null;
  thought: string | null;
  thoughtTopic: string | null;
  finishReason: string | null;
  error: string | null;
  grounding: AgentGroundingMetadata | null;
  modelBadge?: string | null;
  banner?: string | null;
}

export interface AgentResponse {
  text: string | null;
  thought: string | null;
  finishReason: string | null;
  error: string | null;
  json: any | null;
  grounding: AgentGroundingMetadata | null;
  modelBadge?: string | null;
}

export interface AgentOptions {
  model?: string;
  clientType?: AgentClientType;
  systemPrompt?: string;
  credentials?: TokenData[];
  enableTools?: boolean;
  search?: boolean;
  tempChat?: boolean;
  cookies?: Record<string, string> | string;
  proxyUrl?: string;
}

export interface StreamOptions {
  files?: (File | string | { data: string; mimeType: string; name?: string })[];
  signal?: AbortSignal;
  search?: boolean;
  tempChat?: boolean;
  model?: string;
}

export interface WithContextOptions {
  model?: string;
  clientType?: AgentClientType;
  enableTools?: boolean;
  search?: boolean;
  tempChat?: boolean;
}

export interface IAgent {
  model: string;
  clientType: string;
  systemPrompt: string;
  tools: any[];
  search?: boolean;
  tempChat?: boolean;
  responseFormat: any;
  history: any[];

  credentialPool: any[];
  credentials: any;

  ask(prompt: string, options?: StreamOptions): AsyncGenerator<AgentStreamChunk>;
  chat(prompt: string, options?: StreamOptions): AsyncGenerator<AgentStreamChunk>;
  collect(prompt: string, options?: StreamOptions): Promise<AgentResponse>;
  stream(prompt: string | any[], options?: StreamOptions): AsyncGenerator<AgentStreamChunk>;
  clearMemory(): void;
  withContext(systemPrompt: string, options?: WithContextOptions): IAgent;
  resetCredentialPool(): void;
  showUsage(modelFilter?: string | null): Promise<void>;
  showModels(): Promise<void>;
}

export interface AgentConstructor {
  create(options: AgentOptions): Promise<IAgent>;
  new (options: AgentOptions): IAgent;
}

declare global {
  interface Window {
    Agent: AgentConstructor;
    Response: any;
    StreamChunk: any;
    GroundingChunk: any;
    GroundingSupport: any;
    GroundingMetadata: any;
    Credential: any;
    CLIENT_CONFIGS: any;
  }
}

// Model & client configuration
export const DEFAULT_CLIENT_TYPE: AgentClientType = 'GEMINI-WEB';
export const PRIMARY_MODEL = 'auto';
export const FALLBACK_MODEL = 'hydrogen';

export const GEMINI_CLI_TOOLS = [{ googleSearch: {} }, { urlContext: {} }];

function resolveAgentConstructor(): AgentConstructor {
  if (typeof window !== 'undefined' && window.Agent) {
    return window.Agent;
  }
  return ImportedAgent as unknown as AgentConstructor;
}

/**
 * Ensure web search capabilities stay enabled for a given agent instance.
 */
export function ensureGeminiTools(agent: IAgent): IAgent {
  if (agent.clientType === 'GEMINI-WEB') {
    agent.search = true;
  } else if (agent.clientType === 'ANTIGRAVITY') {
    agent.tools = GEMINI_CLI_TOOLS;
  }
  return agent;
}

/**
 * Convert Agent grounding metadata to conversation store format.
 */
export function parseGroundingMetadata(raw: AgentGroundingMetadata | null): GroundingMetadata | null {
  if (!raw) return null;

  const chunks: GroundingChunk[] = raw.groundingChunks
    .filter((c) => c.uri && c.title && c.domain)
    .map((c) => ({
      uri: c.uri!,
      title: c.title!,
      domain: c.domain!,
    }));

  const supports: GroundingSupport[] = raw.groundingSupports
    .filter((s) => s.text && s.startIndex !== null && s.endIndex !== null)
    .map((s) => ({
      text: s.text!,
      startIndex: s.startIndex!,
      endIndex: s.endIndex!,
      chunkIndices: s.chunkIndices || [],
    }));

  return {
    webSearchQueries: raw.webSearchQueries || [],
    groundingChunks: chunks,
    groundingSupports: supports,
    searchEntryPointHtml: raw.searchEntryPointHtml || undefined,
  };
}

/**
 * Create an Agent instance defaulting to zero-credential `GEMINI-WEB`.
 */
export async function createAgent(options: AgentOptions = {}): Promise<IAgent> {
  const AgentCtor = resolveAgentConstructor();
  const clientType = options.clientType || DEFAULT_CLIENT_TYPE;
  const enableTools = options.enableTools ?? true;

  const agentConfig = {
    model: options.model || PRIMARY_MODEL,
    clientType,
    systemPrompt: options.systemPrompt || 'You are a helpful assistant.',
    credentials: options.credentials,
    enableTools,
    search: options.search ?? enableTools,
    tempChat: options.tempChat ?? false,
    cookies: options.cookies ?? getGeminiWebCookies(),
    proxyUrl: options.proxyUrl,
  };

  const agent = await AgentCtor.create(agentConfig);
  if (clientType === 'ANTIGRAVITY' && enableTools) {
    agent.tools = GEMINI_CLI_TOOLS;
  }
  return agent;
}

/**
 * Check if Agent can be instantiated (always true once bundled).
 */
export function isAgentAvailable(): boolean {
  return typeof ImportedAgent === 'function' || (typeof window !== 'undefined' && !!window.Agent);
}
