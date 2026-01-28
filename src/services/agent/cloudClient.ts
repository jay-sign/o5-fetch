/**
 * Cloud Agent Client
 * 
 * Provides a unified interface to call the agent edge functions.
 * Handles SSE streaming, event parsing, and callback routing.
 * 
 * This replaces the client-side agent logic with server-side execution.
 */

import type { Message, ResponseMode, Source, ImageSource, GroundingMetadata } from '@/types/conversation';
import type { AgentCallbacks } from './types';

// ============================================================================
// TYPES
// ============================================================================

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  artifacts?: Array<{ name: string; content: string }>;
}

interface SSEEvent {
  event: string;
  data: unknown;
}

// ============================================================================
// SSE PARSER
// ============================================================================

async function* parseSSE(reader: ReadableStreamDefaultReader<Uint8Array>): AsyncGenerator<SSEEvent> {
  const decoder = new TextDecoder();
  let buffer = '';
  
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    
    // Parse SSE events
    const lines = buffer.split('\n');
    buffer = lines.pop() || ''; // Keep incomplete line in buffer
    
    let currentEvent = '';
    let currentData = '';
    
    for (const line of lines) {
      if (line.startsWith('event: ')) {
        currentEvent = line.slice(7).trim();
      } else if (line.startsWith('data: ')) {
        currentData = line.slice(6);
      } else if (line === '' && currentEvent && currentData) {
        try {
          yield { event: currentEvent, data: JSON.parse(currentData) };
        } catch (e) {
          console.warn('[SSE] Failed to parse data:', currentData);
        }
        currentEvent = '';
        currentData = '';
      }
    }
  }
}

// ============================================================================
// CHAT FUNCTION
// ============================================================================

export async function runChat(
  messages: Message[],
  callbacks: AgentCallbacks,
  options: {
    mode?: ResponseMode;
    hasUsedResearch?: boolean;
    files?: Array<{ data: string; mimeType: string }>;
    continuationContext?: string;
    abortSignal?: AbortSignal;
  } = {}
): Promise<void> {
  const { mode = 'chat', hasUsedResearch, files, continuationContext, abortSignal } = options;
  
  // Convert messages to chat format
  const chatMessages: ChatMessage[] = messages.map(m => ({
    role: m.role,
    content: m.content,
    artifacts: m.artifacts?.map(a => ({ name: a.name, content: a.content })),
  }));
  
  const baseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  
  try {
    const response = await fetch(`${baseUrl}/functions/v1/agent-chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${anonKey}`,
      },
      body: JSON.stringify({
        messages: chatMessages,
        mode,
        hasUsedResearch,
        files,
        continuationContext,
      }),
      signal: abortSignal,
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
      callbacks.onError(errorData.error || 'Failed to start chat');
      callbacks.onComplete();
      return;
    }
    
    // Check for redirect to research
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      if (data.redirect === 'research') {
        // Redirect to research endpoint
        callbacks.onResolvedMode?.('research');
        callbacks.onResearchStarted?.();
        await runResearch(messages, callbacks, { ...options, mode: 'research' });
        return;
      }
    }
    
    // Notify mode
    callbacks.onResolvedMode?.('chat');
    
    // Stream SSE response
    if (!response.body) {
      callbacks.onError('No response body');
      callbacks.onComplete();
      return;
    }
    
    const reader = response.body.getReader();
    let hasContent = false;
    
    for await (const event of parseSSE(reader)) {
      if (abortSignal?.aborted) break;
      
      switch (event.event) {
        case 'thinking': {
          const { topic, thought } = event.data as { topic: string; thought: string };
          callbacks.onThinking(topic, thought);
          break;
        }
        case 'content': {
          const { text } = event.data as { text: string };
          hasContent = true;
          callbacks.onContent(text);
          break;
        }
        case 'grounding': {
          const grounding = event.data as GroundingMetadata;
          if (grounding.webSearchQueries?.length) {
            callbacks.onSearchQueries?.(grounding.webSearchQueries);
          }
          callbacks.onGrounding?.(grounding);
          
          // Add sources from grounding
          for (const chunk of grounding.groundingChunks || []) {
            if (chunk.uri) {
              callbacks.onSource({
                id: crypto.randomUUID(),
                url: chunk.uri,
                title: chunk.title || chunk.domain || 'Source',
                siteName: chunk.domain || new URL(chunk.uri).hostname,
                type: 'other',
                timestamp: Date.now(),
              });
            }
          }
          break;
        }
        case 'error': {
          const { error } = event.data as { error: string };
          callbacks.onError(error);
          break;
        }
        case 'finish':
        case 'done':
          break;
      }
    }
    
    if (!hasContent) {
      callbacks.onContent("I couldn't generate a response. Please try again.");
    }
    
    callbacks.onComplete();
    
  } catch (error) {
    if ((error as Error).name === 'AbortError') {
      callbacks.onComplete();
      return;
    }
    
    console.error('[CloudAgent] Chat error:', error);
    callbacks.onError((error as Error).message || 'Chat failed');
    callbacks.onComplete();
  }
}

// ============================================================================
// RESEARCH FUNCTION
// ============================================================================

export async function runResearch(
  messages: Message[],
  callbacks: AgentCallbacks,
  options: {
    mode?: ResponseMode;
    continuationContext?: string;
    abortSignal?: AbortSignal;
  } = {}
): Promise<void> {
  const { continuationContext, abortSignal } = options;
  
  // Get last user message as query
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  if (!lastUser) {
    callbacks.onError('No user message found');
    callbacks.onComplete();
    return;
  }
  
  const query = lastUser.content;
  
  // Convert messages to chat format for context
  const chatMessages: ChatMessage[] = messages.map(m => ({
    role: m.role,
    content: m.content,
    artifacts: m.artifacts?.map(a => ({ name: a.name, content: a.content })),
  }));
  
  const baseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  
  try {
    callbacks.onResolvedMode?.('research');
    callbacks.onResearchStarted?.();
    
    const response = await fetch(`${baseUrl}/functions/v1/agent-research`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${anonKey}`,
      },
      body: JSON.stringify({
        query,
        messages: chatMessages,
        continuationContext,
      }),
      signal: abortSignal,
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
      callbacks.onError(errorData.error || 'Failed to start research');
      callbacks.onComplete();
      return;
    }
    
    if (!response.body) {
      callbacks.onError('No response body');
      callbacks.onComplete();
      return;
    }
    
    const reader = response.body.getReader();
    const artifactIds = new Map<string, string>(); // Server ID -> Client ID
    
    for await (const event of parseSSE(reader)) {
      if (abortSignal?.aborted) break;
      
      switch (event.event) {
        case 'thinking': {
          const { topic, thought } = event.data as { topic: string; thought: string };
          callbacks.onThinking(topic, thought);
          break;
        }
        case 'searchQueries': {
          const { queries } = event.data as { queries: string[] };
          callbacks.onSearchQueries?.(queries);
          break;
        }
        case 'source': {
          const source = event.data as Source;
          callbacks.onSource({
            ...source,
            id: source.id || crypto.randomUUID(),
            timestamp: source.timestamp || Date.now(),
          });
          break;
        }
        case 'grounding': {
          const grounding = event.data as GroundingMetadata;
          callbacks.onGrounding?.(grounding);
          
          // Add sources from grounding
          for (const chunk of grounding.groundingChunks || []) {
            if (chunk.uri) {
              callbacks.onSource({
                id: crypto.randomUUID(),
                url: chunk.uri,
                title: chunk.title || chunk.domain || 'Source',
                siteName: chunk.domain || new URL(chunk.uri).hostname,
                type: 'other',
                timestamp: Date.now(),
              });
            }
          }
          break;
        }
        case 'image': {
          const image = event.data as ImageSource;
          callbacks.onImage(image);
          break;
        }
        case 'artifactStart': {
          const { id, name } = event.data as { id: string; name: string };
          const clientId = callbacks.onArtifactStart(name);
          artifactIds.set(id, clientId);
          break;
        }
        case 'artifactContent': {
          const { id, content } = event.data as { id: string; content: string };
          const clientId = artifactIds.get(id);
          if (clientId) {
            callbacks.onArtifactContent(clientId, content);
          }
          break;
        }
        case 'artifactComplete': {
          const { id } = event.data as { id: string };
          const clientId = artifactIds.get(id);
          if (clientId) {
            callbacks.onArtifactComplete(clientId);
          }
          break;
        }
        case 'error': {
          const { error } = event.data as { error: string };
          callbacks.onError(error);
          break;
        }
        case 'done':
          break;
      }
    }
    
    callbacks.onComplete();
    
  } catch (error) {
    if ((error as Error).name === 'AbortError') {
      callbacks.onComplete();
      return;
    }
    
    console.error('[CloudAgent] Research error:', error);
    callbacks.onError((error as Error).message || 'Research failed');
    callbacks.onComplete();
  }
}

// ============================================================================
// UNIFIED ORCHESTRATOR
// ============================================================================

export class CloudOrchestrator {
  private isInitialized = false;
  
  async initialize(): Promise<boolean> {
    // Check if edge functions are available
    const baseUrl = import.meta.env.VITE_SUPABASE_URL;
    if (!baseUrl) {
      console.warn('[CloudOrchestrator] No Supabase URL configured');
      return false;
    }
    
    this.isInitialized = true;
    console.log('[CloudOrchestrator] Initialized');
    return true;
  }
  
  async run(
    messages: Message[],
    mode: ResponseMode,
    callbacks: AgentCallbacks,
    config: {
      forceMode?: ResponseMode;
      abortSignal?: AbortSignal;
      files?: Array<{ data: string; mimeType: string }>;
      hasUsedResearch?: boolean;
      continuationContext?: string;
    } = {}
  ): Promise<void> {
    const { forceMode, abortSignal, files, hasUsedResearch, continuationContext } = config;
    
    if (!await this.initialize()) {
      callbacks.onError('Failed to initialize. Please check your connection.');
      return;
    }
    
    const actualMode = forceMode || mode;
    
    if (actualMode === 'research') {
      await runResearch(messages, callbacks, {
        mode: actualMode,
        continuationContext,
        abortSignal,
      });
    } else {
      await runChat(messages, callbacks, {
        mode: actualMode,
        hasUsedResearch,
        files,
        continuationContext,
        abortSignal,
      });
    }
  }
  
  clearMemory(): void {
    // No-op for cloud - memory is managed server-side
  }
}

// ============================================================================
// SINGLETON
// ============================================================================

let orchestratorInstance: CloudOrchestrator | null = null;

export function getCloudOrchestrator(): CloudOrchestrator {
  if (!orchestratorInstance) {
    orchestratorInstance = new CloudOrchestrator();
  }
  return orchestratorInstance;
}

export function resetCloudOrchestrator(): void {
  orchestratorInstance = null;
}
