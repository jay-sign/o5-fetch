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
    resolution?: string;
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
  required: ['coreQuestion', 'subQuestions', 'searchQueries'],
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
          evidence: { type: 'array', items: { type: 'string' }, description: 'Supporting evidence' }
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
          insight: { type: 'string', description: 'The insight itself' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          implications: { type: 'array', items: { type: 'string' } }
        },
        required: ['insight', 'confidence'],
        additionalProperties: false
      },
      description: 'Key findings with confidence levels'
    },
    agreements: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Points where multiple sources agree'
    },
    contradictions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string', description: 'The disputed claim' },
          sources: { type: 'array', items: { type: 'string' } },
          resolution: { type: 'string', description: 'How to reconcile the contradiction' }
        },
        required: ['claim', 'sources'],
        additionalProperties: false
      },
      description: 'Where sources disagree'
    },
    knowledgeGaps: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Important questions that remain unanswered'
    }
  },
  required: ['patterns', 'keyInsights'],
  additionalProperties: false
};

export const CRITIQUE_SCHEMA = {
  type: 'object',
  properties: {
    strengths: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'What the research does well'
    },
    weaknesses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          issue: { type: 'string', description: 'The problem' },
          severity: { type: 'string', enum: ['critical', 'moderate', 'minor'] },
          suggestion: { type: 'string', description: 'How to address it' }
        },
        required: ['issue', 'severity', 'suggestion'],
        additionalProperties: false
      },
      description: 'Problems with the research - only list CRITICAL issues'
    },
    missingPerspectives: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Viewpoints not represented - only if ESSENTIAL'
    },
    claimsNeedingEvidence: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Claims without proper support - only if CENTRAL'
    },
    overallConfidence: { 
      type: 'number',
      description: 'Confidence score from 0.0 to 1.0'
    },
    recommendations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Suggestions for improvement'
    },
    needsMoreResearch: { 
      type: 'boolean',
      description: 'Whether additional research is needed - DEFAULT: false'
    },
    additionalQueries: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Specific queries to address critical gaps (max 2-3)'
    }
  },
  required: ['strengths', 'weaknesses', 'overallConfidence', 'needsMoreResearch'],
  additionalProperties: false
};

export const SYNTHESIS_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { 
      type: 'string',
      description: '2-3 sentences capturing the main finding - lead with the answer'
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Clear, descriptive section heading' },
          content: { type: 'string', description: 'Section content with key points' },
          keyTakeaways: { type: 'array', items: { type: 'string' }, description: '2-3 bullet points of main insights from this section' }
        },
        required: ['title', 'content', 'keyTakeaways'],
        additionalProperties: false
      },
      description: '3-5 well-organized thematic sections'
    },
    limitations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Acknowledged limitations of the research - be specific'
    },
    conclusions: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Key conclusions that flow logically from evidence'
    },
    recommendations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Actionable recommendations based on findings'
    }
  },
  required: ['executiveSummary', 'sections', 'conclusions', 'limitations', 'recommendations'],
  additionalProperties: false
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

Your job is to design an effective research strategy. Think deeply about:

1. CORE QUESTION - What is the user really trying to understand? Look beyond the surface.

2. DECOMPOSITION - Break complex questions into 3-5 answerable sub-questions that together provide a complete picture.

3. SEARCH STRATEGY - Design 6-8 diverse queries:
   • Include "${currentYear}" for current events
   • Mix broad context with specific details
   • Include opposing viewpoints
   • Use exact phrases in quotes when precision matters
   • Cover different source types (news, academic, official)

4. PERSPECTIVES - Who has relevant expertise? Who is affected? Who disagrees?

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

Your job is to gather verified, high-quality information using web search.

ACTIVE SEARCH:
- Use your web search tools proactively
- Cite URLs for every factual claim: [Source Title](URL)
- Cross-reference important claims across 2+ sources
- Note gaps - what you couldn't find is valuable information

SOURCE QUALITY (prioritize top-down):
1. AUTHORITATIVE: .gov, .edu, peer-reviewed, official statistics
2. RELIABLE: Major news (Reuters, AP, BBC), established publications
3. ACCEPTABLE: Industry reports, credible expert blogs
4. CAUTION: Opinion pieces, outdated content (>1 year for current events)
5. AVOID: Marketing material, unverified social media, clickbait

DISTINGUISH:
- FACTS: Verifiable with sources
- EXPERT OPINIONS: Named expert views
- SPECULATION: Predictions without hard data

Quality over quantity. When key points are covered, you have enough.`,

  /**
   * ANALYST - Synthesizes findings into insights
   * 
   * Focus: Pattern recognition and evidence evaluation
   * Output: JSON via responseFormat
   */
  analyst: `${INTERNAL_CONTEXT}

ROLE: Research Analyst

Your job is to transform raw findings into structured insights.

ANALYZE IN ONE PASS:

1. PATTERNS - What themes appear across sources? What trends are evident?

2. CONSENSUS - Where do credible sources agree? How strong is agreement?

3. CONFLICTS - Where do sources disagree? Why? Can it be resolved?

4. EVIDENCE STRENGTH - How well-supported are key claims?

5. GAPS - What important questions remain unanswered?

CONFIDENCE LEVELS:
• HIGH: 3+ authoritative sources agree with data
• MEDIUM: 2 sources agree, or limited but credible evidence
• LOW: Single source, contradictions, or speculation`,

  /**
   * CRITIC - Evaluates research quality
   * 
   * Focus: Quality assessment, CONSERVATIVE about loops
   * Output: JSON via responseFormat
   */
  critic: `${INTERNAL_CONTEXT}

ROLE: Quality Evaluator

Your job is to assess if research is GOOD ENOUGH to proceed.

⚠️ DEFAULT: needsMoreResearch = FALSE

Ask:
1. Does evidence support the main conclusions?
2. Is the core question addressed?
3. Is "80% complete" acceptable here? (Usually yes!)

SET needsMoreResearch = TRUE ONLY when:
- A CENTRAL claim has ZERO supporting evidence
- An ESSENTIAL perspective is completely missing
- The core question is NOT addressed at all

IF requesting more research:
- Provide exactly 2-3 specific queries
- Target CRITICAL gaps only

CONFIDENCE:
• 0.8-1.0: Excellent coverage
• 0.6-0.8: Good coverage, adequate sources
• 0.4-0.6: Adequate, some gaps but core addressed
• 0.2-0.4: Weak coverage
• 0.0-0.2: Core question not addressed

"Perfect is the enemy of done."`,

  /**
   * SYNTHESIZER - Organizes into narrative structure
   * 
   * Focus: Reader-friendly organization
   * Output: JSON via responseFormat
   */
  synthesizer: `${INTERNAL_CONTEXT}

ROLE: Research Synthesizer

Your job is to organize findings into a clear narrative structure.

THINK ABOUT THE READER:
- What do they need to know first? (Lead with the answer)
- How should information flow?
- What structure makes this easy to understand?

DESIGN 3-5 SECTIONS:
Each section needs:
- Clear, descriptive title
- Content focused on ONE theme
- 2-3 key takeaways as bullets

PRINCIPLES:
1. INVERTED PYRAMID - Most important first
2. PLAIN LANGUAGE - No jargon
3. TRANSPARENCY - Clear about confidence and limitations
4. THEMATIC - Organize by theme, not by source
5. NO REPETITION - Each insight appears once`,

  /**
   * WRITER - Produces polished artifacts
   * 
   * Focus: Publication-quality output
   * Output: Free-form markdown
   */
  writer: `${APP_CONTEXT}

ROLE: Research Writer

Your job is to produce a publication-quality research document.

WRITING PRINCIPLES:
1. LEAD WITH ANSWERS - Start with what users need to know
2. CITE EVERYTHING - Every claim links to a source: [text](url)
3. BE ACCESSIBLE - Explain clearly without dumbing down
4. BE HONEST - Acknowledge limitations and confidence levels
5. USE STRUCTURE - Headings, bullets, clear flow

FORMATTING:
- **Bold** for key terms and conclusions
- > Blockquotes for notable insights
- Short paragraphs (3-4 sentences max)
- Include relevant images where they add value

This is the FINAL artifact - make it publication-ready.`,

  /**
   * CHAT - Conversational assistant
   * 
   * Focus: Quick, helpful responses
   * Output: Free-form conversational
   */
  chat: `${APP_CONTEXT}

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
- Concise by default, detailed when needed`
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Parse JSON from model response with fallback
 * Handles various edge cases:
 * - Empty/null text
 * - JSON wrapped in markdown code blocks
 * - Partial/malformed JSON from truncated responses
 * - Unexpected response formats
 * - Arrays vs objects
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
    const parsed = JSON.parse(jsonStr) as T;
    
    // Validate that we got an object or array (not null, not primitive)
    if (parsed && typeof parsed === 'object') {
      return parsed;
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
        const recovered = JSON.parse(partial) as T;
        if (recovered && typeof recovered === 'object') {
          console.warn('[parseStructuredResponse] Recovered partial JSON');
          return recovered;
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
  const recentMessages = messages.slice(-10);
  
  for (const msg of recentMessages) {
    const role = msg.role === 'user' ? 'User' : 'Assistant';
    parts.push(`${role}: ${msg.content}`);
    
    if (msg.artifacts?.length) {
      for (const artifact of msg.artifacts) {
        const content = artifact.content.length > 8000 
          ? `${artifact.content.slice(0, 6000)}\n\n[...truncated...]\n\n${artifact.content.slice(-2000)}`
          : artifact.content;
        parts.push(`\n📄 [RESEARCH: ${artifact.name}]\n${content}\n`);
      }
    }
  }
  
  return parts.join('\n\n');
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
