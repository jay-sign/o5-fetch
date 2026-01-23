/**
 * Research Pipeline - Multi-Stage Agentic Research
 * 
 * ARCHITECTURE:
 * 1. PLAN     → Create research strategy (JSON)
 * 2. GATHER   → Hybrid search: Gemini grounding + Custom search
 * 3. RESEARCH → Deep investigation with tools
 * 4. ANALYZE  → Pattern recognition (JSON)
 * 5. CRITIQUE → Quality evaluation (JSON) - RARELY loops back
 * 6. SYNTHESIZE → Narrative structure (JSON)
 * 7. WRITE    → Polished artifact (markdown)
 * 
 * KEY IMPROVEMENTS:
 * - User-friendly thinking messages (no technical jargon)
 * - All sub-agent thoughts are streamed to UI
 * - Strict termination conditions to prevent loops
 * - Graceful failure handling
 * - Fallback model support for all stages
 * - Shared credential pool across all agents
 */

import type { Source, Message } from '@/types/conversation';
import type { AgentCallbacks } from './types';
import { createAgent, GEMINI_CLI_TOOLS, type IAgent, type AgentGroundingMetadata } from './agentCore';
import { getCredentials, type TokenData } from './credentials';
import { getSearchService, type EnrichedSource } from '../search/searchCore';
import { GroundingAccumulator } from './groundingAccumulator';
import {
  PLANNING_SCHEMA,
  ANALYSIS_SCHEMA,
  CRITIQUE_SCHEMA,
  SYNTHESIS_SCHEMA,
  SYSTEM_PROMPTS,
  parseStructuredResponse,
  buildConversationSummary,
  type ResearchPlan,
  type AnalysisResult,
  type CritiqueResult,
  type SynthesisResult,
} from './schemas';

// ============================================================================
// STAGE LABELS - Simple one-word labels for clean UI
// ============================================================================

/**
 * Simple one-word stage labels.
 * Model's actual thoughtTopic is preferred when available.
 */
const STAGE_LABELS = {
  researching: 'Researching',   // Initial/default
  planning: 'Planning',
  searching: 'Searching',
  investigating: 'Investigating',
  analyzing: 'Analyzing',
  critiquing: 'Critiquing',
  synthesizing: 'Synthesizing',
  writing: 'Writing',
} as const;

// ============================================================================
// CONFIGURATION
// ============================================================================

export type ResearchStage = 
  | 'planning'
  | 'gathering'
  | 'researching'
  | 'analyzing'
  | 'critiquing'
  | 'synthesizing'
  | 'writing';

interface StageConfig {
  model: string;
  fallbackModel: string; // All stages now have fallback
}

// Primary model with fallback for all stages
const PRIMARY_MODEL = 'gemini-3-pro-preview';
const FALLBACK_MODEL = 'gemini-3-flash-preview';

// All stages use the same primary model with fallback support
const STAGE_CONFIGS: Record<ResearchStage, StageConfig> = {
  planning:     { model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL },
  gathering:    { model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL },
  researching:  { model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL },
  analyzing:    { model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL },
  critiquing:   { model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL },
  synthesizing: { model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL },
  writing:      { model: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL },
};

// STRICT: Maximum iterations
const MAX_RESEARCH_ITERATIONS = 2;

// Confidence threshold
const CONFIDENCE_THRESHOLD = 0.6;

// Minimum sources
const MIN_SOURCE_THRESHOLD = 5;

// ============================================================================
// RESEARCH CONTEXT
// ============================================================================

interface ResearchContext {
  query: string;
  conversationSummary: string;
  plan: ResearchPlan | null;
  grounding: GroundingAccumulator;
  findings: string;
  analysis: AnalysisResult | null;
  critique: CritiqueResult | null;
  synthesis: SynthesisResult | null;
  imageSources: EnrichedSource[];
  iteration: number;
}

// ============================================================================
// RESEARCH PIPELINE
// ============================================================================

export class ResearchPipeline {
  private credentials: TokenData[];
  private agentCache: Map<string, IAgent> = new Map();
  private primaryAgent: IAgent | null = null; // Share credential state across all agents
  private allCredentialsExhausted = false;
  private usingFallbackModel = false; // Track if we've switched to fallback globally
  
  constructor() {
    this.credentials = getCredentials('GEMINI-CLI');
  }
  
  /**
   * Get or create an agent for a specific stage.
   * All agents share the same credential pool state via the primary agent.
   * Supports automatic fallback to flash model when pro is rate limited.
   */
  private async getAgent(stage: ResearchStage, systemPrompt: string, useFallback: boolean = false): Promise<IAgent> {
    const config = STAGE_CONFIGS[stage];
    // Use fallback if explicitly requested OR if we've globally switched to fallback
    const shouldUseFallback = useFallback || this.usingFallbackModel;
    const modelToUse = shouldUseFallback ? config.fallbackModel : config.model;
    const cacheKey = `${stage}-${modelToUse}`;
    
    // Create primary agent if not exists - this holds the shared credential state
    if (!this.primaryAgent) {
      this.primaryAgent = await createAgent({
        model: modelToUse,
        clientType: 'GEMINI-CLI',
        systemPrompt: '',
        credentials: this.credentials,
      });
    }
    
    if (!this.agentCache.has(cacheKey)) {
      const agent = await createAgent({
        model: modelToUse,
        clientType: 'GEMINI-CLI',
        systemPrompt,
        credentials: this.credentials,
      });
      this.agentCache.set(cacheKey, agent);
    }
    
    const agent = this.agentCache.get(cacheKey)!;
    
    // Sync credential state from primary agent to ensure all agents share exhausted state
    if (this.primaryAgent && agent !== this.primaryAgent) {
      agent.credentialPool = this.primaryAgent.credentialPool;
      agent.credentials = this.primaryAgent.credentials;
      if ('_credentialIndex' in this.primaryAgent) {
        (agent as any)._credentialIndex = (this.primaryAgent as any)._credentialIndex;
      }
      if ('_exhaustedCreds' in this.primaryAgent) {
        (agent as any)._exhaustedCreds = (this.primaryAgent as any)._exhaustedCreds;
      }
    }
    
    const contextualAgent = agent.withContext(systemPrompt, {
      model: modelToUse,
      clientType: 'GEMINI-CLI',
    });
    
    // ALWAYS set tools - this is mandatory for all agents
    contextualAgent.tools = GEMINI_CLI_TOOLS;
    return contextualAgent;
  }
  
  /**
   * Check if an error is a rate limit (429) error
   */
  private isRateLimitError(error: unknown): boolean {
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      return msg.includes('429') || 
             msg.includes('rate') || 
             msg.includes('exhausted') ||
             msg.includes('quota') ||
             msg.includes('resource_exhausted') ||
             msg.includes('all api credentials');
    }
    return false;
  }
  
  /**
   * Check if all credentials are exhausted
   */
  private isAllCredentialsExhausted(error: unknown): boolean {
    if (error instanceof Error) {
      return error.message.toLowerCase().includes('all api credentials exhausted');
    }
    return false;
  }
  
  /**
   * Switch to fallback model globally
   */
  private switchToFallbackModel(callbacks: AgentCallbacks): void {
    if (!this.usingFallbackModel) {
      console.log('[Pipeline] Switching to fallback model (gemini-3-flash-preview) for all stages');
      this.usingFallbackModel = true;
      callbacks.onThinking('Switching', 'Using faster model due to rate limits...');
      
      // Clear cache to force new agents with fallback model
      this.agentCache.clear();
      this.primaryAgent = null;
    }
  }
  
  private resetCredentialPools(): void {
    this.allCredentialsExhausted = false;
    this.usingFallbackModel = false;
    for (const agent of this.agentCache.values()) {
      if (typeof agent.resetCredentialPool === 'function') {
        agent.resetCredentialPool();
      }
    }
    if (this.primaryAgent && typeof this.primaryAgent.resetCredentialPool === 'function') {
      this.primaryAgent.resetCredentialPool();
    }
  }
  
  /**
   * Clear the agent cache to free memory
   */
  clearCache(): void {
    this.agentCache.clear();
    this.primaryAgent = null;
    this.allCredentialsExhausted = false;
    this.usingFallbackModel = false;
  }
  
  /**
   * Main entry point - runs the complete pipeline
   */
  async run(
    query: string,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal,
    conversationContext?: Message[]
  ): Promise<void> {
    const checkAbort = () => {
      if (abortSignal?.aborted) throw new Error('Research cancelled');
    };
    
    // Create grounding accumulator with real-time streaming
    const grounding = new GroundingAccumulator({
      onSource: callbacks.onSource,
      onQueries: callbacks.onSearchQueries,
      onGrounding: callbacks.onGrounding,
    });
    
    const context: ResearchContext = {
      query,
      conversationSummary: buildConversationSummary(conversationContext || []),
      plan: null,
      grounding,
      findings: '',
      analysis: null,
      critique: null,
      synthesis: null,
      imageSources: [],
      iteration: 0,
    };
    
    // Track if we've started an artifact (for cleanup)
    let artifactStarted = false;
    const safeCallbacks: AgentCallbacks = {
      ...callbacks,
      onArtifactStart: (name) => {
        artifactStarted = true;
        return callbacks.onArtifactStart(name);
      },
    };
    
    try {
      this.resetCredentialPools();
      
      // Initial state - single "Researching" label until model produces thoughts
      safeCallbacks.onThinking(STAGE_LABELS.researching, '');
      
      // Stage 1: Planning (with timeout protection)
      context.plan = await this.runWithTimeout(
        'planning',
        () => this.runStageWithFallback(
          'planning',
          () => this.runPlanning(context, safeCallbacks, abortSignal),
          safeCallbacks
        ),
        60000 // 60 second timeout for planning
      );
      checkAbort();
      
      // Stage 2: Gathering (with timeout)
      await this.runWithTimeout(
        'gathering',
        () => this.runStageWithFallback(
          'gathering',
          () => this.runGathering(context, safeCallbacks, abortSignal),
          safeCallbacks
        ),
        120000 // 2 minute timeout for gathering
      );
      checkAbort();
      
      // Stage 3: Deep research (with timeout)
      context.iteration = 1;
      context.findings = await this.runWithTimeout(
        'researching',
        () => this.runStageWithFallback(
          'researching',
          () => this.runResearching(context, safeCallbacks, abortSignal),
          safeCallbacks
        ),
        90000 // 90 second timeout
      );
      checkAbort();
      
      // Stage 4: Analysis (with timeout)
      context.analysis = await this.runWithTimeout(
        'analyzing',
        () => this.runStageWithFallback(
          'analyzing',
          () => this.runAnalysis(context, safeCallbacks, abortSignal),
          safeCallbacks
        ),
        60000 // 60 second timeout
      );
      checkAbort();
      
      // Stage 5: Critique (with timeout)
      context.critique = await this.runWithTimeout(
        'critiquing',
        () => this.runStageWithFallback(
          'critiquing',
          () => this.runCritique(context, safeCallbacks, abortSignal),
          safeCallbacks
        ),
        60000 // 60 second timeout
      );
      checkAbort();
      
      // Loop control: Only continue for CRITICAL gaps
      if (this.shouldContinueResearch(context)) {
        safeCallbacks.onThinking(STAGE_LABELS.searching, '');
        
        context.iteration = 2;
        
        // Additional gathering (with timeout)
        await this.runWithTimeout(
          'gathering (additional)',
          () => this.runStageWithFallback(
            'gathering',
            () => this.runAdditionalGathering(
              context.critique!.additionalQueries || [],
              context,
              safeCallbacks,
              abortSignal
            ),
            safeCallbacks
          ),
          90000 // 90 second timeout
        );
        checkAbort();
        
        // Additional research
        context.findings = await this.runWithTimeout(
          'researching (additional)',
          () => this.runStageWithFallback(
            'researching',
            () => this.runResearching(context, safeCallbacks, abortSignal),
            safeCallbacks
          ),
          90000
        );
        checkAbort();
        
        context.analysis = await this.runWithTimeout(
          'analyzing (additional)',
          () => this.runStageWithFallback(
            'analyzing',
            () => this.runAnalysis(context, safeCallbacks, abortSignal),
            safeCallbacks
          ),
          60000
        );
        checkAbort();
        
        context.critique = await this.runWithTimeout(
          'critiquing (additional)',
          () => this.runStageWithFallback(
            'critiquing',
            () => this.runCritique(context, safeCallbacks, abortSignal),
            safeCallbacks
          ),
          60000
        );
        checkAbort();
      }
      
      // Stage 6: Synthesis (with timeout)
      context.synthesis = await this.runWithTimeout(
        'synthesizing',
        () => this.runStageWithFallback(
          'synthesizing',
          () => this.runSynthesis(context, safeCallbacks, abortSignal),
          safeCallbacks
        ),
        90000 // 90 second timeout
      );
      checkAbort();
      
      // Stage 7: Write artifact (with timeout - longer for writing)
      await this.runWithTimeout(
        'writing',
        () => this.runStageWithFallback(
          'writing',
          () => this.runWriteArtifact(context, safeCallbacks, abortSignal),
          safeCallbacks
        ),
        180000 // 3 minute timeout for writing
      );
      
      safeCallbacks.onComplete();
    } catch (error) {
      if (error instanceof Error && error.message === 'Research cancelled') {
        return;
      }
      
      // Handle "all credentials exhausted" gracefully
      if (this.isAllCredentialsExhausted(error)) {
        console.warn('[Pipeline] All credentials exhausted during research');
        // If we have any findings, try to salvage the research
        if (context.findings || context.grounding.getTotalSourceCount() > 0) {
          console.log('[Pipeline] Attempting to salvage partial research...');
          safeCallbacks.onThinking(STAGE_LABELS.writing, 'Rate limits reached. Wrapping up with collected data...');
          try {
            // Try to complete with what we have
            await this.salvagePartialResearch(context, safeCallbacks, abortSignal);
            safeCallbacks.onComplete();
            return;
          } catch (salvageError) {
            console.error('[Pipeline] Salvage failed:', salvageError);
          }
        }
      }
      
      // Handle timeout errors
      if (error instanceof Error && error.message.includes('timeout')) {
        console.warn('[Pipeline] Stage timed out:', error.message);
        // Try to salvage if we have data
        if (context.findings || context.grounding.getTotalSourceCount() > 0) {
          safeCallbacks.onThinking(STAGE_LABELS.writing, 'Stage timed out. Completing with available data...');
          try {
            await this.salvagePartialResearch(context, safeCallbacks, abortSignal);
            safeCallbacks.onComplete();
            return;
          } catch (salvageError) {
            console.error('[Pipeline] Salvage after timeout failed:', salvageError);
          }
        }
      }
      
      throw error;
    } finally {
      // Clear cache after each research run to free memory
      setTimeout(() => this.clearCache(), 1000);
    }
  }
  
  /**
   * Run a stage with timeout protection
   */
  private async runWithTimeout<T>(
    stageName: string,
    runner: () => Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      let timeoutId: NodeJS.Timeout | null = null;
      let completed = false;
      
      timeoutId = setTimeout(() => {
        if (!completed) {
          completed = true;
          console.warn(`[Pipeline] Stage "${stageName}" timed out after ${timeoutMs}ms`);
          reject(new Error(`Stage "${stageName}" timeout after ${timeoutMs / 1000}s`));
        }
      }, timeoutMs);
      
      runner()
        .then((result) => {
          if (!completed) {
            completed = true;
            if (timeoutId) clearTimeout(timeoutId);
            resolve(result);
          }
        })
        .catch((error) => {
          if (!completed) {
            completed = true;
            if (timeoutId) clearTimeout(timeoutId);
            reject(error);
          }
        });
    });
  }
  
  /**
   * Run a stage with automatic fallback to flash model on rate limit
   */
  private async runStageWithFallback<T>(
    stage: ResearchStage,
    stageRunner: () => Promise<T>,
    callbacks: AgentCallbacks
  ): Promise<T> {
    try {
      return await stageRunner();
    } catch (error) {
      // If rate limited and not already using fallback, switch globally
      if (this.isRateLimitError(error) && !this.usingFallbackModel) {
        console.log(`[Pipeline] Rate limited on ${stage}, switching to fallback model...`);
        this.switchToFallbackModel(callbacks);
        
        // Retry with fallback
        try {
          return await stageRunner();
        } catch (retryError) {
          // If fallback also fails with rate limit, check if all creds exhausted
          if (this.isAllCredentialsExhausted(retryError)) {
            this.allCredentialsExhausted = true;
          }
          throw retryError;
        }
      }
      
      throw error;
    }
  }
  
  /**
   * Attempt to salvage partial research when rate limited
   */
  private async salvagePartialResearch(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<void> {
    // Create minimal synthesis if we don't have one
    if (!context.synthesis) {
      context.synthesis = {
        executiveSummary: `Research on "${context.query}" was partially completed due to API limitations.`,
        sections: [],
        limitations: ['Research was truncated due to rate limiting'],
        conclusions: [],
        recommendations: ['Consider retrying later for more comprehensive results'],
      };
    }
    
    // Create minimal analysis if we don't have one
    if (!context.analysis) {
      context.analysis = {
        patterns: [],
        keyInsights: [{ insight: 'Partial analysis based on limited sources', confidence: 'low' as const, implications: [] }],
        agreements: [],
        contradictions: [],
        knowledgeGaps: ['Additional research needed'],
      };
    }
    
    // Create minimal critique if we don't have one
    if (!context.critique) {
      context.critique = {
        strengths: [],
        weaknesses: [{ issue: 'Research incomplete due to rate limiting', severity: 'critical' as const, suggestion: 'Retry later' }],
        missingPerspectives: [],
        claimsNeedingEvidence: [],
        overallConfidence: 0.3,
        recommendations: [],
        needsMoreResearch: false,
        additionalQueries: [],
      };
    }
    
    // Write whatever we have
    await this.runWriteArtifact(context, callbacks, abortSignal);
  }
  
  /**
   * STRICT: Determine if additional research is truly needed
   */
  private shouldContinueResearch(context: ResearchContext): boolean {
    if (context.iteration >= MAX_RESEARCH_ITERATIONS) {
      console.log('[Pipeline] Max iterations reached');
      return false;
    }
    
    if (!context.critique) {
      return false;
    }
    
    if (context.critique.overallConfidence >= CONFIDENCE_THRESHOLD) {
      console.log('[Pipeline] Confidence sufficient:', context.critique.overallConfidence);
      return false;
    }
    
    if (!context.critique.needsMoreResearch) {
      console.log('[Pipeline] Critique says sufficient');
      return false;
    }
    
    if (!context.critique.additionalQueries?.length) {
      console.log('[Pipeline] No additional queries');
      return false;
    }
    
    if (context.grounding.getTotalSourceCount() >= MIN_SOURCE_THRESHOLD * 2) {
      console.log('[Pipeline] Source count sufficient:', context.grounding.getTotalSourceCount());
      return false;
    }
    
    const criticalWeaknesses = context.critique.weaknesses.filter(w => w.severity === 'critical');
    if (criticalWeaknesses.length === 0) {
      console.log('[Pipeline] No critical weaknesses');
      return false;
    }
    
    // Don't continue if we're using fallback model (to preserve quota)
    if (this.usingFallbackModel) {
      console.log('[Pipeline] Using fallback model, skipping additional iteration to preserve quota');
      return false;
    }
    
    console.log('[Pipeline] Critical gaps found, one more iteration');
    return true;
  }
  
  // ==========================================================================
  // STAGE 1: PLANNING
  // ==========================================================================
  
  private async runPlanning(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<ResearchPlan> {
    const agent = await this.getAgent('planning', SYSTEM_PROMPTS.planner);
    agent.responseFormat = PLANNING_SCHEMA;
    
    const contextNote = context.conversationSummary
      ? `\nContext from conversation:\n${context.conversationSummary}\n`
      : '';
    
    const currentYear = new Date().getFullYear();
    
    const prompt = `Create a research plan for: "${context.query}"
${contextNote}
Current year: ${currentYear}. Include this year for timely topics.
Consider multiple perspectives and viewpoints.`;

    let responseText = '';
    
    for await (const chunk of agent.ask(prompt, { signal: abortSignal })) {
      if (abortSignal?.aborted) throw new Error('Research cancelled');
      
      if (chunk.thought || chunk.thoughtTopic) {
        const topic = chunk.thoughtTopic || STAGE_LABELS.planning;
        callbacks.onThinking(topic, chunk.thought ?? '');
      }
      if (chunk.text) {
        responseText += chunk.text;
      }
      if (chunk.error) throw new Error(chunk.error);
    }
    
    return parseStructuredResponse(responseText, {
      coreQuestion: context.query,
      subQuestions: [],
      searchQueries: [{ query: context.query, purpose: 'Main query', priority: 'high' as const }],
      sourceTypes: ['web'],
      perspectives: [],
      successCriteria: [],
    });
  }
  
  // ==========================================================================
  // STAGE 2: GATHERING (Hybrid search)
  // ==========================================================================
  
  private async runGathering(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<void> {
    if (!context.plan) throw new Error('Planning must complete first');
    
    // Phase 1: Gemini grounding
    await this.runGeminiGrounding(context, callbacks, abortSignal);
    
    // Phase 2: Custom search (additive)
    await this.runCustomSearch(context, callbacks, abortSignal);
  }
  
  private async runGeminiGrounding(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<void> {
    const agent = await this.getAgent('gathering', SYSTEM_PROMPTS.researcher);
    agent.responseFormat = null;
    
    const queries = context.plan!.searchQueries
      .sort((a, b) => {
        const order = { high: 0, medium: 1, low: 2 };
        return (order[a.priority] || 2) - (order[b.priority] || 2);
      })
      .slice(0, 6)
      .map(sq => `- ${sq.query}`)
      .join('\n');
    
    const prompt = `Research: "${context.query}"

Core question: ${context.plan!.coreQuestion}

Search angles:
${queries}

Find verified, current information. Cite URLs for all claims.`;

    try {
      for await (const chunk of agent.ask(prompt, { signal: abortSignal })) {
        if (abortSignal?.aborted) throw new Error('Research cancelled');
        
        if (chunk.thought || chunk.thoughtTopic) {
          const topic = chunk.thoughtTopic || STAGE_LABELS.searching;
          callbacks.onThinking(topic, chunk.thought ?? '');
        }
        if (chunk.grounding) {
          context.grounding.addGeminiGrounding(chunk.grounding as AgentGroundingMetadata);
        }
        if (chunk.text) {
          this.extractAndAddUrls(chunk.text, context.grounding);
        }
        if (chunk.error) {
          // Check if it's a rate limit error - throw to trigger fallback
          if (chunk.error.includes('429') || chunk.error.includes('exhausted') || chunk.error.includes('quota')) {
            throw new Error(chunk.error);
          }
          break;
        }
      }
    } catch (error) {
      console.error('[Pipeline] Gemini grounding failed:', error);
      throw error; // Let runStageWithFallback handle it
    }
  }
  
  private async runCustomSearch(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<void> {
    const searchService = getSearchService();
    
    try {
      const initialized = await searchService.initialize();
      if (!initialized) {
        return;
      }
      
      const queries = context.plan!.searchQueries
        .sort((a, b) => {
          const order = { high: 0, medium: 1, low: 2 };
          return (order[a.priority] || 2) - (order[b.priority] || 2);
        })
        .map(sq => sq.query);
      
      if (!queries.includes(context.query)) {
        queries.unshift(context.query);
      }
      
      const searchQueries = [...new Set(queries)].slice(0, 4);
      let errors = 0;
      
      for (let i = 0; i < searchQueries.length; i++) {
        const q = searchQueries[i];
        if (abortSignal?.aborted) throw new Error('Research cancelled');
        
        context.grounding.addSearchQuery(q);
        
        try {
          const results = await searchService.webSearch(q, {
            numResults: 8,
            dateRestrict: 'm6',
            signal: abortSignal,
          });
          
          for (const source of results) {
            context.grounding.addCustomSearchSource(
              source.url,
              source.title,
              source.snippet,
              source.type as Source['type']
            );
          }
          
          // Images for first query only
          if (i === 0) {
            try {
              const images = await searchService.imageSearch(q, {
                numResults: 4,
                imageType: 'photo',
                signal: abortSignal,
              });
              
              for (const img of images) {
                if (!context.imageSources.some(x => x.url === img.url)) {
                  context.imageSources.push(img);
                  callbacks.onImage({
                    id: img.id,
                    url: img.url,
                    thumbnailUrl: img.thumbnail || img.url,
                    title: img.title,
                    width: img.image?.width,
                    height: img.image?.height,
                  });
                }
              }
            } catch (e) {
              console.warn('[Pipeline] Image search failed:', e);
            }
          }
        } catch (e) {
          errors++;
          const msg = e instanceof Error ? e.message : String(e);
          
          if (msg.includes('429') || msg.includes('RateLimit')) {
            break;
          }
          
          if (errors >= 2) {
            break;
          }
        }
      }
    } catch (error) {
      console.error('[Pipeline] Custom search failed:', error);
    }
  }
  
  private async runAdditionalGathering(
    queries: string[],
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<void> {
    // Skip if all credentials are exhausted
    if (this.allCredentialsExhausted) {
      console.log('[Pipeline] Skipping additional gathering - all credentials exhausted');
      return;
    }
    
    const limitedQueries = queries.slice(0, 2);
    
    const agent = await this.getAgent('gathering', SYSTEM_PROMPTS.researcher);
    agent.responseFormat = null;
    
    const prompt = `Address these specific gaps:

${limitedQueries.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Find verified sources and cite URLs.`;

    try {
      for await (const chunk of agent.ask(prompt, { signal: abortSignal })) {
        if (abortSignal?.aborted) throw new Error('Research cancelled');
        
        if (chunk.thought || chunk.thoughtTopic) {
          const topic = chunk.thoughtTopic || STAGE_LABELS.searching;
          callbacks.onThinking(topic, chunk.thought ?? '');
        }
        if (chunk.grounding) {
          context.grounding.addGeminiGrounding(chunk.grounding as AgentGroundingMetadata);
        }
        if (chunk.text) {
          this.extractAndAddUrls(chunk.text, context.grounding);
        }
        if (chunk.error) {
          if (chunk.error.includes('429') || chunk.error.includes('exhausted') || chunk.error.includes('quota')) {
            if (chunk.error.toLowerCase().includes('all api credentials')) {
              this.allCredentialsExhausted = true;
            }
            throw new Error(chunk.error);
          }
          break;
        }
      }
    } catch (e) {
      console.warn('[Pipeline] Additional grounding failed:', e);
      
      if (this.isAllCredentialsExhausted(e)) {
        this.allCredentialsExhausted = true;
        console.log('[Pipeline] All credentials exhausted, continuing with existing sources');
        return;
      }
      
      throw e; // Let runStageWithFallback handle it
    }
    
    // Custom search (limited)
    if (this.allCredentialsExhausted) {
      return;
    }
    
    const searchService = getSearchService();
    try {
      const init = await searchService.initialize();
      if (!init) return;
      
      for (const q of limitedQueries) {
        if (abortSignal?.aborted) throw new Error('Research cancelled');
        
        context.grounding.addSearchQuery(q);
        
        try {
          const results = await searchService.webSearch(q, {
            numResults: 4,
            dateRestrict: 'm6',
            signal: abortSignal,
          });
          
          for (const source of results) {
            context.grounding.addCustomSearchSource(
              source.url,
              source.title,
              source.snippet,
              source.type as Source['type']
            );
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          if (msg.includes('429') || msg.includes('RateLimit')) break;
        }
      }
    } catch (e) {
      console.warn('[Pipeline] Additional search failed:', e);
    }
  }
  
  // ==========================================================================
  // STAGE 3: RESEARCHING
  // ==========================================================================
  
  private async runResearching(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<string> {
    if (!context.plan) throw new Error('Planning must complete first');
    
    const isFollowUp = context.iteration > 1;
    callbacks.onThinking(STAGE_LABELS.investigating, '');
    
    const agent = await this.getAgent('researching', SYSTEM_PROMPTS.researcher);
    agent.responseFormat = null;
    
    const sourcesContext = context.grounding.formatForContext();
    const sourceCount = context.grounding.getTotalSourceCount();
    
    // Build structured sub-questions prompt
    const subQuestions = context.plan.subQuestions.length > 0
      ? context.plan.subQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')
      : '(derive from core question)';
    
    // Build follow-up specific instructions
    const iterNote = isFollowUp
      ? `\n⚠️ FOLLOW-UP RESEARCH (Iteration ${context.iteration})
Focus on addressing gaps identified in previous critique. Do NOT repeat prior findings.
Target these specific gaps:
${context.critique?.additionalQueries?.map((q, i) => `${i + 1}. ${q}`).join('\n') || '(address remaining gaps)'}\n`
      : '';
    
    const prompt = `Conduct deep research for: "${context.query}"
${iterNote}
CORE QUESTION: ${context.plan.coreQuestion}

SUB-QUESTIONS TO ADDRESS:
${subQuestions}

${sourceCount > 0 ? `SOURCES ALREADY FOUND (${sourceCount}):
${sourcesContext}

Build on these sources. Find additional information to fill gaps.` : 'No sources collected yet. Begin comprehensive research.'}

RESEARCH INSTRUCTIONS:
1. Use web search actively to find current, verified information
2. Cite EVERY factual claim with [Source](url) format
3. Cross-reference important claims across multiple sources
4. Note contradictions or disagreements between sources
5. Distinguish facts from opinions from speculation
6. Prioritize authoritative sources (.gov, .edu, major news)

STRUCTURE YOUR FINDINGS:
- Group by sub-question or theme
- Lead with most important discoveries
- Note confidence level for each finding
- Identify remaining gaps

Be thorough but efficient. Quality over quantity.`;

    let findings = '';
    
    try {
      for await (const chunk of agent.ask(prompt, { signal: abortSignal })) {
        if (abortSignal?.aborted) throw new Error('Research cancelled');
        
        if (chunk.thought || chunk.thoughtTopic) {
          const topic = chunk.thoughtTopic || STAGE_LABELS.investigating;
          callbacks.onThinking(topic, chunk.thought ?? '');
        }
        if (chunk.grounding) {
          context.grounding.addGeminiGrounding(chunk.grounding as AgentGroundingMetadata);
        }
        if (chunk.text) {
          findings += chunk.text;
          // Extract any URLs mentioned in the text
          this.extractAndAddUrls(chunk.text, context.grounding);
        }
        if (chunk.error) {
          throw new Error(chunk.error);
        }
      }
    } catch (error) {
      throw error;
    }
    
    // Build comprehensive findings package for analysis
    const finalSourceContext = context.grounding.formatForContext();
    const finalSourceCount = context.grounding.getTotalSourceCount();
    
    return `=== SOURCE INVENTORY (${finalSourceCount} total) ===
${finalSourceContext}

=== RESEARCH FINDINGS ===
${findings}`;
  }
  
  // ==========================================================================
  // STAGE 4: ANALYSIS
  // ==========================================================================
  
  private async runAnalysis(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<AnalysisResult> {
    callbacks.onThinking(STAGE_LABELS.analyzing, '');
    
    const agent = await this.getAgent('analyzing', SYSTEM_PROMPTS.analyst);
    agent.responseFormat = ANALYSIS_SCHEMA;
    
    const iterNote = context.iteration > 1
      ? `\nIteration ${context.iteration} - incorporate new findings with prior analysis. Focus on what's NEW.\n`
      : '';
    
    // Build structured context for the analyst
    const subQuestions = context.plan?.subQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n') || '';
    const sourceCount = context.grounding.getTotalSourceCount();
    const counts = context.grounding.getSourceCounts();
    
    const prompt = `Analyze research for: "${context.query}"
${iterNote}
CORE QUESTION: ${context.plan?.coreQuestion || context.query}

SUB-QUESTIONS TO ADDRESS:
${subQuestions || '(derive from core question)'}

SOURCES COLLECTED: ${sourceCount} total (${counts['gemini-grounding'] || 0} verified, ${counts['custom-search'] || 0} from search)

=== RESEARCH FINDINGS ===
${context.findings}

Analyze these findings to identify patterns, insights, agreements, contradictions, and gaps.
Focus on what the evidence ACTUALLY SHOWS, not speculation.`;

    let responseText = '';
    
    for await (const chunk of agent.ask(prompt, { signal: abortSignal })) {
      if (abortSignal?.aborted) throw new Error('Research cancelled');
      if (chunk.thought || chunk.thoughtTopic) {
        const topic = chunk.thoughtTopic || STAGE_LABELS.analyzing;
        callbacks.onThinking(topic, chunk.thought ?? '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding as AgentGroundingMetadata);
      }
      if (chunk.text) {
        responseText += chunk.text;
      }
      if (chunk.error) throw new Error(chunk.error);
    }
    
    return parseStructuredResponse(responseText, {
      patterns: [],
      agreements: [],
      contradictions: [],
      keyInsights: [{ insight: 'Analysis in progress', confidence: 'medium' as const, implications: [] }],
      knowledgeGaps: [],
    });
  }
  
  // ==========================================================================
  // STAGE 5: CRITIQUE (CONSERVATIVE)
  // ==========================================================================
  
  private async runCritique(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<CritiqueResult> {
    if (!context.analysis) throw new Error('Analysis must complete first');
    
    callbacks.onThinking(STAGE_LABELS.critiquing, '');
    
    const agent = await this.getAgent('critiquing', SYSTEM_PROMPTS.critic);
    agent.responseFormat = CRITIQUE_SCHEMA;
    
    // Build comprehensive analysis summary for critique
    const patternsSummary = context.analysis.patterns.length > 0
      ? context.analysis.patterns.map(p => `• ${p.name}: ${p.description}`).join('\n')
      : '(none identified)';
    
    const insightsSummary = context.analysis.keyInsights.length > 0
      ? context.analysis.keyInsights.map(i => 
          `• [${i.confidence.toUpperCase()}] ${i.insight}${i.implications?.length ? ` → ${i.implications[0]}` : ''}`
        ).join('\n')
      : '(none identified)';
    
    const gapsSummary = context.analysis.knowledgeGaps.length > 0
      ? context.analysis.knowledgeGaps.map(g => `• ${g}`).join('\n')
      : '(none identified)';

    const counts = context.grounding.getSourceCounts();
    const totalSources = context.grounding.getTotalSourceCount();
    
    const iterNote = context.iteration > 1
      ? `\n⚠️ FINAL ITERATION (${context.iteration}/${MAX_RESEARCH_ITERATIONS}). You MUST set needsMoreResearch=false.\n`
      : `\nIteration ${context.iteration}/${MAX_RESEARCH_ITERATIONS}. Only request more research for CRITICAL, BLOCKING gaps.\n`;

    const prompt = `Critique research quality for: "${context.query}"
${iterNote}
CORE QUESTION: ${context.plan?.coreQuestion || context.query}

=== SOURCE COVERAGE ===
Total: ${totalSources} sources
• Verified (Gemini grounding): ${counts['gemini-grounding'] || 0}
• Web search: ${counts['custom-search'] || 0}
• Extracted from text: ${counts['url-extraction'] || 0}

=== ANALYSIS RESULTS ===

PATTERNS IDENTIFIED:
${patternsSummary}

KEY INSIGHTS:
${insightsSummary}

AREAS OF AGREEMENT:
${context.analysis.agreements.length > 0 ? context.analysis.agreements.map(a => `• ${a}`).join('\n') : '(none noted)'}

CONTRADICTIONS:
${context.analysis.contradictions.length > 0 ? context.analysis.contradictions.map(c => `• ${c.claim}`).join('\n') : '(none noted)'}

KNOWLEDGE GAPS:
${gapsSummary}

Evaluate whether this research adequately answers the core question.
Remember: 80% coverage with good sources beats 100% coverage with weak sources.`;

    let responseText = '';
    
    for await (const chunk of agent.ask(prompt, { signal: abortSignal })) {
      if (abortSignal?.aborted) throw new Error('Research cancelled');
      
      if (chunk.thought || chunk.thoughtTopic) {
        const topic = chunk.thoughtTopic || STAGE_LABELS.critiquing;
        callbacks.onThinking(topic, chunk.thought ?? '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding as AgentGroundingMetadata);
      }
      if (chunk.text) {
        responseText += chunk.text;
      }
      if (chunk.error) throw new Error(chunk.error);
    }
    
    const result = parseStructuredResponse<CritiqueResult>(responseText, {
      strengths: [],
      weaknesses: [],
      missingPerspectives: [],
      claimsNeedingEvidence: [],
      overallConfidence: 0.7,
      recommendations: [],
      needsMoreResearch: false,
      additionalQueries: [],
    });
    
    // Override if we have enough sources and confidence
    if (totalSources >= MIN_SOURCE_THRESHOLD && result.overallConfidence >= CONFIDENCE_THRESHOLD) {
      result.needsMoreResearch = false;
    }
    
    // Force false on final iteration
    if (context.iteration >= MAX_RESEARCH_ITERATIONS) {
      result.needsMoreResearch = false;
    }
    
    return result;
  }
  
  // ==========================================================================
  // STAGE 6: SYNTHESIS
  // ==========================================================================
  
  private async runSynthesis(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<SynthesisResult> {
    if (!context.analysis || !context.critique) {
      throw new Error('Analysis and critique must complete first');
    }
    
    callbacks.onThinking(STAGE_LABELS.synthesizing, '');
    
    const agent = await this.getAgent('synthesizing', SYSTEM_PROMPTS.synthesizer);
    agent.responseFormat = SYNTHESIS_SCHEMA;
    
    // Build comprehensive context for synthesis
    const insightsSection = context.analysis.keyInsights.length > 0
      ? context.analysis.keyInsights.map((i, idx) => 
          `${idx + 1}. [${i.confidence.toUpperCase()}] ${i.insight}${i.implications?.length ? `\n   Implications: ${i.implications.join('; ')}` : ''}`
        ).join('\n')
      : '(none identified)';
    
    const patternsSection = context.analysis.patterns.length > 0
      ? context.analysis.patterns.map((p, idx) => 
          `${idx + 1}. ${p.name}: ${p.description}\n   Evidence: ${p.evidence.slice(0, 2).join('; ')}`
        ).join('\n')
      : '(none identified)';
    
    const contradictionsSection = context.analysis.contradictions.length > 0
      ? context.analysis.contradictions.map(c => 
          `• ${c.claim}${c.resolution ? ` → Resolution: ${c.resolution}` : ''}`
        ).join('\n')
      : '(none)';
    
    const strengthsSection = context.critique.strengths.length > 0
      ? context.critique.strengths.map(s => `• ${s}`).join('\n')
      : '(none noted)';
    
    const weaknessesSection = context.critique.weaknesses.length > 0
      ? context.critique.weaknesses.map(w => `• [${w.severity}] ${w.issue}`).join('\n')
      : '(none noted)';
    
    const prompt = `Synthesize research for: "${context.query}"

CORE QUESTION: ${context.plan?.coreQuestion || context.query}

=== ANALYSIS RESULTS ===

KEY INSIGHTS (organize document around these):
${insightsSection}

PATTERNS FOUND:
${patternsSection}

POINTS OF AGREEMENT:
${context.analysis.agreements.length > 0 ? context.analysis.agreements.map(a => `• ${a}`).join('\n') : '(none)'}

CONTRADICTIONS TO ADDRESS:
${contradictionsSection}

KNOWLEDGE GAPS (acknowledge in limitations):
${context.analysis.knowledgeGaps.length > 0 ? context.analysis.knowledgeGaps.map(g => `• ${g}`).join('\n') : '(none)'}

=== QUALITY ASSESSMENT ===
Confidence: ${Math.round(context.critique.overallConfidence * 100)}%
Strengths: 
${strengthsSection}
Weaknesses:
${weaknessesSection}

=== SOURCES ===
Total: ${context.grounding.getTotalSourceCount()} sources collected

Create a comprehensive synthesis that organizes all insights into a clear narrative structure.
The writer will use your output to create the final artifact.`;

    let responseText = '';
    
    for await (const chunk of agent.ask(prompt, { signal: abortSignal })) {
      if (abortSignal?.aborted) throw new Error('Research cancelled');
      
      if (chunk.thought || chunk.thoughtTopic) {
        const topic = chunk.thoughtTopic || STAGE_LABELS.synthesizing;
        callbacks.onThinking(topic, chunk.thought ?? '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding as AgentGroundingMetadata);
      }
      if (chunk.text) {
        responseText += chunk.text;
      }
      if (chunk.error) throw new Error(chunk.error);
    }
    
    return parseStructuredResponse(responseText, {
      executiveSummary: 'Synthesis in progress.',
      sections: [],
      limitations: [],
      conclusions: [],
      recommendations: [],
    });
  }
  
  // ==========================================================================
  // STAGE 7: WRITE ARTIFACT
  // ==========================================================================
  
  private async runWriteArtifact(
    context: ResearchContext,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal
  ): Promise<void> {
    if (!context.synthesis) throw new Error('Synthesis must complete first');
    
    callbacks.onThinking(STAGE_LABELS.writing, '');
    
    const agent = await this.getAgent('writing', SYSTEM_PROMPTS.writer);
    agent.responseFormat = null;
    
    // Build rich context for the writer
    const prompt = this.buildWriterPrompt(context);
    
    const artifactTitle = `Research: ${context.query.slice(0, 50)}${context.query.length > 50 ? '...' : ''}`;
    const artifactId = callbacks.onArtifactStart(artifactTitle);
    
    try {
      for await (const chunk of agent.ask(prompt, { signal: abortSignal })) {
        if (abortSignal?.aborted) {
          callbacks.onArtifactComplete(artifactId);
          throw new Error('Research cancelled');
        }
        
        if (chunk.thought || chunk.thoughtTopic) {
          const topic = chunk.thoughtTopic || STAGE_LABELS.writing;
          callbacks.onThinking(topic, chunk.thought ?? '');
        }
        if (chunk.text) {
          callbacks.onArtifactContent(artifactId, chunk.text);
        }
        if (chunk.error) {
          callbacks.onArtifactComplete(artifactId);
          throw new Error(chunk.error);
        }
      }
      
      callbacks.onArtifactComplete(artifactId);
    } catch (error) {
      callbacks.onArtifactComplete(artifactId);
      throw error;
    }
  }
  
  /**
   * Build a comprehensive prompt for the writer with all accumulated research context
   */
  private buildWriterPrompt(context: ResearchContext): string {
    const counts = context.grounding.getSourceCounts();
    const totalSources = context.grounding.getTotalSourceCount();
    const currentYear = new Date().getFullYear();
    
    // === SEARCH QUERIES (for transparency) ===
    const searchQueries = context.grounding.toGroundingMetadata().webSearchQueries;
    const queriesSection = searchQueries.length > 0
      ? searchQueries.map((q, i) => `${i + 1}. "${q}"`).join('\n')
      : '(none recorded)';
    
    // === SOURCES SECTION ===
    const allSources = context.grounding.getSources();
    const verifiedSources = allSources
      .filter(s => s.origin === 'gemini-grounding')
      .slice(0, 12)
      .map((s, i) => `${i + 1}. [${s.title}](${s.url}) - ${s.domain} ✓${s.snippet ? `\n   "${s.snippet.slice(0, 180)}..."` : ''}`)
      .join('\n');
    
    const additionalSources = allSources
      .filter(s => s.origin !== 'gemini-grounding')
      .slice(0, 10)
      .map((s, i) => `${i + 1}. [${s.title}](${s.url}) - ${s.domain}${s.snippet ? `\n   "${s.snippet.slice(0, 180)}..."` : ''}`)
      .join('\n');
    
    // === ANALYSIS SECTION ===
    const analysisSection = context.analysis ? `
KEY INSIGHTS (include ALL in your document):
${context.analysis.keyInsights.map((i, idx) => `${idx + 1}. [${i.confidence.toUpperCase()}] ${i.insight}${i.implications?.length ? `\n   → Implications: ${i.implications.join('; ')}` : ''}`).join('\n') || '(none identified)'}

PATTERNS DISCOVERED:
${context.analysis.patterns.map((p, idx) => `${idx + 1}. ${p.name}: ${p.description}\n   Evidence: ${p.evidence.slice(0, 3).join('; ')}`).join('\n') || '(none identified)'}

POINTS OF AGREEMENT ACROSS SOURCES:
${context.analysis.agreements.map((a, idx) => `${idx + 1}. ${a}`).join('\n') || '(none identified)'}

CONTRADICTIONS TO ADDRESS:
${context.analysis.contradictions.map((c, idx) => `${idx + 1}. ${c.claim}\n   Sources: ${c.sources.join(', ')}${c.resolution ? `\n   Resolution: ${c.resolution}` : ''}`).join('\n') || '(none identified)'}

KNOWLEDGE GAPS (acknowledge these as limitations):
${context.analysis.knowledgeGaps.map((g, idx) => `${idx + 1}. ${g}`).join('\n') || '(none identified)'}
` : '';

    // === CRITIQUE SECTION ===
    const critiqueSection = context.critique ? `
RESEARCH QUALITY:
- Overall Confidence: ${Math.round(context.critique.overallConfidence * 100)}%
- Strengths: ${context.critique.strengths.slice(0, 3).join('; ') || 'None noted'}
- Weaknesses: ${context.critique.weaknesses.slice(0, 3).map(w => `[${w.severity}] ${w.issue}`).join('; ') || 'None noted'}
- Missing Perspectives: ${context.critique.missingPerspectives.slice(0, 3).join('; ') || 'None noted'}
` : '';

    // === SYNTHESIS SECTION (document structure) ===
    const sections = context.synthesis.sections.length > 0
      ? context.synthesis.sections.map(s => 
          `### ${s.title}\n${s.content}${s.keyTakeaways?.length ? `\n\n**Key Takeaways:**\n${s.keyTakeaways.map(t => `- ${t}`).join('\n')}` : ''}`
        ).join('\n\n')
      : '(create sections based on the key insights and patterns above)';
    
    // === IMAGES ===
    const images = context.imageSources.slice(0, 5)
      .map(img => `- ![${img.title || 'Research image'}](${img.url})`)
      .join('\n');
    
    return `Write a comprehensive, publication-quality research document for:

"${context.query}"

CORE QUESTION: ${context.plan?.coreQuestion || context.query}

Current Year: ${currentYear}
Research Confidence: ${context.critique ? Math.round(context.critique.overallConfidence * 100) : 'N/A'}%
Total Sources: ${totalSources} (${counts['gemini-grounding'] || 0} verified, ${counts['custom-search'] || 0} from search)

================================================================================
EXECUTIVE SUMMARY (use as your opening paragraph)
================================================================================
${context.synthesis.executiveSummary}

================================================================================
SEARCH QUERIES USED (for context)
================================================================================
${queriesSection}

================================================================================
VERIFIED SOURCES - HIGH PRIORITY (cite these first)
================================================================================
${verifiedSources || '(none available)'}

================================================================================
ADDITIONAL SOURCES
================================================================================
${additionalSources || '(none available)'}

================================================================================
ANALYSIS FINDINGS - MUST INCLUDE ALL
================================================================================
${analysisSection}

================================================================================
QUALITY ASSESSMENT
================================================================================
${critiqueSection}

================================================================================
DOCUMENT STRUCTURE - FOLLOW THIS OUTLINE
================================================================================
${sections}

================================================================================
CONCLUSIONS (include at end)
================================================================================
${context.synthesis.conclusions.length > 0 ? context.synthesis.conclusions.map((c, i) => `${i + 1}. ${c}`).join('\n') : '(derive from key insights)'}

================================================================================
LIMITATIONS (acknowledge honestly)
================================================================================
${context.synthesis.limitations.length > 0 ? context.synthesis.limitations.map((l, i) => `${i + 1}. ${l}`).join('\n') : '(note any gaps in coverage)'}

================================================================================
RECOMMENDATIONS (if applicable)
================================================================================
${context.synthesis.recommendations.length > 0 ? context.synthesis.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n') : '(optional)'}

${images ? `================================================================================
IMAGES - INTEGRATE WHERE RELEVANT
================================================================================
${images}` : ''}

================================================================================
WRITING INSTRUCTIONS
================================================================================
1. Start with the executive summary as your opening
2. Follow the DOCUMENT STRUCTURE outline above
3. Include ALL key insights from the analysis
4. Cite sources using [text](url) format for every claim
5. Use clear headings (##, ###) for sections
6. Keep paragraphs short (3-4 sentences)
7. Bold key findings and conclusions
8. Acknowledge limitations honestly
9. End with conclusions and recommendations

Make this publication-ready. The user sees ONLY this artifact.`;
  }
  
  // ==========================================================================
  // HELPERS
  // ==========================================================================
  
  private extractAndAddUrls(text: string, grounding: GroundingAccumulator): void {
    const matches = text.matchAll(/https?:\/\/[^\s\)\]"'<>]+/g);
    for (const match of matches) {
      const url = match[0].replace(/[.,;:]+$/, '');
      grounding.addExtractedUrl(url);
    }
  }
}
