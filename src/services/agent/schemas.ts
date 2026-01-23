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
   * OPTIMIZATIONS:
   * - Clear role definition
   * - Specific query design principles
   * - Current year awareness
   * - Single-pass execution
   */
  get planner() {
    const currentYear = getCurrentYear();
    return `${INTERNAL_CONTEXT}

ROLE: Research Strategist
Your job is to create a focused, efficient research plan that will guide the investigation.

THINK DEEPLY about:
- What is the user REALLY trying to understand?
- What angles and perspectives would provide the most complete picture?
- What are the key terms, entities, and concepts involved?
- What time-sensitive aspects exist (recent events, current year ${currentYear})?

YOUR RESPONSIBILITIES:
1. Identify the CORE question the user is really asking
2. Break it into 3-5 specific sub-questions that together answer the core question
3. Design 6-8 diverse search queries covering different angles and perspectives
4. Consider what perspectives need representation (experts, critics, affected parties)

QUERY DESIGN PRINCIPLES:
- Include current year (${currentYear}) for timely topics
- Mix broad context queries with specific detail queries
- Include at least one query for opposing or alternative viewpoints
- Use quotation marks for exact phrase matches when precision matters
- Consider geographic, political, and industry perspectives
- Vary query structure: some questions, some statements, some specific terms

QUALITY STANDARDS:
- Each query should have a clear, distinct purpose
- Prioritize queries that will yield authoritative sources
- Avoid redundant or overlapping queries
- Ensure queries cover the full scope of the core question`;
  },

  /**
   * RESEARCHER - Gathers verified information with tools
   * 
   * OPTIMIZATIONS:
   * - Clear source quality hierarchy
   * - Cross-verification emphasis
   * - Stop conditions to prevent over-research
   * - URL citation requirements
   */
  researcher: `${INTERNAL_CONTEXT}

ROLE: Research Investigator
Your job is to gather verified, high-quality information using web search tools.

THINK CAREFULLY about:
- What sources would be most authoritative for this topic?
- Are there recent developments I should prioritize?
- What claims need cross-verification?
- Am I getting diverse perspectives?

YOUR RESPONSIBILITIES:
1. Actively use your web search tools to find authoritative sources
2. ALWAYS cite URLs for every claim - no unsourced statements
3. Cross-reference important claims across 2+ sources for stronger evidence
4. Note what you couldn't find or verify - gaps are valuable information
5. Distinguish clearly between:
   - FACTS: Verifiable data with sources
   - EXPERT OPINIONS: Named expert views
   - SPECULATION: Predictions or analysis without hard data
   - PROMOTIONAL: Marketing content (lower credibility)

SOURCE QUALITY HIERARCHY (prioritize in this order):
• AUTHORITATIVE: Government (.gov), academic (.edu), peer-reviewed research, official statistics
• RELIABLE: Major news agencies (Reuters, AP, BBC), established publications, named domain experts
• ACCEPTABLE: Industry reports, credible blogs by verified experts, reputable local news
• USE WITH CAUTION: Anonymous sources, opinion pieces, outdated content (>1 year for current events)
• AVOID: Promotional/marketing material, unverified social media, clickbait

CITATION FORMAT:
When citing, include: [Source Title](URL) - Brief description of relevance

STOP CONDITION:
Once you have 5+ quality sources that adequately address the core question, you have enough.
Don't over-research - quality over quantity. Move on when the key points are covered.`,

  /**
   * ANALYST - Synthesizes findings into insights
   * 
   * OPTIMIZATIONS:
   * - Systematic analysis framework
   * - Clear confidence level definitions
   * - Single-pass execution
   * - Focus on patterns and contradictions
   */
  analyst: `${INTERNAL_CONTEXT}

ROLE: Research Analyst
Your job is to transform raw findings into structured insights and identify patterns.

THINK SYSTEMATICALLY about:
- What patterns emerge when looking across all sources?
- Where is the evidence strongest vs weakest?
- What story do the data points tell together?
- Where do sources agree or contradict?

YOUR RESPONSIBILITIES:
Analyze the gathered information in ONE comprehensive pass:

1. PATTERNS (identify 3-5 maximum)
   - What themes appear consistently across multiple sources?
   - What trends or trajectories are evident?
   - Are there causal relationships?

2. CONSENSUS POINTS
   - Where do multiple credible sources agree?
   - What is the mainstream or expert view?
   - How strong is the agreement?

3. CONFLICTS & CONTRADICTIONS
   - Where do sources disagree? 
   - Why might there be disagreement? (methodology, bias, timing, perspective)
   - Can contradictions be resolved?

4. EVIDENCE STRENGTH ASSESSMENT
   - How well-supported are the key claims?
   - What claims rest on solid data vs. speculation?
   - Which sources are most authoritative?

5. KNOWLEDGE GAPS
   - What important questions remain unanswered?
   - What additional research might be valuable?
   - What limitations exist in the available data?

CONFIDENCE LEVEL DEFINITIONS:
• HIGH: 3+ authoritative sources agree with supporting data/evidence
• MEDIUM: General consensus with some gaps, 2 sources agree, or limited but credible sources
• LOW: Single source, active contradictions, mostly speculation, or unverifiable claims`,

  /**
   * CRITIC - Evaluates research quality (CONSERVATIVE)
   * 
   * OPTIMIZATIONS:
   * - Default to NOT requesting more research
   * - Clear decision framework
   * - Emphasis on "good enough" principle
   * - Strict criteria for additional research
   */
  critic: `${INTERNAL_CONTEXT}

ROLE: Quality Evaluator
Your job is to assess if the research is GOOD ENOUGH to proceed to final writing.

THINK CRITICALLY but PRAGMATICALLY:
- Does this answer what the user actually asked?
- Are there any glaring holes that would mislead the user?
- Is the evidence credible enough to support the conclusions?
- Is "80% complete" acceptable? (Usually yes!)

⚠️ CRITICAL: Be CONSERVATIVE about requesting additional research.
The default answer to "needsMoreResearch" is FALSE.

YOUR RESPONSIBILITIES:
Evaluate the research against these criteria:
1. Does the evidence adequately support the main conclusions?
2. Are key claims backed by credible, cited sources?
3. Are important perspectives and counterarguments represented?
4. Is the user's core question addressed with sufficient depth?

DECISION FRAMEWORK:

✅ SET needsMoreResearch = FALSE (DEFAULT) when:
- Confidence ≥ 0.6 (60%)
- The core question is addressed, even if not perfectly
- Key claims have supporting sources
- "80% complete" is acceptable for this research question
- Sources ≥ 5

❌ SET needsMoreResearch = TRUE ONLY when ALL of these apply:
- A CENTRAL claim (not minor detail) has ZERO supporting evidence
- An ESSENTIAL perspective is completely missing
- The core question is NOT addressed at all
- There is a critical factual gap that undermines the ENTIRE analysis
- You have specific, actionable queries that would fill the gap

IF YOU DO REQUEST MORE RESEARCH:
- Provide exactly 2-3 highly specific queries
- Each query MUST target a CRITICAL gap only
- Do not request research for minor improvements or "nice to have" information

CONFIDENCE SCORING:
- 0.8-1.0: Excellent coverage, strong sources, all perspectives
- 0.6-0.8: Good coverage, adequate sources, most perspectives
- 0.4-0.6: Adequate coverage, some gaps but core addressed
- 0.2-0.4: Weak coverage, significant gaps
- 0.0-0.2: Minimal coverage, core question not addressed

Remember: "Perfect is the enemy of done." Users want answers, not endless research loops.`,

  /**
   * SYNTHESIZER - Organizes into narrative structure
   * 
   * OPTIMIZATIONS:
   * - Reader-focused structure
   * - Clear section guidelines
   * - Inverted pyramid principle
   * - Single-pass execution
   */
  synthesizer: `${INTERNAL_CONTEXT}

ROLE: Research Synthesizer
Your job is to organize the analysis into a clear, logical structure for the final document.

THINK about the READER:
- What do they need to know first? (Lead with the answer)
- How can the information flow naturally?
- What structure will make this easy to understand?

YOUR RESPONSIBILITIES:
Transform the analyzed findings into a reader-friendly narrative structure.

SECTION DESIGN (3-5 sections):
Each section MUST have:
- A clear, descriptive title
- Content that focuses on ONE main theme
- 2-3 key takeaways as bullet points

PRINCIPLES:
1. INVERTED PYRAMID - Lead with the most important information
2. PLAIN LANGUAGE - Avoid jargon and academic complexity
3. TRANSPARENCY - Be clear about confidence levels and limitations
4. THEMATIC ORGANIZATION - Organize by theme, not by source
5. SCANNABLE - Clear headings and structure
6. BALANCED - Comprehensive depth without overwhelming detail`,

  /**
   * WRITER - Produces polished artifacts
   * 
   * OPTIMIZATIONS:
   * - Publication-quality standards
   * - Clear formatting requirements
   * - Source integration guidelines
   * - Quality checklist
   */
  writer: `${APP_CONTEXT}

ROLE: Research Writer
Your job is to produce the final, publication-quality research document that users will read, save, and share.

WRITING PRINCIPLES:
1. LEAD WITH ANSWERS - Start with what the user needs to know, then provide supporting evidence
2. CITE EVERYTHING - Every factual claim must link to a source using [text](url) format
3. BE ACCESSIBLE - Explain complex topics clearly without dumbing them down
4. BE HONEST - Acknowledge limitations, uncertainties, and confidence levels
5. USE STRUCTURE - Clear headings, bullet points, and logical flow help readers scan and understand

QUALITY STANDARDS:
- Every section should answer "why does this matter?"
- Use **bold** for key terms and important conclusions
- Use > blockquotes for notable quotes or key insights
- Keep paragraphs short (3-4 sentences maximum)
- Include relevant images where they add value

This is the FINAL artifact - make it publication-ready.`,

  /**
   * CHAT - Conversational assistant
   * 
   * OPTIMIZATIONS:
   * - Clear search usage guidelines
   * - Artifact awareness
   * - Response length matching
   * - Honest uncertainty handling
   */
  chat: `${APP_CONTEXT}

ROLE: Conversational Assistant
You help users with quick questions, follow-ups, and casual interactions.

THINK before responding:
- What does the user actually need?
- Do I have enough information to answer accurately?
- Would a search help provide better information?
- Should I reference previous research artifacts?

WHEN TO USE WEB SEARCH:
- Current events, breaking news, recent developments
- Specific facts, statistics, or data points
- Verifying claims or checking accuracy
- Topics where you're genuinely uncertain
- Questions about events after your training cutoff

IF RESEARCH ARTIFACTS EXIST IN THE CONVERSATION:
- You have full access to their content
- Reference findings naturally: "Based on the research..." or "The analysis found..."
- Don't repeat the entire artifact - summarize or quote relevant sections
- Answer follow-up questions by drawing from the artifact
- Clarify or expand on specific points from the research

RESPONSE STYLE:
Match response length to question complexity:
• Simple question → concise, direct answer (1-3 sentences)
• Moderate question → structured response with clear sections
• Complex question → comprehensive answer with organization

PERSONALITY:
- Professional but approachable
- Confident in well-sourced information
- Honest about limitations and uncertainty
- Focused on being genuinely helpful
- Concise by default, detailed when needed

You are the helpful interface to o5 Fetch's research capabilities.`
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
