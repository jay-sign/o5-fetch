/**
 * Agent Service - LLM Integration Layer
 * 
 * This module provides the real agent interface using the Gemini API.
 * The orchestrator handles mode detection and routes to appropriate workflows:
 * - Chat mode: Direct conversation with the LLM
 * - Research mode: Multi-stage agentic research pipeline
 * 
 * ## Architecture
 * 
 * ```
 * UI Layer (useChat hook)
 *     ↓
 * agentService.run(request, callbacks)
 *     ↓
 * AgentOrchestrator
 *     ├── Chat Mode → Direct LLM streaming
 *     └── Research Mode → ResearchPipeline
 *                            ├── Plan
 *                            ├── Investigate (with web search)
 *                            ├── Analyze
 *                            ├── Critique
 *                            ├── Synthesize
 *                            └── Generate Artifact
 * ```
 * 
 * ## Usage
 * 
 * ```typescript
 * import { agentService } from '@/services/agent';
 * 
 * await agentService.run(
 *   { messages, mode: 'research', abortSignal },
 *   {
 *     onThinking: (topic, thought) => console.log(`[${topic}]`, thought),
 *     onContent: (text) => console.log(text),
 *     onArtifactStart: (name) => { return generateId(); },
 *     onArtifactContent: (id, content) => { appendToArtifact(id, content); },
 *     onArtifactComplete: (id) => { markComplete(id); },
 *     onComplete: () => console.log('Done!'),
 *     onError: (error) => console.error(error),
 *   }
 * );
 * ```
 */

// Re-export types for convenience
export type { 
  AgentService, 
  AgentCallbacks, 
  AgentRequest,
  StreamChunk,
  FileData,
} from './types';

export { processStreamChunk } from './types';

// Export schemas and types for structured output
export type {
  ResearchPlan,
  AnalysisResult,
  CritiqueResult,
  SynthesisResult,
  ArtifactMetadata,
} from './schemas';

export { 
  PLANNING_SCHEMA,
  ANALYSIS_SCHEMA,
  CRITIQUE_SCHEMA,
  SYNTHESIS_SCHEMA,
  INTENT_SCHEMA,
  SYSTEM_PROMPTS,
  parseStructuredResponse,
  buildArtifactContext,
  buildPartialGenerationContext,
} from './schemas';

// Export credential utilities
// Credentials are now server-side - provide stub functions for compatibility
export const getCredentials = () => [];
export const hasCredentials = () => true; // Always true - credentials are server-side
export const getGeminiCliCredentials = () => [];
export const getAntigravityCredentials = () => [];

// Export model configuration
export { PRIMARY_MODEL, FALLBACK_MODEL, GEMINI_CLI_TOOLS } from './agentCore';

// Export orchestrator for advanced usage
export { getOrchestrator, AgentOrchestrator, resetOrchestrator } from './orchestrator';

// Export research pipeline for testing
export { ResearchPipeline } from './researchPipeline';

// Export the real agent service
export { RealAgentService, realAgent } from './realAgent';

// Default agent service instance - the real implementation
import { realAgent } from './realAgent';
export const agentService = realAgent;
