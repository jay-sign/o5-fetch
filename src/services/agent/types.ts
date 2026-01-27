/**
 * Agent Types - Core interfaces for LLM integration
 * 
 * Defines the contract between frontend and any LLM backend.
 * 
 * IMPORTANT: Field names use camelCase to match agent.js output.
 */

import type { Message, ResponseMode, Source, ImageSource, GroundingMetadata } from '@/types/conversation';

/**
 * Stream chunk from LLM
 * Each chunk can contain partial text, thoughts, grounding, or control signals.
 * 
 * NOTE: Uses camelCase to match agent.js StreamChunk class.
 */
export interface StreamChunk {
  /** Partial answer text */
  text?: string;
  /** Partial reasoning/thought text (shown in UI) */
  thought?: string;
  /** Thought category (e.g., "Planning", "Analyzing") - camelCase to match agent.js */
  thoughtTopic?: string;
  /** Completion signal - camelCase to match agent.js */
  finishReason?: string;
  /** Error message */
  error?: string;
  /** Grounding metadata (sources, citations) */
  grounding?: GroundingMetadata;
}

/**
 * Callbacks for streaming agent responses
 * The agent calls these to update UI in real-time.
 */
export interface AgentCallbacks {
  /** Called when agent produces thinking content (shown in UI) */
  onThinking: (topic: string | undefined, thought: string) => void;
  
  /** Called with search queries (research transparency) */
  onSearchQueries?: (queries: string[]) => void;
  
  /** Called when a source is found */
  onSource: (source: Source) => void;
  
  /** Called when an image is found */
  onImage: (image: ImageSource) => void;
  
  /** Called when content/answer streams in */
  onContent: (content: string) => void;
  
  /** Called with grounding metadata (citations, sources) */
  onGrounding?: (grounding: GroundingMetadata) => void;
  
  /** Called when artifact starts - returns artifact ID */
  onArtifactStart: (name: string) => string;
  
  /** Called when artifact content streams in */
  onArtifactContent: (artifactId: string, content: string) => void;
  
  /** Called when artifact completes */
  onArtifactComplete: (artifactId: string) => void;
  
  /** Called when response is complete */
  onComplete: () => void;
  
  /** Called on error */
  onError: (error: string) => void;
  
  /** Called once the orchestrator resolves the effective mode for this request */
  onResolvedMode?: (mode: ResponseMode) => void;

  /** Called when deep research pipeline actually starts (not just selected) */
  onResearchStarted?: () => void;
}

/**
 * File data for multimodal input
 */
export interface FileData {
  data: string; // base64 encoded
  mimeType: string;
  name?: string;
}

/**
 * Agent request configuration
 */
export interface AgentRequest {
  messages: Message[];
  mode: ResponseMode;
  abortSignal?: AbortSignal;
  /** Files/images to include with the request */
  files?: FileData[];
  /** Whether deep research has already been used in this conversation */
  hasUsedResearch?: boolean;
  /** Partial generation context for continuation (from a failed message) */
  continuationContext?: string;
}

/**
 * Agent service interface
 */
export interface AgentService {
  run(request: AgentRequest, callbacks: AgentCallbacks): Promise<void>;
}

/**
 * Process stream chunk and route to callbacks
 * 
 * IMPORTANT: Emits thought even if only topic is present (topic-only chunks).
 * This ensures stage transitions are visible in the UI.
 */
export function processStreamChunk(
  chunk: StreamChunk,
  callbacks: AgentCallbacks
): { done: boolean } {
  if (chunk.error) {
    callbacks.onError(chunk.error);
    return { done: true };
  }

  // Emit thought if we have thought content OR a new topic (topic-only chunks)
  if (chunk.thought || chunk.thoughtTopic) {
    callbacks.onThinking(chunk.thoughtTopic, chunk.thought ?? '');
  }

  if (chunk.text) {
    callbacks.onContent(chunk.text);
  }
  
  if (chunk.grounding) {
    callbacks.onGrounding?.(chunk.grounding);
  }

  if (chunk.finishReason) {
    return { done: true };
  }

  return { done: false };
}
