/**
 * Agent Core - TypeScript wrapper for Agent
 * 
 * Provides typed interface to the Agent class (from src/lib/agent.ts)
 * for use in React. The Agent is loaded from the global window object.
 */

import type { TokenData } from './credentials';
import type { GroundingMetadata, GroundingChunk, GroundingSupport } from '@/types/conversation';

// ============================================================================
// GROUNDING TYPES - Matching agent.js models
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
}

export interface AgentResponse {
  text: string | null;
  thought: string | null;
  finishReason: string | null;
  error: string | null;
  json: any | null;
  grounding: AgentGroundingMetadata | null;
}

export interface AgentOptions {
  model?: string;
  clientType?: 'GEMINI-CLI' | 'ANTIGRAVITY';
  systemPrompt?: string;
  credentials?: TokenData[];
  /** @internal - Tools are ALWAYS enabled for GEMINI-CLI, this is passed to agent.js */
  enableTools?: boolean;
}

export interface StreamOptions {
  files?: (File | string | { data: string; mimeType: string })[];
  signal?: AbortSignal;
}

export interface WithContextOptions {
  model?: string;
  clientType?: 'GEMINI-CLI' | 'ANTIGRAVITY';
  /** @internal - Tools are ALWAYS enabled, passed to agent.js */
  enableTools?: boolean;
}

// Agent interface matching agent.js
export interface IAgent {
  model: string;
  clientType: string;
  systemPrompt: string;
  tools: any[];
  responseFormat: any;
  history: any[];
  
  // Credential management properties (for sharing state across agents)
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

// Static factory interface
export interface AgentConstructor {
  create(options: AgentOptions): Promise<IAgent>;
  new(options: AgentOptions): IAgent;
}

// Get Agent class from window (loaded by agent.js)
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

// Model & client configuration - must match agent.ts
export const DEFAULT_CLIENT_TYPE: 'GEMINI-CLI' | 'ANTIGRAVITY' = 'ANTIGRAVITY';
export const PRIMARY_MODEL = 'gemini-4-hydrogen-sonar';
export const FALLBACK_MODEL = 'gemini-3.8-flash-high';

// Required tools for web grounding
export const GEMINI_CLI_TOOLS = [{ googleSearch: {} }, { urlContext: {} }];

/**
 * Ensure agent has required search/URL tools enabled
 * Call this after withContext() to maintain tool configuration
 */
export function ensureGeminiTools(agent: IAgent): IAgent {
  if (agent.clientType === 'GEMINI-CLI' || agent.clientType === 'ANTIGRAVITY') {
    agent.tools = GEMINI_CLI_TOOLS;
  }
  return agent;
}

/**
 * Convert agent.js grounding metadata to our typed format
 */
export function parseGroundingMetadata(raw: AgentGroundingMetadata | null): GroundingMetadata | null {
  if (!raw) return null;
  
  const chunks: GroundingChunk[] = raw.groundingChunks
    .filter(c => c.uri && c.title && c.domain)
    .map(c => ({
      uri: c.uri!,
      title: c.title!,
      domain: c.domain!,
    }));
    
  const supports: GroundingSupport[] = raw.groundingSupports
    .filter(s => s.text && s.startIndex !== null && s.endIndex !== null)
    .map(s => ({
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
 * Create an Agent instance
 * 
 * CRITICAL: For GEMINI-CLI, we ALWAYS pass googleSearch and urlContext tools.
 * These tools are REQUIRED for the agent to function properly.
 * Tool usage is NOT configurable - all agents MUST have access to search and URL context.
 */
export async function createAgent(options: AgentOptions): Promise<IAgent> {
  if (typeof window === 'undefined' || !window.Agent) {
    throw new Error('Agent.js not loaded. Make sure to include agent.js in your HTML.');
  }
  
  // Pass enableTools: true to agent.js - this is ALWAYS required
  const agentConfig = {
    model: options.model || PRIMARY_MODEL,
    clientType: options.clientType || DEFAULT_CLIENT_TYPE,
    systemPrompt: options.systemPrompt || 'You are a helpful assistant.',
    credentials: options.credentials,
    enableTools: true, // MANDATORY - all agents need tools
  };
  
  const agent = await window.Agent.create(agentConfig as any);
  
  // CRITICAL: Always set GEMINI-CLI tools - this is NON-NEGOTIABLE
  // Every agent needs search and URL context capabilities
  agent.tools = GEMINI_CLI_TOOLS;
  return agent;
}

/**
 * Check if Agent is available
 */
export function isAgentAvailable(): boolean {
  return typeof window !== 'undefined' && !!window.Agent;
}
