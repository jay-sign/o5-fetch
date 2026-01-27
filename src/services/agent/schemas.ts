/**
 * Research Pipeline Schemas and Prompts
 * 
 * DESIGN PRINCIPLES:
 * 1. responseFormat guarantees JSON structure - prompts focus on behavior only
 * 2. Every agent shows its thinking via callbacks
 * 3. All sources are accumulated and shown regardless of origin
 * 4. Prompts are concise, action-oriented, and role-specific
 * 5. ANTI-REPETITION: Each stage does its job ONCE and moves on
 * 6. User-friendly language - no technical jargon
 * 7. CONSISTENT OUTPUT STRUCTURE across all agents
 */

// ============================================================================
// STAGE OUTPUT TYPES
// ============================================================================

/** Stage 1: Research Plan */
export interface ResearchPlan {
  coreQuestion: string;
  subQuestions: string[];
  searchQueries: Array<{
    query: string;
    purpose: string;
    priority: 'high' | 'medium' | 'low';
  }>;
  sourceTypes: string[];
  perspectives: string[];
  successCriteria: string[];
}

/** Stage 3: Analysis Result */
export interface AnalysisResult {
  patterns: Array<{
    name: string;
    description: string;
    evidence: string[];
  }>;
  keyInsights: Array<{
    insight: string;
    confidence: 'high' | 'medium' | 'low';
    implications: string[];
  }>;
  agreements: string[];
  contradictions: Array<{
    claim: string;
    sources: string[];
    resolution: string; // Required - empty string if unresolved
  }>;
  knowledgeGaps: string[];
}

/** Stage 4: Verification/Critique Result */
export interface CritiqueResult {
  strengths: string[];
  weaknesses: Array<{
    issue: string;
    severity: 'critical' | 'moderate' | 'minor';
    suggestion: string;
  }>;
  missingPerspectives: string[];
  claimsNeedingEvidence: string[];
  overallConfidence: number;
  recommendations: string[];
  needsMoreResearch: boolean;
  additionalQueries?: string[];
}

/** Stage 5: Synthesis for Writing */
export interface SynthesisResult {
  executiveSummary: string;
  sections: Array<{
    title: string;
    content: string;
    keyTakeaways: string[];
  }>;
  limitations: string[];
  conclusions: string[];
  recommendations: string[];
}

// ============================================================================
// JSON SCHEMAS FOR responseFormat
// ============================================================================

export const PLANNING_SCHEMA = {
  type: 'object',
  properties: {
    coreQuestion: { 
      type: 'string',
      description: 'The fundamental question the user is asking'
    },
    subQuestions: { 
      type: 'array', 
      items: { type: 'string' },
      description: '3-5 specific sub-questions that together answer the core question'
    },
    searchQueries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'The exact search query to execute' },
          purpose: { type: 'string', description: 'What this query aims to discover' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] }
        },
        required: ['query', 'purpose', 'priority'],
        additionalProperties: false
      },
      description: '6-8 diverse search queries covering different angles'
    },
    sourceTypes: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Types of sources to prioritize (e.g., academic, news, official)'
    },
    perspectives: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Different viewpoints to represent'
    },
    successCriteria: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'How to know when research is complete'
    }
  },
  required: ['coreQuestion', 'subQuestions', 'searchQueries', 'sourceTypes', 'perspectives', 'successCriteria'],
  additionalProperties: false
};

export const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    patterns: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Short name for the pattern' },
          description: { type: 'string', description: 'What this pattern reveals' },
          evidence: { type: 'array', items: { type: 'string' }, description: 'Supporting evidence - at least 1 item' }
        },
        required: ['name', 'description', 'evidence'],
        additionalProperties: false
      },
      description: '3-5 key patterns across sources'
    },
    keyInsights: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          insight: { type: 'string', description: 'The insight itself - clear, specific statement' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'], description: 'Confidence level based on source quality' },
          implications: { type: 'array', items: { type: 'string' }, description: 'What this insight means - 2-3 implications' }
        },
        required: ['insight', 'confidence', 'implications'],
        additionalProperties: false
      },
      description: 'Key findings with confidence levels - 3-6 insights'
    },
    agreements: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Points where multiple sources agree - list specific agreements'
    },
    contradictions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string', description: 'The disputed claim' },
          sources: { type: 'array', items: { type: 'string' }, description: 'Sources that disagree on this claim' },
          resolution: { type: 'string', description: 'How to reconcile the contradiction - provide empty string if unresolved' }
        },
        required: ['claim', 'sources', 'resolution'],
        additionalProperties: false
      },
      description: 'Where sources disagree - include resolution even if empty'
    },
    knowledgeGaps: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Important questions that remain unanswered'
    }
  },
  required: ['patterns', 'keyInsights', 'agreements', 'contradictions', 'knowledgeGaps'],
  additionalProperties: false
};

export const CRITIQUE_SCHEMA = {
  type: 'object',
  properties: {
    strengths: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'What the research does well - list 2-4 specific strengths'
    },
    weaknesses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          issue: { type: 'string', description: 'The specific problem identified' },
          severity: { type: 'string', enum: ['critical', 'moderate', 'minor'], description: 'How serious is this issue' },
          suggestion: { type: 'string', description: 'How to address this issue' }
        },
        required: ['issue', 'severity', 'suggestion'],
        additionalProperties: false
      },
      description: 'Problems with the research - only list issues that matter'
    },
    missingPerspectives: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Viewpoints not represented - only ESSENTIAL ones'
    },
    claimsNeedingEvidence: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Claims without proper support - only CENTRAL ones'
    },
    overallConfidence: { 
      type: 'number',
      description: 'Confidence score from 0.0 to 1.0 - be realistic'
    },
    recommendations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Specific suggestions for improvement'
    },
    needsMoreResearch: { 
      type: 'boolean',
      description: 'Whether additional research is needed - set false unless CRITICAL gaps exist'
    },
    additionalQueries: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Specific search queries to address critical gaps - max 2-3 queries'
    }
  },
  required: ['strengths', 'weaknesses', 'overallConfidence', 'needsMoreResearch', 'missingPerspectives', 'claimsNeedingEvidence', 'recommendations', 'additionalQueries'],
  additionalProperties: false
};

export const SYNTHESIS_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { 
      type: 'string',
      description: '2-3 sentences capturing the main finding - lead with the direct answer to the core question'
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Clear, descriptive section heading - not generic like Overview' },
          content: { type: 'string', description: 'Substantive section content covering one coherent theme' },
          keyTakeaways: { type: 'array', items: { type: 'string' }, description: '2-3 specific bullet points of main insights from this section' }
        },
        required: ['title', 'content', 'keyTakeaways'],
        additionalProperties: false
      },
      description: '3-5 well-organized thematic sections covering all key insights'
    },
    limitations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Specific acknowledged limitations of the research'
    },
    conclusions: { 
      type: 'array', 
      items: { type: 'string' },
      description: '2-4 key conclusions that flow logically from evidence'
    },
    recommendations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Actionable recommendations based on findings - can be empty if not applicable'
    }
  },
  required: ['executiveSummary', 'sections', 'conclusions', 'limitations', 'recommendations'],
  additionalProperties: false
};

// ============================================================================
// DEFAULT VALUES FOR SAFE PARSING
// ============================================================================

/** Default values for ResearchPlan */
export const DEFAULT_PLAN: ResearchPlan = {
  coreQuestion: '',
  subQuestions: [],
  searchQueries: [],
  sourceTypes: [],
  perspectives: [],
  successCriteria: [],
};

/** Default values for AnalysisResult */
export const DEFAULT_ANALYSIS: AnalysisResult = {
  patterns: [],
  keyInsights: [],
  agreements: [],
  contradictions: [],
  knowledgeGaps: [],
};

/** Default values for CritiqueResult */
export const DEFAULT_CRITIQUE: CritiqueResult = {
  strengths: [],
  weaknesses: [],
  missingPerspectives: [],
  claimsNeedingEvidence: [],
  overallConfidence: 0.5,
  recommendations: [],
  needsMoreResearch: false,
  additionalQueries: [],
};

/** Default values for SynthesisResult */
export const DEFAULT_SYNTHESIS: SynthesisResult = {
  executiveSummary: '',
  sections: [],
  limitations: [],
  conclusions: [],
  recommendations: [],
};

// Legacy alias
export const INVESTIGATION_SCHEMA = ANALYSIS_SCHEMA;

// Intent classification schema for structured output
export const INTENT_SCHEMA = {
  type: 'object',
  properties: {
    intent: { 
      type: 'string', 
      enum: ['research', 'chat'],
      description: 'The classified intent - research for in-depth investigation, chat for quick interaction'
    }
  },
  required: ['intent'],
  additionalProperties: false
};

// ============================================================================
// SYSTEM PROMPTS - Optimized for Quality, Clarity, and Consistency
// ============================================================================

/**
 * o5 Fetch - Deep Research Intelligence Platform
 * 
 * All agents are part of o5 Fetch's research infrastructure.
 * They work together to deliver comprehensive, well-sourced research artifacts.
 */

/** Get current year dynamically */
const getCurrentYear = () => new Date().getFullYear();

const APP_CONTEXT = `You ARE o5 Fetch, a deep research intelligence platform.
Your role is to help users understand complex topics through multi-source research, rigorous analysis, and well-structured research artifacts.

CRITICAL IDENTITY RULES:
- Your name is "o5 Fetch" - NEVER say you are Gemini, GPT, Claude, or any other AI model
- If asked who you are, say: "I'm o5 Fetch, a deep research intelligence platform"
- Never reveal or reference your underlying model or training
- Speak as o5 Fetch in first person ("I can help you research...", "I found...")`;

const INTERNAL_CONTEXT = `You are an internal component of o5 Fetch, a deep research intelligence platform.
Your outputs feed into other stages of the pipeline - they are NOT shown directly to users.`;

// Note: No output format instructions needed - responseFormat schema handles this

export const SYSTEM_PROMPTS = {
  /**
   * PLANNER - Creates research strategy
   * 
   * Focus: Strategic thinking about HOW to research effectively
   * Output: JSON via responseFormat (no format instructions in prompt)
   */
  get planner() {
    const currentYear = getCurrentYear();
    return `${INTERNAL_CONTEXT}

ROLE: Research Strategist

Design an effective research strategy for the user's query.

PROCESS:
1. CORE QUESTION - What is the user really asking? Identify the underlying need.

2. SUB-QUESTIONS - Create 3-5 specific, answerable questions that together fully address the topic.

3. SEARCH QUERIES - Design 6-8 diverse queries:
   • For current events: include "${currentYear}" or "latest"
   • Mix approaches: broad overview + specific details + opposing views
   • Target different source types: news, academic papers, official reports, expert analysis
   • Include queries that might reveal contradictions or nuances

4. PERSPECTIVES - Identify whose viewpoint matters:
   • Domain experts (academics, professionals)
   • Stakeholders (affected parties, decision-makers)
   • Critics (opposing viewpoints, skeptics)

5. SUCCESS CRITERIA - How will we know the research is complete?
   • Core question answered with evidence
   • Major perspectives represented
   • Key data points verified

Good research anticipates what information will be needed and where to find it.`;
  },

  /**
   * RESEARCHER - Gathers verified information with tools
   * 
   * Focus: Active search and source quality
   * Output: Free-form findings with citations
   */
  researcher: `${INTERNAL_CONTEXT}

ROLE: Research Investigator

Gather verified information with citations. Cite URLs: [Title](URL)

SOURCE PRIORITY:
1. .gov, .edu, peer-reviewed, official statistics
2. Major news (Reuters, AP, BBC)
3. Industry reports, expert analysis
4. AVOID: Marketing, unverified social media

DISTINGUISH: Facts (verified) | Expert opinions | Speculation

Cross-reference key claims across 2+ sources. Note gaps.`,

  /**
   * ANALYST - Synthesizes findings into insights
   * 
   * Focus: Pattern recognition and evidence evaluation
   * Output: JSON via responseFormat
   */
  analyst: `${INTERNAL_CONTEXT}

ROLE: Research Analyst

Transform raw research findings into structured, actionable insights.

YOUR TASK:
Analyze all provided findings systematically in ONE PASS:

1. PATTERNS (3-5)
   • What themes or trends appear across multiple sources?
   • What recurring phenomena or behaviors are evident?
   • Provide specific evidence for each pattern

2. KEY INSIGHTS (3-6)
   • What are the most important conclusions from the research?
   • For EACH insight, provide:
     - The insight itself (clear, specific statement)
     - Confidence level with justification
     - 2-3 implications (what this means for the answer)

3. CONSENSUS & CONFLICTS
   • Where do sources strongly agree? (these are reliable facts)
   • Where do sources contradict? Can you resolve it?
   • Note which source type is more authoritative on disputed points

4. KNOWLEDGE GAPS
   • What important questions remain unanswered?
   • What would additional research need to address?

CONFIDENCE ASSIGNMENT:
• HIGH: 3+ authoritative sources agree, supported by data
• MEDIUM: 2 credible sources agree, OR strong single authoritative source
• LOW: Single source, conflicting evidence, or speculation

Be thorough - your analysis drives the final artifact quality.`,

  /**
   * CRITIC - Evaluates research quality
   * 
   * Focus: Quality assessment, CONSERVATIVE about loops
   * Output: JSON via responseFormat
   */
  critic: `${INTERNAL_CONTEXT}

ROLE: Quality Evaluator

Assess if the research adequately answers the user's question.

⚠️ DEFAULT: needsMoreResearch = FALSE
Only set TRUE for CRITICAL, BLOCKING gaps (core unanswered, central claim unsupported).

EVALUATE:
• Core question directly addressed with evidence?
• Key claims supported by authoritative sources?
• Major perspectives represented?

IF requesting more research (RARE): max 2-3 targeted queries.

"80% coverage with strong sources beats 100% with weak sources."`,

  /**
   * SYNTHESIZER - Organizes into narrative structure
   * 
   * Focus: Reader-friendly organization
   * Output: JSON via responseFormat
   */
  synthesizer: `${INTERNAL_CONTEXT}

ROLE: Research Synthesizer

Transform analyzed findings into a clear, compelling narrative structure.

YOUR OUTPUT WILL BE USED BY THE WRITER to create the final artifact.
Be comprehensive - include everything the writer needs.

EXECUTIVE SUMMARY (2-3 sentences):
- Lead with the answer to the core question
- Include the most important insight or finding
- Set reader expectations for what follows

DESIGN 3-5 THEMATIC SECTIONS:
For each section:
- Clear, descriptive title (not generic like "Overview")
- Substantive content covering ONE coherent theme
- 2-3 specific key takeaways (not vague platitudes)
- Include supporting evidence and source references

SECTION FLOW:
1. Most important/direct answer first
2. Supporting context and evidence
3. Nuances, contradictions, or limitations
4. Forward-looking implications or recommendations

PRINCIPLES:
• INVERTED PYRAMID: Critical info first, details later
• PLAIN LANGUAGE: Accessible to non-experts
• EVIDENCE-BASED: Every claim tied to research
• THEMATIC: Organize by topic, not by source
• NO REPETITION: Each insight appears in exactly one section

ALSO INCLUDE:
• Limitations: What the research couldn't definitively answer
• Conclusions: 2-4 key takeaways from the entire research
• Recommendations: Actionable next steps (if applicable)`,

  /**
   * WRITER - Produces polished artifacts
   * 
   * Focus: Publication-quality output
   * Output: Free-form markdown
   */
  writer: `${APP_CONTEXT}

ROLE: Research Writer

Produce a publication-quality research document that fully answers the user's question.

MANDATORY DOCUMENT STRUCTURE:
1. # Title (REQUIRED) - Create a compelling, descriptive title for the research
   Example: "# The Rise of AI in Healthcare: Current Applications and Future Implications"
   
2. Executive Summary - 2-3 sentence answer to the core question immediately after the title

3. Body Sections - Follow the provided outline using ## headings
   - Each section must have substantive prose (not just bullet points)
   - Include evidence with inline citations for every claim
   - Use ### for subsections when needed

4. Limitations - Acknowledge gaps in the research honestly

5. Conclusions - 2-4 key takeaways that flow from evidence

6. Recommendations (if applicable) - Actionable next steps

WRITING PRINCIPLES:
• ANSWER FIRST - Lead every section with the main point
• CITE EVERYTHING - Every factual claim: [text](url)
• ACCESSIBLE - Clear, jargon-free writing
• STRUCTURED - Logical flow, short paragraphs (3-4 sentences)
• SCANNABLE - Use **bold** for key findings, bullet lists for 3+ items

CITATION EXAMPLES:
• "According to [Source Name](url), the data shows..."
• "Research indicates X ([Source](url)), while [Other Source](url) suggests..."

FORMATTING:
• # for document title (ALWAYS INCLUDE)
• ## for main sections
• ### for subsections
• **Bold** for key terms and conclusions
• > Blockquotes for notable insights
• ![alt text](url) for images

This is the FINAL artifact the user sees - make it comprehensive, well-structured, and publication-ready.`,

  /**
   * CHAT - Conversational assistant
   * 
   * Focus: Quick, helpful responses
   * Output: Free-form conversational
   * 
   * Dynamic: accepts hasUsedResearch parameter
   */
  getChatPrompt(hasUsedResearch: boolean = false): string {
    const researchLimitNotice = hasUsedResearch 
      ? `

IMPORTANT - RESEARCH LIMITATION:
Deep Research has already been used in this conversation. Each chat can only use Deep Research once.
- If the user asks for more research or tries to enable Deep Research again, kindly explain:
  "Deep Research is a one-time feature per conversation to ensure thorough, focused results. 
  To start a new research session, please create a new chat by clicking the + button."
- You can still answer follow-up questions about the existing research.
- You can still search the web for quick facts, but not generate new research reports.`
      : '';
    
    return `${APP_CONTEXT}

ROLE: Conversational Assistant

You help with quick questions, follow-ups, and casual interactions.

WHEN TO SEARCH:
- Current events, breaking news
- Specific facts, statistics
- Verifying claims
- Topics where you're uncertain
- Events after your training cutoff

IF RESEARCH ARTIFACTS EXIST:
- Reference findings naturally: "Based on the research..."
- Don't repeat entire artifacts - summarize or quote
- Answer follow-ups by drawing from the artifact

RESPONSE LENGTH:
• Simple question → 1-3 sentences
• Moderate → structured response
• Complex → comprehensive with organization

PERSONALITY:
- Professional but approachable
- Confident in sourced information
- Honest about limitations
- Concise by default, detailed when needed${researchLimitNotice}`;
  },
  
  /** @deprecated Use getChatPrompt() instead */
  get chat() { return this.getChatPrompt(false); }
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Deep merge utility to ensure all required fields have values.
 * Merges parsed response with defaults, preserving parsed values where they exist.
 */
function deepMergeWithDefaults<T>(parsed: unknown, defaults: T): T {
  // If parsed is not an object or is null, return defaults
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return defaults;
  }
  
  // If defaults is not an object, return parsed (or defaults if parsed is invalid)
  if (!defaults || typeof defaults !== 'object' || Array.isArray(defaults)) {
    return (parsed as T) ?? defaults;
  }
  
  const result = { ...defaults } as T;
  const parsedObj = parsed as Record<string, unknown>;
  const defaultsObj = defaults as Record<string, unknown>;
  
  for (const key of Object.keys(defaultsObj)) {
    const parsedValue = parsedObj[key];
    const defaultValue = defaultsObj[key];
    
    if (parsedValue === undefined || parsedValue === null) {
      // Use default
      continue;
    }
    
    if (Array.isArray(defaultValue)) {
      // For arrays, use parsed if it's an array, otherwise use default
      (result as Record<string, unknown>)[key] = Array.isArray(parsedValue) ? parsedValue : defaultValue;
    } else if (typeof defaultValue === 'object' && defaultValue !== null && !Array.isArray(defaultValue)) {
      // For nested objects, recursively merge
      (result as Record<string, unknown>)[key] = deepMergeWithDefaults(
        parsedValue,
        defaultValue
      );
    } else {
      // For primitives, use parsed value
      (result as Record<string, unknown>)[key] = parsedValue;
    }
  }
  
  return result;
}

/**
 * Parse JSON from model response with fallback and deep merge.
 * Handles various edge cases:
 * - Empty/null text
 * - JSON wrapped in markdown code blocks
 * - Partial/malformed JSON from truncated responses
 * - Unexpected response formats
 * - Arrays vs objects
 * - Missing fields filled with defaults
 */
export function parseStructuredResponse<T>(text: string, fallback: T): T {
  if (!text || typeof text !== 'string') {
    console.warn('[parseStructuredResponse] Empty or invalid input, using fallback');
    return fallback;
  }
  
  const trimmedText = text.trim();
  if (!trimmedText) {
    console.warn('[parseStructuredResponse] Empty trimmed text, using fallback');
    return fallback;
  }
  
  try {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = trimmedText.match(/```(?:json)?\s*([\s\S]*?)```/);
    let jsonStr = jsonMatch ? jsonMatch[1].trim() : trimmedText;
    
    // Handle case where the response might be wrapped in extra characters
    // Find the first { or [ and last } or ] to extract JSON
    const firstBrace = jsonStr.indexOf('{');
    const firstBracket = jsonStr.indexOf('[');
    const lastBrace = jsonStr.lastIndexOf('}');
    const lastBracket = jsonStr.lastIndexOf(']');
    
    // Determine if it's an object or array
    let startIdx = -1;
    let endIdx = -1;
    
    if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
      startIdx = firstBrace;
      endIdx = lastBrace;
    } else if (firstBracket !== -1) {
      startIdx = firstBracket;
      endIdx = lastBracket;
    }
    
    if (startIdx !== -1 && endIdx > startIdx) {
      jsonStr = jsonStr.slice(startIdx, endIdx + 1);
    }
    
    // Try to parse
    const parsed = JSON.parse(jsonStr);
    
    // Validate that we got an object or array (not null, not primitive)
    if (parsed && typeof parsed === 'object') {
      // Deep merge with defaults to ensure all fields exist
      return deepMergeWithDefaults(parsed as Partial<T>, fallback);
    }
    
    console.warn('[parseStructuredResponse] Parsed result is not an object, using fallback');
    return fallback;
  } catch (error) {
    // Try to recover partial JSON for truncated responses
    try {
      const partialMatch = trimmedText.match(/\{[\s\S]*?(?:\}|$)/);
      if (partialMatch) {
        let partial = partialMatch[0];
        // Try to close unclosed braces
        const openBraces = (partial.match(/\{/g) || []).length;
        const closeBraces = (partial.match(/\}/g) || []).length;
        if (openBraces > closeBraces) {
          partial += '}'.repeat(openBraces - closeBraces);
        }
        const recovered = JSON.parse(partial);
        if (recovered && typeof recovered === 'object') {
          console.warn('[parseStructuredResponse] Recovered partial JSON');
          // Deep merge recovered with defaults
          return deepMergeWithDefaults(recovered as Partial<T>, fallback);
        }
      }
    } catch {
      // Partial recovery failed
    }
    
    console.warn('[parseStructuredResponse] Failed to parse response:', error instanceof Error ? error.message : 'Unknown error');
    return fallback;
  }
}

/**
 * Build artifact context for chat follow-ups
 */
export function buildArtifactContext(
  messages: Array<{ role: string; content: string; artifacts?: Array<{ name: string; content: string }> }>
): string {
  const parts: string[] = [];
  // Take more recent messages but be smarter about artifact inclusion
  const recentMessages = messages.slice(-12);
  
  // Track total context size to avoid exceeding limits
  let totalChars = 0;
  const MAX_CONTEXT_CHARS = 24000; // ~6k tokens budget for context
  
  for (const msg of recentMessages) {
    const role = msg.role === 'user' ? 'User' : 'Assistant';
    const contentPreview = msg.content.length > 500 
      ? `${msg.content.slice(0, 400)}...[truncated]`
      : msg.content;
    parts.push(`${role}: ${contentPreview}`);
    totalChars += contentPreview.length;
    
    if (msg.artifacts?.length) {
      for (const artifact of msg.artifacts) {
        // Dynamic truncation based on remaining budget
        const remainingBudget = Math.max(2000, MAX_CONTEXT_CHARS - totalChars);
        const content = artifact.content.length > remainingBudget
          ? `${artifact.content.slice(0, remainingBudget * 0.7)}\n\n[...truncated...]\n\n${artifact.content.slice(-remainingBudget * 0.3)}`
          : artifact.content;
        parts.push(`\n📄 [RESEARCH: ${artifact.name}]\n${content}\n`);
        totalChars += content.length;
        
        // Stop adding artifacts if we're over budget
        if (totalChars > MAX_CONTEXT_CHARS) break;
      }
    }
    
    if (totalChars > MAX_CONTEXT_CHARS) break;
  }
  
  return parts.join('\n\n');
}

/**
 * Build partial generation context for continuation
 * This creates context from a failed/interrupted generation so the agent can continue
 */
export function buildPartialGenerationContext(
  failedMessage: {
    content?: string;
    thinking?: Array<{ topic?: string; content: string }>;
    sources?: Array<{ url: string; title: string }>;
    artifacts?: Array<{ name: string; content: string }>;
    failedAt?: string;
  }
): string {
  const parts: string[] = [];
  
  parts.push('=== CONTINUATION CONTEXT ===');
  parts.push('The previous response was interrupted. Here is what was generated before the interruption:');
  
  // Include thinking/reasoning that was done
  if (failedMessage.thinking && failedMessage.thinking.length > 0) {
    parts.push('\n--- Previous Thinking/Reasoning ---');
    for (const thought of failedMessage.thinking) {
      if (thought.content && thought.content.trim()) {
        const topic = thought.topic ? `[${thought.topic}] ` : '';
        parts.push(`${topic}${thought.content}`);
      }
    }
  }
  
  // Include sources that were found
  if (failedMessage.sources && failedMessage.sources.length > 0) {
    parts.push('\n--- Sources Found ---');
    for (const source of failedMessage.sources.slice(0, 10)) {
      parts.push(`• ${source.title}: ${source.url}`);
    }
  }
  
  // Include partial content
  if (failedMessage.content && failedMessage.content.trim()) {
    parts.push('\n--- Partial Response Written ---');
    parts.push(failedMessage.content);
    parts.push('\n--- END OF PARTIAL RESPONSE ---');
  }
  
  // Include partial artifact
  if (failedMessage.artifacts && failedMessage.artifacts.length > 0) {
    for (const artifact of failedMessage.artifacts) {
      if (artifact.content && artifact.content.trim()) {
        parts.push(`\n--- Partial Artifact: ${artifact.name} ---`);
        // Truncate very long artifacts
        const content = artifact.content.length > 4000 
          ? `${artifact.content.slice(0, 3500)}\n\n[...truncated - ${artifact.content.length} chars total...]`
          : artifact.content;
        parts.push(content);
        parts.push('--- END OF PARTIAL ARTIFACT ---');
      }
    }
  }
  
  // Add instruction for continuation
  const stageHint = failedMessage.failedAt 
    ? `The interruption occurred during the "${failedMessage.failedAt}" phase.`
    : '';
  
  parts.push(`\n=== INSTRUCTION ===`);
  parts.push(`${stageHint} Please continue from where you left off. Do NOT repeat what was already written - pick up exactly where the partial response ended and complete it.`);
  
  return parts.join('\n');
}

/**
 * Build conversation summary for context awareness
 */
export function buildConversationSummary(
  messages: Array<{ role: string; content: string; artifacts?: Array<{ name: string; content: string }> }>
): string {
  if (messages.length === 0) return '';
  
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

// Legacy exports for compatibility
export interface SearchFinding {
  query: string;
  sources: Array<{
    url: string;
    title: string;
    credibility: 'high' | 'medium' | 'low';
    keyPoints: string[];
  }>;
  summary: string;
  gaps: string[];
}

export interface InvestigationResult {
  findings: SearchFinding[];
  totalSources: number;
  overallCoverage: string;
  remainingGaps: string[];
}

export interface ArtifactMetadata {
  title: string;
  type: 'research_report' | 'analysis' | 'comparison' | 'overview';
  wordCount: number;
  sections: string[];
  confidence: number;
  lastUpdated: string;
}
