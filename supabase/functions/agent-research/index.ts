/**
 * Agent Research Edge Function
 * 
 * Runs the full 7-stage research pipeline with SSE streaming:
 * 1. PLAN     → Create research strategy
 * 2. GATHER   → Gemini grounding + search
 * 3. RESEARCH → Deep investigation
 * 4. ANALYZE  → Pattern recognition
 * 5. CRITIQUE → Quality evaluation
 * 6. SYNTHESIZE → Narrative structure
 * 7. WRITE    → Polished artifact
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, handleCors } from "../_shared/cors.ts";
import { GeminiAgent, GEMINI_TOOLS, type StreamChunk, type GroundingMetadata, type GroundingChunk } from "../_shared/gemini-api.ts";
import { CredentialPool } from "../_shared/credentials.ts";
import {
  PLANNING_SCHEMA,
  ANALYSIS_SCHEMA,
  CRITIQUE_SCHEMA,
  SYNTHESIS_SCHEMA,
  SYSTEM_PROMPTS,
  parseStructuredResponse,
  DEFAULT_PLAN,
  DEFAULT_ANALYSIS,
  DEFAULT_CRITIQUE,
  DEFAULT_SYNTHESIS,
  type ResearchPlan,
  type AnalysisResult,
  type CritiqueResult,
  type SynthesisResult,
} from "../_shared/schemas.ts";

// ============================================================================
// TYPES
// ============================================================================

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  artifacts?: Array<{ name: string; content: string }>;
}

interface ResearchRequest {
  query: string;
  messages?: ChatMessage[];
  continuationContext?: string;
}

interface Source {
  url: string;
  title: string;
  domain?: string;
  snippet?: string;
  type: 'gemini-grounding' | 'custom-search' | 'url-context' | 'other';
}

interface ImageSource {
  id: string;
  url: string;
  thumbnailUrl: string;
  title: string;
  width?: number;
  height?: number;
}

// ============================================================================
// GROUNDING ACCUMULATOR
// ============================================================================

class GroundingAccumulator {
  private sources = new Map<string, Source>();
  private searchQueries: string[] = [];
  private sendEvent: (event: string, data: unknown) => void;
  
  constructor(sendEvent: (event: string, data: unknown) => void) {
    this.sendEvent = sendEvent;
  }
  
  addSearchQuery(query: string): void {
    if (!this.searchQueries.includes(query)) {
      this.searchQueries.push(query);
      this.sendEvent('searchQueries', { queries: this.searchQueries });
    }
  }
  
  addGeminiGrounding(grounding: GroundingMetadata): void {
    // Add search queries
    for (const q of grounding.webSearchQueries || []) {
      this.addSearchQuery(q);
    }
    
    // Add sources from chunks
    for (const chunk of grounding.groundingChunks || []) {
      if (chunk.uri) {
        this.addSource({
          url: chunk.uri,
          title: chunk.title || chunk.domain || 'Source',
          domain: chunk.domain || undefined,
          type: 'gemini-grounding',
        });
      }
    }
    
    // Send full grounding for UI
    this.sendEvent('grounding', grounding);
  }
  
  addSource(source: Source): void {
    if (!source.url || this.sources.has(source.url)) return;
    
    this.sources.set(source.url, source);
    this.sendEvent('source', source);
  }
  
  addCustomSearchSource(url: string, title: string, snippet: string, type: string): void {
    this.addSource({
      url,
      title,
      snippet,
      type: 'custom-search',
    });
  }
  
  getTotalSourceCount(): number {
    return this.sources.size;
  }
  
  getSourceCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const source of this.sources.values()) {
      counts[source.type] = (counts[source.type] || 0) + 1;
    }
    return counts;
  }
  
  formatForContext(): string {
    const grouped: Record<string, Source[]> = {};
    for (const source of this.sources.values()) {
      const type = source.type || 'other';
      if (!grouped[type]) grouped[type] = [];
      grouped[type].push(source);
    }
    
    const parts: string[] = [];
    for (const [type, sources] of Object.entries(grouped)) {
      parts.push(`\n### ${type.toUpperCase()} SOURCES:`);
      for (const s of sources) {
        parts.push(`- [${s.title}](${s.url})${s.snippet ? `: ${s.snippet.slice(0, 100)}...` : ''}`);
      }
    }
    
    return parts.join('\n');
  }
  
  extractAndAddUrls(text: string): void {
    const urlRegex = /\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g;
    let match;
    while ((match = urlRegex.exec(text)) !== null) {
      const [, title, url] = match;
      this.addSource({
        url,
        title: title || new URL(url).hostname,
        type: 'url-context',
      });
    }
  }
}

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
  iteration: number;
  continuationContext?: string;
}

// ============================================================================
// STAGE LABELS
// ============================================================================

const STAGE_LABELS = {
  researching: 'Researching',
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

const MAX_RESEARCH_ITERATIONS = 2;
const CONFIDENCE_THRESHOLD = 0.6;

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function buildConversationSummary(messages: ChatMessage[]): string {
  if (!messages || messages.length === 0) return '';
  
  const recent = messages.slice(-5);
  const parts: string[] = [];
  
  for (const msg of recent) {
    const role = msg.role === 'user' ? 'User' : 'Assistant';
    const content = msg.content.slice(0, 200);
    parts.push(`${role}: ${content}${msg.content.length > 200 ? '...' : ''}`);
    
    if (msg.artifacts?.length) {
      for (const artifact of msg.artifacts) {
        parts.push(`  [Artifact: ${artifact.name}]`);
      }
    }
  }
  
  return parts.join('\n');
}

// ============================================================================
// RESEARCH PIPELINE
// ============================================================================

class ResearchPipeline {
  private credentialPool: CredentialPool;
  private sendEvent: (event: string, data: unknown) => void;
  private signal: AbortSignal;
  
  constructor(
    sendEvent: (event: string, data: unknown) => void,
    signal: AbortSignal
  ) {
    this.credentialPool = new CredentialPool('GEMINI-CLI');
    this.sendEvent = sendEvent;
    this.signal = signal;
  }
  
  private checkAbort(): void {
    if (this.signal.aborted) throw new Error('Research cancelled');
  }
  
  private createAgent(systemPrompt: string, responseFormat?: unknown): GeminiAgent {
    const agent = new GeminiAgent({
      systemPrompt,
      tools: GEMINI_TOOLS,
      responseFormat,
    }, this.credentialPool);
    return agent;
  }
  
  private emitThinking(topic: string, thought: string = ''): void {
    this.sendEvent('thinking', { topic, thought });
  }
  
  async run(context: ResearchContext): Promise<void> {
    try {
      // Stage 1: Planning
      this.emitThinking(STAGE_LABELS.planning);
      context.plan = await this.runPlanning(context);
      this.checkAbort();
      
      // Stage 2: Gathering
      this.emitThinking(STAGE_LABELS.searching);
      await this.runGathering(context);
      this.checkAbort();
      
      // Stage 3: Deep research
      context.iteration = 1;
      this.emitThinking(STAGE_LABELS.investigating);
      context.findings = await this.runResearching(context);
      this.checkAbort();
      
      // Stage 4: Analysis
      this.emitThinking(STAGE_LABELS.analyzing);
      context.analysis = await this.runAnalysis(context);
      this.checkAbort();
      
      // Stage 5: Critique
      this.emitThinking(STAGE_LABELS.critiquing);
      context.critique = await this.runCritique(context);
      this.checkAbort();
      
      // Loop control
      if (this.shouldContinueResearch(context)) {
        this.emitThinking(STAGE_LABELS.searching, 'Addressing gaps...');
        context.iteration = 2;
        
        await this.runAdditionalGathering(context.critique!.additionalQueries || [], context);
        this.checkAbort();
        
        context.findings = await this.runResearching(context);
        this.checkAbort();
        
        context.analysis = await this.runAnalysis(context);
        this.checkAbort();
        
        context.critique = await this.runCritique(context);
        this.checkAbort();
      }
      
      // Stage 6: Synthesis
      this.emitThinking(STAGE_LABELS.synthesizing);
      context.synthesis = await this.runSynthesis(context);
      this.checkAbort();
      
      // Stage 7: Write artifact
      this.emitThinking(STAGE_LABELS.writing);
      await this.runWriteArtifact(context);
      
      this.sendEvent('done', {});
    } catch (error) {
      if (error instanceof Error && error.message === 'Research cancelled') {
        this.sendEvent('done', {});
        return;
      }
      throw error;
    }
  }
  
  private shouldContinueResearch(context: ResearchContext): boolean {
    if (context.iteration >= MAX_RESEARCH_ITERATIONS) return false;
    if (!context.critique) return false;
    if (context.critique.overallConfidence >= CONFIDENCE_THRESHOLD) return false;
    if (!context.critique.needsMoreResearch) return false;
    if (!context.critique.additionalQueries?.length) return false;
    
    const criticalWeaknesses = context.critique.weaknesses.filter(w => w.severity === 'critical');
    if (criticalWeaknesses.length === 0) return false;
    
    return true;
  }
  
  // ========== STAGE 1: PLANNING ==========
  
  private async runPlanning(context: ResearchContext): Promise<ResearchPlan> {
    const agent = this.createAgent(SYSTEM_PROMPTS.planner, PLANNING_SCHEMA);
    
    const currentYear = new Date().getFullYear();
    const prompt = `Create a research plan for: "${context.query}"
${context.conversationSummary ? `\nContext from conversation:\n${context.conversationSummary}\n` : ''}
Current year: ${currentYear}. Include this year for timely topics.
Consider multiple perspectives and viewpoints.`;

    let responseText = '';
    
    for await (const chunk of agent.stream(prompt, this.signal)) {
      this.checkAbort();
      
      if (chunk.thought || chunk.thoughtTopic) {
        this.emitThinking(chunk.thoughtTopic || STAGE_LABELS.planning, chunk.thought || '');
      }
      if (chunk.text) responseText += chunk.text;
      if (chunk.error) throw new Error(chunk.error);
    }
    
    return parseStructuredResponse<ResearchPlan>(responseText, {
      ...DEFAULT_PLAN,
      coreQuestion: context.query,
      searchQueries: [{ query: context.query, purpose: 'Main query', priority: 'high' as const }],
      sourceTypes: ['web'],
    });
  }
  
  // ========== STAGE 2: GATHERING ==========
  
  private async runGathering(context: ResearchContext): Promise<void> {
    if (!context.plan) throw new Error('Planning must complete first');
    
    const agent = this.createAgent(SYSTEM_PROMPTS.researcher);
    
    const queries = context.plan.searchQueries
      .sort((a, b) => {
        const order = { high: 0, medium: 1, low: 2 };
        return (order[a.priority] || 2) - (order[b.priority] || 2);
      })
      .slice(0, 6)
      .map(sq => `- ${sq.query}`)
      .join('\n');
    
    const prompt = `Research: "${context.query}"

Core question: ${context.plan.coreQuestion}

Search angles:
${queries}

Find verified, current information. Cite URLs for all claims.`;

    for await (const chunk of agent.stream(prompt, this.signal)) {
      this.checkAbort();
      
      if (chunk.thought || chunk.thoughtTopic) {
        this.emitThinking(chunk.thoughtTopic || STAGE_LABELS.searching, chunk.thought || '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding);
      }
      if (chunk.text) {
        context.grounding.extractAndAddUrls(chunk.text);
      }
      if (chunk.error) {
        console.warn('[Pipeline] Gathering error:', chunk.error);
        break;
      }
    }
  }
  
  private async runAdditionalGathering(queries: string[], context: ResearchContext): Promise<void> {
    const limitedQueries = queries.slice(0, 2);
    const agent = this.createAgent(SYSTEM_PROMPTS.researcher);
    
    const prompt = `Address these specific gaps:

${limitedQueries.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Find verified sources and cite URLs.`;

    for await (const chunk of agent.stream(prompt, this.signal)) {
      this.checkAbort();
      
      if (chunk.thought || chunk.thoughtTopic) {
        this.emitThinking(chunk.thoughtTopic || STAGE_LABELS.searching, chunk.thought || '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding);
      }
      if (chunk.text) {
        context.grounding.extractAndAddUrls(chunk.text);
      }
      if (chunk.error) {
        console.warn('[Pipeline] Additional gathering error:', chunk.error);
        break;
      }
    }
  }
  
  // ========== STAGE 3: RESEARCHING ==========
  
  private async runResearching(context: ResearchContext): Promise<string> {
    if (!context.plan) throw new Error('Planning must complete first');
    
    const agent = this.createAgent(SYSTEM_PROMPTS.researcher);
    
    const isFollowUp = context.iteration > 1;
    const sourcesContext = context.grounding.formatForContext();
    const sourceCount = context.grounding.getTotalSourceCount();
    
    const subQuestions = context.plan.subQuestions.length > 0
      ? context.plan.subQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')
      : '(derive from core question)';
    
    const iterNote = isFollowUp
      ? `\n⚠️ FOLLOW-UP RESEARCH (Iteration ${context.iteration})
Focus on addressing gaps. Do NOT repeat prior findings.
Target gaps:
${context.critique?.additionalQueries?.map((q, i) => `${i + 1}. ${q}`).join('\n') || '(address remaining gaps)'}\n`
      : '';
    
    const prompt = `Conduct deep research for: "${context.query}"
${iterNote}
CORE QUESTION: ${context.plan.coreQuestion}

SUB-QUESTIONS:
${subQuestions}

${sourceCount > 0 ? `SOURCES (${sourceCount}):
${sourcesContext}

Build on these sources. Find additional information.` : 'No sources collected yet. Begin research.'}

INSTRUCTIONS:
1. Use web search to find current, verified information
2. Cite EVERY claim with [Source](url)
3. Cross-reference important claims
4. Note contradictions
5. Prioritize authoritative sources`;

    let findings = '';
    
    for await (const chunk of agent.stream(prompt, this.signal)) {
      this.checkAbort();
      
      if (chunk.thought || chunk.thoughtTopic) {
        this.emitThinking(chunk.thoughtTopic || STAGE_LABELS.investigating, chunk.thought || '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding);
      }
      if (chunk.text) {
        findings += chunk.text;
        context.grounding.extractAndAddUrls(chunk.text);
      }
      if (chunk.error) throw new Error(chunk.error);
    }
    
    const finalSourceContext = context.grounding.formatForContext();
    const finalSourceCount = context.grounding.getTotalSourceCount();
    
    return `=== SOURCE INVENTORY (${finalSourceCount} total) ===
${finalSourceContext}

=== RESEARCH FINDINGS ===
${findings}`;
  }
  
  // ========== STAGE 4: ANALYSIS ==========
  
  private async runAnalysis(context: ResearchContext): Promise<AnalysisResult> {
    const agent = this.createAgent(SYSTEM_PROMPTS.analyst, ANALYSIS_SCHEMA);
    
    const sourceCount = context.grounding.getTotalSourceCount();
    const counts = context.grounding.getSourceCounts();
    
    const prompt = `Analyze research for: "${context.query}"
${context.iteration > 1 ? `\nIteration ${context.iteration} - incorporate new findings. Focus on what's NEW.\n` : ''}
CORE QUESTION: ${context.plan?.coreQuestion || context.query}

SOURCES: ${sourceCount} total (${counts['gemini-grounding'] || 0} verified, ${counts['custom-search'] || 0} from search)

=== RESEARCH FINDINGS ===
${context.findings}

Analyze to identify patterns, insights, agreements, contradictions, and gaps.`;

    let responseText = '';
    
    for await (const chunk of agent.stream(prompt, this.signal)) {
      this.checkAbort();
      
      if (chunk.thought || chunk.thoughtTopic) {
        this.emitThinking(chunk.thoughtTopic || STAGE_LABELS.analyzing, chunk.thought || '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding);
      }
      if (chunk.text) responseText += chunk.text;
      if (chunk.error) throw new Error(chunk.error);
    }
    
    return parseStructuredResponse<AnalysisResult>(responseText, DEFAULT_ANALYSIS);
  }
  
  // ========== STAGE 5: CRITIQUE ==========
  
  private async runCritique(context: ResearchContext): Promise<CritiqueResult> {
    const agent = this.createAgent(SYSTEM_PROMPTS.critic, CRITIQUE_SCHEMA);
    
    const sourceCount = context.grounding.getTotalSourceCount();
    const gapNote = context.analysis?.knowledgeGaps?.length
      ? `\nKNOWLEDGE GAPS: ${context.analysis.knowledgeGaps.join(', ')}`
      : '';
    
    const prompt = `Evaluate research quality for: "${context.query}"
${context.iteration > 1 ? `\nThis is iteration ${context.iteration}. Be STRICT about needing more research.` : ''}

CORE QUESTION: ${context.plan?.coreQuestion || context.query}

SOURCES COLLECTED: ${sourceCount}
${gapNote}

ANALYSIS RESULT:
${JSON.stringify(context.analysis, null, 2)}

Evaluate if research adequately answers the question.
DEFAULT: needsMoreResearch = FALSE unless CRITICAL gaps exist.`;

    let responseText = '';
    
    for await (const chunk of agent.stream(prompt, this.signal)) {
      this.checkAbort();
      
      if (chunk.thought || chunk.thoughtTopic) {
        this.emitThinking(chunk.thoughtTopic || STAGE_LABELS.critiquing, chunk.thought || '');
      }
      if (chunk.text) responseText += chunk.text;
      if (chunk.error) throw new Error(chunk.error);
    }
    
    const result = parseStructuredResponse<CritiqueResult>(responseText, DEFAULT_CRITIQUE);
    
    // Override on later iterations
    if (context.iteration >= MAX_RESEARCH_ITERATIONS) {
      result.needsMoreResearch = false;
    }
    
    return result;
  }
  
  // ========== STAGE 6: SYNTHESIS ==========
  
  private async runSynthesis(context: ResearchContext): Promise<SynthesisResult> {
    const agent = this.createAgent(SYSTEM_PROMPTS.synthesizer, SYNTHESIS_SCHEMA);
    
    const sourceCount = context.grounding.getTotalSourceCount();
    const sourcesContext = context.grounding.formatForContext();
    
    const prompt = `Synthesize research for: "${context.query}"

CORE QUESTION: ${context.plan?.coreQuestion || context.query}

SOURCES (${sourceCount}):
${sourcesContext}

ANALYSIS:
${JSON.stringify(context.analysis, null, 2)}

CRITIQUE:
Confidence: ${context.critique?.overallConfidence}
Strengths: ${context.critique?.strengths?.join(', ')}
${context.critique?.weaknesses?.length ? `Weaknesses: ${context.critique.weaknesses.map(w => w.issue).join(', ')}` : ''}

Create a comprehensive narrative structure for the writer.`;

    let responseText = '';
    
    for await (const chunk of agent.stream(prompt, this.signal)) {
      this.checkAbort();
      
      if (chunk.thought || chunk.thoughtTopic) {
        this.emitThinking(chunk.thoughtTopic || STAGE_LABELS.synthesizing, chunk.thought || '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding);
      }
      if (chunk.text) responseText += chunk.text;
      if (chunk.error) throw new Error(chunk.error);
    }
    
    return parseStructuredResponse<SynthesisResult>(responseText, DEFAULT_SYNTHESIS);
  }
  
  // ========== STAGE 7: WRITE ARTIFACT ==========
  
  private async runWriteArtifact(context: ResearchContext): Promise<void> {
    const agent = this.createAgent(SYSTEM_PROMPTS.writer);
    
    const sourceCount = context.grounding.getTotalSourceCount();
    const sourcesContext = context.grounding.formatForContext();
    
    // Build outline from synthesis
    const sectionOutline = context.synthesis?.sections
      .map((s, i) => `${i + 1}. **${s.title}**\n   Key points: ${s.keyTakeaways.join('; ')}`)
      .join('\n') || '';
    
    const continueNote = context.continuationContext
      ? `\n\n${context.continuationContext}\n\nContinue from where you left off. Do NOT repeat what was already written.`
      : '';
    
    const prompt = `Write a comprehensive research document for: "${context.query}"
${continueNote}

CORE QUESTION: ${context.plan?.coreQuestion || context.query}

EXECUTIVE SUMMARY: ${context.synthesis?.executiveSummary || 'Summarize key findings'}

DOCUMENT OUTLINE:
${sectionOutline || 'Create appropriate sections based on findings'}

SOURCES (${sourceCount}):
${sourcesContext}

KEY INSIGHTS:
${context.analysis?.keyInsights?.map(i => `- ${i.insight} (${i.confidence} confidence)`).join('\n') || 'See analysis'}

CONCLUSIONS:
${context.synthesis?.conclusions?.join('\n') || 'Draw from analysis'}

LIMITATIONS:
${context.synthesis?.limitations?.join('\n') || context.critique?.weaknesses?.map(w => w.issue).join('\n') || 'Acknowledge gaps'}

RECOMMENDATIONS:
${context.synthesis?.recommendations?.join('\n') || 'If applicable'}

Write a publication-quality document. Include all sections with citations.`;

    // Start artifact
    const artifactId = crypto.randomUUID();
    this.sendEvent('artifactStart', { id: artifactId, name: 'Research Report' });
    
    for await (const chunk of agent.stream(prompt, this.signal)) {
      this.checkAbort();
      
      if (chunk.thought || chunk.thoughtTopic) {
        this.emitThinking(chunk.thoughtTopic || STAGE_LABELS.writing, chunk.thought || '');
      }
      if (chunk.grounding) {
        context.grounding.addGeminiGrounding(chunk.grounding);
      }
      if (chunk.text) {
        this.sendEvent('artifactContent', { id: artifactId, content: chunk.text });
      }
      if (chunk.error) throw new Error(chunk.error);
    }
    
    this.sendEvent('artifactComplete', { id: artifactId });
  }
}

// ============================================================================
// MAIN HANDLER
// ============================================================================

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;
  
  try {
    const { query, messages, continuationContext } = await req.json() as ResearchRequest;
    
    if (!query) {
      return new Response(JSON.stringify({ error: 'No query provided' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    // Create abort controller
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 min timeout
    
    // Create SSE stream
    const stream = new ReadableStream({
      async start(streamController) {
        const encoder = new TextEncoder();
        
        const sendEvent = (event: string, data: unknown) => {
          streamController.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };
        
        try {
          // Build context
          const grounding = new GroundingAccumulator(sendEvent);
          
          const context: ResearchContext = {
            query,
            conversationSummary: buildConversationSummary(messages || []),
            plan: null,
            grounding,
            findings: '',
            analysis: null,
            critique: null,
            synthesis: null,
            iteration: 0,
            continuationContext,
          };
          
          // Run pipeline
          const pipeline = new ResearchPipeline(sendEvent, controller.signal);
          await pipeline.run(context);
          
        } catch (e) {
          const errorMsg = e instanceof Error ? e.message : 'Unknown error';
          
          if (errorMsg === 'Research cancelled') {
            sendEvent('done', {});
          } else {
            console.error('[agent-research] Error:', e);
            sendEvent('error', { error: errorMsg });
          }
        } finally {
          clearTimeout(timeoutId);
          streamController.close();
        }
      }
    });
    
    return new Response(stream, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
    
  } catch (e) {
    console.error('[agent-research] Error:', e);
    const errorMsg = e instanceof Error ? e.message : 'Unknown error';
    
    return new Response(JSON.stringify({ error: errorMsg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
