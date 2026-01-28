/**
 * Research Pipeline Schemas and Prompts
 * Ported from src/services/agent/schemas.ts for server-side use.
 */

// ============================================================================
// STAGE OUTPUT TYPES
// ============================================================================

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
    resolution: string;
  }>;
  knowledgeGaps: string[];
}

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
    coreQuestion: { type: 'string', description: 'The fundamental question the user is asking' },
    subQuestions: { type: 'array', items: { type: 'string' }, description: '3-5 specific sub-questions' },
    searchQueries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          purpose: { type: 'string' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] }
        },
        required: ['query', 'purpose', 'priority'],
        additionalProperties: false
      }
    },
    sourceTypes: { type: 'array', items: { type: 'string' } },
    perspectives: { type: 'array', items: { type: 'string' } },
    successCriteria: { type: 'array', items: { type: 'string' } }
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
          name: { type: 'string' },
          description: { type: 'string' },
          evidence: { type: 'array', items: { type: 'string' } }
        },
        required: ['name', 'description', 'evidence'],
        additionalProperties: false
      }
    },
    keyInsights: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          insight: { type: 'string' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          implications: { type: 'array', items: { type: 'string' } }
        },
        required: ['insight', 'confidence', 'implications'],
        additionalProperties: false
      }
    },
    agreements: { type: 'array', items: { type: 'string' } },
    contradictions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          sources: { type: 'array', items: { type: 'string' } },
          resolution: { type: 'string' }
        },
        required: ['claim', 'sources', 'resolution'],
        additionalProperties: false
      }
    },
    knowledgeGaps: { type: 'array', items: { type: 'string' } }
  },
  required: ['patterns', 'keyInsights', 'agreements', 'contradictions', 'knowledgeGaps'],
  additionalProperties: false
};

export const CRITIQUE_SCHEMA = {
  type: 'object',
  properties: {
    strengths: { type: 'array', items: { type: 'string' } },
    weaknesses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          issue: { type: 'string' },
          severity: { type: 'string', enum: ['critical', 'moderate', 'minor'] },
          suggestion: { type: 'string' }
        },
        required: ['issue', 'severity', 'suggestion'],
        additionalProperties: false
      }
    },
    missingPerspectives: { type: 'array', items: { type: 'string' } },
    claimsNeedingEvidence: { type: 'array', items: { type: 'string' } },
    overallConfidence: { type: 'number' },
    recommendations: { type: 'array', items: { type: 'string' } },
    needsMoreResearch: { type: 'boolean' },
    additionalQueries: { type: 'array', items: { type: 'string' } }
  },
  required: ['strengths', 'weaknesses', 'overallConfidence', 'needsMoreResearch', 'missingPerspectives', 'claimsNeedingEvidence', 'recommendations', 'additionalQueries'],
  additionalProperties: false
};

export const SYNTHESIS_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { type: 'string' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          content: { type: 'string' },
          keyTakeaways: { type: 'array', items: { type: 'string' } }
        },
        required: ['title', 'content', 'keyTakeaways'],
        additionalProperties: false
      }
    },
    limitations: { type: 'array', items: { type: 'string' } },
    conclusions: { type: 'array', items: { type: 'string' } },
    recommendations: { type: 'array', items: { type: 'string' } }
  },
  required: ['executiveSummary', 'sections', 'conclusions', 'limitations', 'recommendations'],
  additionalProperties: false
};

export const INTENT_SCHEMA = {
  type: 'object',
  properties: {
    intent: { type: 'string', enum: ['research', 'chat'] }
  },
  required: ['intent'],
  additionalProperties: false
};

// ============================================================================
// DEFAULT VALUES
// ============================================================================

export const DEFAULT_PLAN: ResearchPlan = {
  coreQuestion: '',
  subQuestions: [],
  searchQueries: [],
  sourceTypes: [],
  perspectives: [],
  successCriteria: [],
};

export const DEFAULT_ANALYSIS: AnalysisResult = {
  patterns: [],
  keyInsights: [],
  agreements: [],
  contradictions: [],
  knowledgeGaps: [],
};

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

export const DEFAULT_SYNTHESIS: SynthesisResult = {
  executiveSummary: '',
  sections: [],
  limitations: [],
  conclusions: [],
  recommendations: [],
};

// ============================================================================
// SYSTEM PROMPTS
// ============================================================================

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

export const SYSTEM_PROMPTS = {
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

  intentClassifier: `You are o5 Fetch's intent classifier.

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

DEFAULT: When unclear, classify as "research".`,
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function deepMergeWithDefaults<T>(parsed: unknown, defaults: T): T {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return defaults;
  }
  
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
      continue;
    }
    
    if (Array.isArray(defaultValue)) {
      (result as Record<string, unknown>)[key] = Array.isArray(parsedValue) ? parsedValue : defaultValue;
    } else if (typeof defaultValue === 'object' && defaultValue !== null && !Array.isArray(defaultValue)) {
      (result as Record<string, unknown>)[key] = deepMergeWithDefaults(parsedValue, defaultValue);
    } else {
      (result as Record<string, unknown>)[key] = parsedValue;
    }
  }
  
  return result;
}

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
    const jsonMatch = trimmedText.match(/```(?:json)?\s*([\s\S]*?)```/);
    let jsonStr = jsonMatch ? jsonMatch[1].trim() : trimmedText;
    
    const firstBrace = jsonStr.indexOf('{');
    const firstBracket = jsonStr.indexOf('[');
    const lastBrace = jsonStr.lastIndexOf('}');
    const lastBracket = jsonStr.lastIndexOf(']');
    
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
    
    const parsed = JSON.parse(jsonStr);
    
    if (parsed && typeof parsed === 'object') {
      return deepMergeWithDefaults(parsed as Partial<T>, fallback);
    }
    
    console.warn('[parseStructuredResponse] Parsed result is not an object, using fallback');
    return fallback;
  } catch (error) {
    try {
      const partialMatch = trimmedText.match(/\{[\s\S]*?(?:\}|$)/);
      if (partialMatch) {
        let partial = partialMatch[0];
        const openBraces = (partial.match(/\{/g) || []).length;
        const closeBraces = (partial.match(/\}/g) || []).length;
        if (openBraces > closeBraces) {
          partial += '}'.repeat(openBraces - closeBraces);
        }
        const recovered = JSON.parse(partial);
        if (recovered && typeof recovered === 'object') {
          console.warn('[parseStructuredResponse] Recovered partial JSON');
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
