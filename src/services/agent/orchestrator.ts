/**
 * Agent Orchestrator - Central Controller
 * 
 * Routes requests to either:
 * 1. CHAT - Direct conversation with grounding
 * 2. RESEARCH - Multi-stage pipeline
 * 
 * IMPROVED FEATURES:
 * - Robust intent detection with better signals
 * - User-friendly thinking messages (no technical jargon)
 * - Consistent error handling
 */

import type { Message, ResponseMode } from '@/types/conversation';
import type { AgentCallbacks } from './types';
import { createAgent, GEMINI_CLI_TOOLS, parseGroundingMetadata, PRIMARY_MODEL, FALLBACK_MODEL, type IAgent } from './agentCore';
import { getCredentials, hasCredentials } from './credentials';
import { ResearchPipeline } from './researchPipeline';
import { SYSTEM_PROMPTS, INTENT_SCHEMA, buildArtifactContext, parseStructuredResponse } from './schemas';

// ============================================================================
// INTENT CLASSIFICATION - More Robust Detection
// ============================================================================

const INTENT_CLASSIFIER_PROMPT = `You are o5 Fetch's intent classifier.

Classify whether the user needs deep RESEARCH or quick CHAT.

RESEARCH - In-depth investigation:
• Current events, news, developments
• Complex topics requiring multiple sources
• Real-world questions about politics, economy, science
• Analysis, comparisons, trend analysis
• Questions mentioning recent years
• "Why", "how", "what causes" questions
• Geographic or entity-focused questions

CHAT - Quick interaction:
• Greetings, thanks, acknowledgments
• Follow-ups to previous messages
• References to existing artifacts
• Simple factual lookups
• Creative or coding tasks
• Questions about o5 Fetch itself

DEFAULT: When unclear, classify as "research".`;

// Strong research signals - questions needing depth
const RESEARCH_SIGNALS = [
  // Current events / news
  /\b(what'?s?\s+(happening|going\s+on|the\s+latest|new|news))\b/i,
  /\b(current|recent|latest|breaking|today'?s?)\s+(news|events?|developments?|situation|status|update)\b/i,
  
  // Explicit research intent
  /\b(research|investigate|analyze|analysis|deep\s+dive|in[\s-]?depth|comprehensive)\b/i,
  /\b(explain\s+(in\s+detail|thoroughly)|tell\s+me\s+(everything|all)\s+about)\b/i,
  
  // Comparisons
  /\b(compare|comparison|pros?\s+and\s+cons?|versus|vs\.?|difference\s+between)\b/i,
  
  // Complex questions
  /\b(why\s+(is|are|do|does|did|has|have|was|were))/i,
  /\b(how\s+(does|do|did|is|are|can|could|would|should))/i,
  /\b(what\s+(causes?|led|leads?|is\s+the\s+reason|are\s+the\s+implications))/i,
  
  // Topics requiring depth
  /\b(situation\s+in|crisis|conflict|war|economy|politics|election)\b/i,
  /\b(impact|effects?|consequences|implications|future\s+of)\b/i,
  
  // Year mentions suggest current events - use dynamic regex
  new RegExp(`\\b(${new Date().getFullYear()}|${new Date().getFullYear() + 1}|${new Date().getFullYear() - 1})\\b`, 'i'),
  
  // Geographic/entity focus suggests research
  /\b(in\s+)(india|china|usa|russia|ukraine|iran|israel|europe|asia|africa)/i,
];

// Strong chat signals - quick responses
const CHAT_SIGNALS = [
  // Greetings and closings
  /^(hi|hello|hey|thanks|thank\s+you|ok(ay)?|sure|great|bye|goodbye)\s*[!.,]?\s*$/i,
  /^(hi|hello|hey)\b/i,
  
  // References to prior context
  /\b(this|that|the)\s+(research|report|artifact|document|above|findings?|analysis)\b/i,
  /\b(summarize|summary\s+of|explain)\s+(it|this|that|the|above|what\s+you)\b/i,
  /\b(you\s+(said|mentioned|wrote|explained)|earlier|previous|above|last\s+message)\b/i,
  
  // Creative/coding tasks
  /\b(write|code|create|generate|make|build|design)\s+(me\s+)?(a|an|the|some|this)\b/i,
  /^(can|could|would|will)\s+you\s+(please\s+)?(help|write|make|create|build|code|fix)/i,
  
  // Simple lookups
  /\b(what\s+(is|are)\s+the\s+(capital|population|currency|language|flag))\b/i,
  /\b(define|definition\s+of|meaning\s+of|what\s+does\s+.+\s+mean)\b/i,
  
  // Meta questions
  /\b(who\s+are\s+you|what\s+can\s+you\s+do|help\s+me|how\s+do\s+you\s+work)\b/i,
];

// ============================================================================
// ORCHESTRATOR
// ============================================================================

export interface OrchestratorConfig {
  forceMode?: ResponseMode;
  abortSignal?: AbortSignal;
  /** Files/images to include with the request */
  files?: Array<{ data: string; mimeType: string }>;
}

export class AgentOrchestrator {
  private chatAgent: IAgent | null = null;
  private researchPipeline: ResearchPipeline | null = null;
  private isInitialized = false;
  private usingFallbackModel = false;
  
  async initialize(): Promise<boolean> {
    if (this.isInitialized) return true;
    
    if (!hasCredentials('GEMINI-CLI')) {
      console.warn('[Orchestrator] No credentials');
      return false;
    }
    
    try {
      const credentials = getCredentials('GEMINI-CLI');
      
      this.chatAgent = await createAgent({
        model: PRIMARY_MODEL,
        clientType: 'GEMINI-CLI',
        systemPrompt: SYSTEM_PROMPTS.chat,
        credentials,
      });
      
      this.researchPipeline = new ResearchPipeline();
      this.isInitialized = true;
      
      console.log('[Orchestrator] Initialized with model:', PRIMARY_MODEL);
      return true;
    } catch (error) {
      console.error('[Orchestrator] Init failed:', error);
      return false;
    }
  }
  
  /**
   * Check if an error indicates all credentials are exhausted
   */
  private isAllCredentialsExhausted(error: unknown): boolean {
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      return msg.includes('all api credentials exhausted') ||
             (msg.includes('429') && msg.includes('exhausted'));
    }
    return false;
  }
  
  /**
   * Check if error is a rate limit error
   */
  private isRateLimitError(error: unknown): boolean {
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      return msg.includes('429') || 
             msg.includes('rate') || 
             msg.includes('exhausted') ||
             msg.includes('quota');
    }
    return false;
  }
  
  /**
   * Switch to fallback model for chat
   */
  private async switchToFallbackModel(): Promise<void> {
    if (this.usingFallbackModel) return;
    
    console.log('[Orchestrator] Switching chat to fallback model:', FALLBACK_MODEL);
    this.usingFallbackModel = true;
    
    const credentials = getCredentials('GEMINI-CLI');
    this.chatAgent = await createAgent({
      model: FALLBACK_MODEL,
      clientType: 'GEMINI-CLI',
      systemPrompt: SYSTEM_PROMPTS.chat,
      credentials,
    });
  }
  
  /**
   * Reset to primary model (for new request cycle)
   */
  private resetToPrimaryModel(): void {
    if (!this.usingFallbackModel) return;
    
    console.log('[Orchestrator] Resetting to primary model for new request');
    this.usingFallbackModel = false;
    // Will reinitialize on next chat if needed
    this.chatAgent = null;
  }
  
  /**
   * Detect intent using improved hybrid approach:
   * 1. Fast regex heuristics for clear cases
   * 2. LLM fallback for ambiguous cases
   * 3. Default to research when uncertain
   */
  async detectIntent(query: string, hasArtifacts: boolean): Promise<ResponseMode> {
    const normalizedQuery = query.trim();
    const lowerQuery = normalizedQuery.toLowerCase();
    
    // Very short queries are usually chat
    if (normalizedQuery.length < 8) {
      console.log('[Intent] Short query → chat');
      return 'chat';
    }
    
    // Artifact follow-ups are always chat (strongest signal)
    if (hasArtifacts) {
      for (const pattern of CHAT_SIGNALS) {
        if (pattern.test(query)) {
          console.log('[Intent] Artifact follow-up → chat');
          return 'chat';
        }
      }
    }
    
    // Score research vs chat signals
    let researchScore = 0;
    let chatScore = 0;
    
    for (const pattern of RESEARCH_SIGNALS) {
      if (pattern.test(query)) researchScore++;
    }
    
    for (const pattern of CHAT_SIGNALS) {
      if (pattern.test(query)) chatScore++;
    }
    
    // Clear heuristic winner
    if (researchScore >= 2 && chatScore === 0) {
      console.log('[Intent] Research (score:', researchScore, ')');
      return 'research';
    }
    if (chatScore >= 2 && researchScore === 0) {
      console.log('[Intent] Chat (score:', chatScore, ')');
      return 'chat';
    }
    
    // Simple greetings
    if (/^(hi|hello|hey|thanks|thank you|ok|okay|sure)\b/i.test(lowerQuery)) {
      console.log('[Intent] Greeting → chat');
      return 'chat';
    }
    
    // Questions ending with ? that aren't simple lookups tend to need research
    if (query.endsWith('?') && normalizedQuery.length > 20 && researchScore > 0) {
      console.log('[Intent] Complex question → research');
      return 'research';
    }
    
    // Use LLM with structured output for ambiguous cases
    if (!this.chatAgent) return 'research';
    
    try {
      const classifier = this.chatAgent.withContext(INTENT_CLASSIFIER_PROMPT);
      classifier.tools = GEMINI_CLI_TOOLS;
      classifier.responseFormat = INTENT_SCHEMA;
      
      const response = await classifier.collect(query);
      
      // Parse structured response
      const result = parseStructuredResponse<{ intent: 'research' | 'chat' }>(
        response.text || '',
        { intent: 'research' }
      );
      
      console.log('[Intent] LLM:', result.intent);
      
      return result.intent;
    } catch (error) {
      console.error('[Intent] Classification failed:', error);
      
      // On rate limit, just continue with current mode instead of defaulting
      if (error instanceof Error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('429') || msg.includes('exhausted') || msg.includes('rate')) {
          console.log('[Intent] Rate limited, using mode based on heuristics');
          // Use heuristic scores we already computed
          return researchScore > chatScore ? 'research' : 'chat';
        }
      }
      
      return 'research'; // Default to depth
    }
  }
  
  async run(
    messages: Message[],
    mode: ResponseMode,
    callbacks: AgentCallbacks,
    config: OrchestratorConfig = {}
  ): Promise<void> {
    const { forceMode, abortSignal, files } = config;
    
    if (!await this.initialize()) {
      callbacks.onError('Failed to initialize. Please check your connection.');
      return;
    }
    
    const lastUser = [...messages].reverse().find(m => m.role === 'user');
    if (!lastUser) {
      callbacks.onError('No message to process');
      return;
    }
    
    const query = lastUser.content;
    if (abortSignal?.aborted) return;
    
    let actualMode = forceMode || mode;
    const hasArtifacts = messages.some(m => m.artifacts?.length);
    
    // Auto-detect intent when in research mode (unless forced)
    if (mode === 'research' && !forceMode) {
      const detected = await this.detectIntent(query, hasArtifacts);
      if (detected === 'chat') {
        callbacks.onThinking('Quick Response', 'This looks like a follow-up, switching to chat mode');
        actualMode = 'chat';
      }
    }
    
    if (actualMode === 'research') {
      await this.runResearch(messages, query, callbacks, abortSignal, files);
    } else {
      await this.runChat(messages, query, callbacks, abortSignal, files);
    }
  }
  
  private async runChat(
    messages: Message[],
    query: string,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal,
    files?: Array<{ data: string; mimeType: string }>,
    isRetry: boolean = false
  ): Promise<void> {
    // Reinitialize chat agent if needed (after fallback reset or first time)
    if (!this.chatAgent) {
      const credentials = getCredentials('GEMINI-CLI');
      const modelToUse = this.usingFallbackModel ? FALLBACK_MODEL : PRIMARY_MODEL;
      this.chatAgent = await createAgent({
        model: modelToUse,
        clientType: 'GEMINI-CLI',
        systemPrompt: SYSTEM_PROMPTS.chat,
        credentials,
      });
    }
    
    try {
      // Reset credential pool at start of new request (not on retry)
      if (!isRetry && typeof this.chatAgent.resetCredentialPool === 'function') {
        this.chatAgent.resetCredentialPool();
      }
      
      // Build context with conversation history (system prompt is already in chatAgent)
      const context = buildArtifactContext(messages);
      const hasResearch = messages.some(m => m.artifacts?.length);
      
      const conversationContext = `CONVERSATION:
${context}
${hasResearch ? '\nResearch artifacts above are accessible. Reference findings naturally.' : ''}`;

      // Determine which model to use
      const modelToUse = this.usingFallbackModel ? FALLBACK_MODEL : PRIMARY_MODEL;

      // Use base chat agent with conversation context appended to system prompt
      const agent = this.chatAgent.withContext(`${SYSTEM_PROMPTS.chat}\n\n${conversationContext}`, {
        model: modelToUse,
        clientType: 'GEMINI-CLI',
      });
      // Tools are ALWAYS enabled - enforced in agentCore
      agent.tools = GEMINI_CLI_TOOLS;
      agent.responseFormat = null;
      
      let hasContent = false;
      
      // Include files if provided
      const streamOptions: { signal?: AbortSignal; files?: Array<{ data: string; mimeType: string }> } = { signal: abortSignal };
      if (files && files.length > 0) {
        streamOptions.files = files;
      }
      
      for await (const chunk of agent.chat(query, streamOptions)) {
        if (abortSignal?.aborted) return;
        
        if (chunk.error) {
          // Check if this is a rate limit that we can retry with fallback
          if (this.isRateLimitError(new Error(chunk.error)) && !this.usingFallbackModel) {
            console.log('[Orchestrator] Chat rate limited, switching to fallback model...');
            await this.switchToFallbackModel();
            callbacks.onThinking('Switching', 'Using faster model due to rate limits...');
            // Retry with fallback model
            await this.runChat(messages, query, callbacks, abortSignal, files, true);
            return;
          }
          
          callbacks.onError(chunk.error);
          callbacks.onComplete(); // CRITICAL: Always call onComplete to reset state
          return;
        }
        
        // Stream thoughts with friendly labels - emit even for topic-only chunks
        if (chunk.thought || chunk.thoughtTopic) {
          const topic = chunk.thoughtTopic || 'Thinking';
          callbacks.onThinking(topic, chunk.thought ?? '');
        }
        
        // Stream content
        if (chunk.text) {
          hasContent = true;
          callbacks.onContent(chunk.text);
        }
        
        // Stream grounding (before finish)
        if (chunk.grounding) {
          const grounding = parseGroundingMetadata(chunk.grounding);
          if (grounding) {
            if (grounding.webSearchQueries.length > 0) {
              callbacks.onSearchQueries?.(grounding.webSearchQueries);
            }
            callbacks.onGrounding?.(grounding);
          }
        }
        
        if (chunk.finishReason) break;
      }
      
      if (!hasContent) {
        callbacks.onContent("I couldn't generate a response. Please try again.");
      }
      
      // Generate title for first message in conversation (chat mode)
      // Count user messages to determine if this is the first message
      const userMessageCount = messages.filter(m => m.role === 'user').length;
      console.log('[Orchestrator] User message count:', userMessageCount);
      if (userMessageCount === 1 && callbacks.onConversationTitle) {
        console.log('[Orchestrator] Triggering title generation for first message');
        this.generateChatTitle(query, callbacks);
      }
      
      callbacks.onComplete();
    } catch (error) {
      console.error('[Orchestrator] Chat error:', error);
      
      // Try fallback model if rate limited and not already using it
      if (this.isRateLimitError(error) && !this.usingFallbackModel && !isRetry) {
        console.log('[Orchestrator] Chat exception - switching to fallback model...');
        await this.switchToFallbackModel();
        callbacks.onThinking('Switching', 'Using faster model due to rate limits...');
        // Retry with fallback model
        await this.runChat(messages, query, callbacks, abortSignal, files, true);
        return;
      }
      
      // Provide more user-friendly error messages
      if (error instanceof Error) {
        const msg = error.message.toLowerCase();
        
        if (msg.includes('all api credentials exhausted')) {
          callbacks.onError('All API rate limits reached. Please wait a few minutes and try again.');
        } else if (msg.includes('429') || msg.includes('exhausted') || msg.includes('rate')) {
          callbacks.onError('Rate limit reached. Please wait a moment and try again.');
        } else if (msg.includes('aborted') || msg.includes('cancelled')) {
          // User cancelled - still need to complete to reset state
          callbacks.onComplete();
          return;
        } else {
          callbacks.onError(error.message);
        }
      } else {
        callbacks.onError('Something went wrong. Please try again.');
      }
      
      // CRITICAL: Always call onComplete after error to reset generation state
      callbacks.onComplete();
    }
  }
  
  private async runResearch(
    messages: Message[],
    query: string,
    callbacks: AgentCallbacks,
    abortSignal?: AbortSignal,
    files?: Array<{ data: string; mimeType: string }>
  ): Promise<void> {
    if (!this.researchPipeline) {
      callbacks.onError('Research not available');
      callbacks.onComplete(); // Reset state even on early error
      return;
    }
    
    try {
      await this.researchPipeline.run(query, callbacks, abortSignal, messages);
    } catch (error) {
      console.error('[Orchestrator] Research error:', error);
      
      // Provide more user-friendly error messages
      if (error instanceof Error) {
        const msg = error.message.toLowerCase();
        
        if (msg.includes('all api credentials exhausted')) {
          callbacks.onError('All API rate limits reached. Please wait a few minutes and try again.');
        } else if (msg.includes('429') || msg.includes('exhausted') || msg.includes('rate')) {
          callbacks.onError('Rate limit reached. Please wait a moment and try again.');
        } else if (msg.includes('aborted') || msg.includes('cancelled')) {
          // User cancelled - still need to complete to reset state
          callbacks.onComplete();
          return;
        } else {
          callbacks.onError(error.message);
        }
      } else {
        callbacks.onError('Research failed. Please try again.');
      }
      
      // CRITICAL: Always call onComplete after error to reset generation state
      callbacks.onComplete();
    }
  }
  
  clearMemory(): void {
    this.chatAgent?.clearMemory();
  }
  
  /**
   * Generate a concise title for chat conversations
   */
  private async generateChatTitle(query: string, callbacks: AgentCallbacks): Promise<void> {
    try {
      console.log('[Orchestrator] Generating chat title for:', query.slice(0, 50));
      
      const credentials = getCredentials('GEMINI-CLI');
      const titleAgent = await createAgent({
        model: FALLBACK_MODEL, // Use fast model for title generation
        clientType: 'GEMINI-CLI',
        systemPrompt: `Generate a concise, descriptive title (2-6 words) for a conversation based on the user's first message.
No quotes, no punctuation at the end. Just the title.

Examples:
"hi" → Greeting
"hello there" → Hello
"What's the weather like today?" → Weather Today
"Help me write a poem" → Poetry Writing Help
"Can you explain quantum computing?" → Quantum Computing Explained
"thanks for helping" → Thanks`,
        credentials,
      });
      
      titleAgent.responseFormat = null;
      titleAgent.tools = []; // Must be an array, not null
      
      let title = '';
      for await (const chunk of titleAgent.ask(`Generate a short title for this message: "${query.slice(0, 100)}"`, {})) {
        if (chunk.text) {
          title += chunk.text;
        }
        if (chunk.finishReason) break;
      }
      
      // Clean up the title
      title = title.trim().replace(/^["']|["']$/g, '').replace(/[.!?]$/, '');
      
      console.log('[Orchestrator] Generated title:', title);
      
      if (title && title.length > 1 && title.length < 80) {
        callbacks.onConversationTitle?.(title);
      }
    } catch (error) {
      // Silently fail - title generation is not critical
      console.warn('[Orchestrator] Title generation failed:', error);
    }
  }
}

// ============================================================================
// SINGLETON
// ============================================================================

let instance: AgentOrchestrator | null = null;

export function getOrchestrator(): AgentOrchestrator {
  if (!instance) instance = new AgentOrchestrator();
  return instance;
}

export function resetOrchestrator(): void {
  instance = null;
}
