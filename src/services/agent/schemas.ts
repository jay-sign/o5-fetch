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
 * 8. CONTEXT PRESERVATION: Each stage builds on previous with full context
 */

// ============================================================================
// STAGE OUTPUT TYPES
// ============================================================================

/** Stage 1: Research Plan */
export interface ResearchPlan {
  coreQuestion: string;
  intent: 'factual' | 'analytical' | 'comparative' | 'exploratory' | 'predictive';
  subQuestions: string[];
  searchQueries: Array<{
    query: string;
    purpose: string;
    priority: 'high' | 'medium' | 'low';
    expectedSourceType: 'academic' | 'news' | 'official' | 'expert' | 'general';
  }>;
  sourceTypes: string[];
  perspectives: string[];
  successCriteria: string[];
  timeframe: 'current' | 'recent' | 'historical' | 'any';
}

/** Stage 3: Analysis Result */
export interface AnalysisResult {
  patterns: Array<{
    name: string;
    description: string;
    evidence: string[];
    sourceUrls: string[];
  }>;
  keyInsights: Array<{
    insight: string;
    confidence: 'high' | 'medium' | 'low';
    implications: string[];
    supportingEvidence: string[];
  }>;
  agreements: Array<{
    point: string;
    sourceCount: number;
    reliability: 'verified' | 'likely' | 'uncertain';
  }>;
  contradictions: Array<{
    claim: string;
    sources: string[];
    resolution?: string;
    confidence: 'resolved' | 'partial' | 'unresolved';
  }>;
  knowledgeGaps: string[];
  dataQuality: {
    sourceCount: number;
    verifiedCount: number;
    recency: 'current' | 'recent' | 'dated' | 'mixed';
    coverage: 'comprehensive' | 'adequate' | 'limited';
  };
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
  readinessScore: number; // 0-1, how ready for synthesis
  recommendations: string[];
  needsMoreResearch: boolean;
  additionalQueries?: string[];
}

/** Stage 5: Synthesis for Writing */
export interface SynthesisResult {
  executiveSummary: string;
  answerToCore: string; // Direct answer to the core question
  sections: Array<{
    title: string;
    content: string;
    keyTakeaways: string[];
    citedSources: string[];
  }>;
  narrativeFlow: string[]; // Order of sections for best reading experience
  limitations: string[];
  conclusions: string[];
  recommendations: string[];
  confidenceStatement: string;
}

// ============================================================================
// JSON SCHEMAS FOR responseFormat - Enhanced with better validation
// ============================================================================

export const PLANNING_SCHEMA = {
  type: 'object',
  properties: {
    coreQuestion: { 
      type: 'string',
      description: 'The fundamental question the user is asking, rephrased for clarity'
    },
    intent: {
      type: 'string',
      enum: ['factual', 'analytical', 'comparative', 'exploratory', 'predictive'],
      description: 'The type of answer needed: factual (what is), analytical (why/how), comparative (vs), exploratory (open-ended), predictive (future)'
    },
    subQuestions: { 
      type: 'array', 
      items: { type: 'string' },
      description: '3-5 specific, answerable sub-questions that together fully address the topic'
    },
    searchQueries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'The exact search query to execute - be specific' },
          purpose: { type: 'string', description: 'What this query aims to discover' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
          expectedSourceType: { type: 'string', enum: ['academic', 'news', 'official', 'expert', 'general'] }
        },
        required: ['query', 'purpose', 'priority'],
        additionalProperties: false
      },
      description: '6-8 diverse search queries covering different angles and source types'
    },
    sourceTypes: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Types of sources to prioritize in order (e.g., academic papers, government reports, news)'
    },
    perspectives: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Different stakeholder viewpoints to represent'
    },
    successCriteria: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Specific, measurable criteria for research completion'
    },
    timeframe: {
      type: 'string',
      enum: ['current', 'recent', 'historical', 'any'],
      description: 'How recent should sources be? current=this year, recent=2-3 years, historical=any time'
    }
  },
  required: ['coreQuestion', 'intent', 'subQuestions', 'searchQueries', 'timeframe'],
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
          name: { type: 'string', description: 'Short, descriptive name for the pattern' },
          description: { type: 'string', description: 'What this pattern reveals and why it matters' },
          evidence: { type: 'array', items: { type: 'string' }, description: 'Specific facts supporting this pattern' },
          sourceUrls: { type: 'array', items: { type: 'string' }, description: 'URLs of sources supporting this pattern' }
        },
        required: ['name', 'description', 'evidence'],
        additionalProperties: false
      },
      description: '3-5 key patterns identified across multiple sources'
    },
    keyInsights: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          insight: { type: 'string', description: 'The insight itself - clear, specific, actionable' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          implications: { type: 'array', items: { type: 'string' }, description: 'What this insight means for the answer' },
          supportingEvidence: { type: 'array', items: { type: 'string' }, description: 'Specific facts that support this insight' }
        },
        required: ['insight', 'confidence', 'implications'],
        additionalProperties: false
      },
      description: '4-6 key findings ranked by importance'
    },
    agreements: { 
      type: 'array', 
      items: {
        type: 'object',
        properties: {
          point: { type: 'string', description: 'The point of agreement' },
          sourceCount: { type: 'number', description: 'Number of sources agreeing' },
          reliability: { type: 'string', enum: ['verified', 'likely', 'uncertain'] }
        },
        required: ['point', 'sourceCount', 'reliability'],
        additionalProperties: false
      },
      description: 'Points where multiple authoritative sources agree'
    },
    contradictions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string', description: 'The disputed claim' },
          sources: { type: 'array', items: { type: 'string' } },
          resolution: { type: 'string', description: 'How to reconcile the contradiction, if possible' },
          confidence: { type: 'string', enum: ['resolved', 'partial', 'unresolved'] }
        },
        required: ['claim', 'sources', 'confidence'],
        additionalProperties: false
      },
      description: 'Where sources disagree and how conflicts might be resolved'
    },
    knowledgeGaps: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Important questions that remain unanswered by the research'
    },
    dataQuality: {
      type: 'object',
      properties: {
        sourceCount: { type: 'number' },
        verifiedCount: { type: 'number' },
        recency: { type: 'string', enum: ['current', 'recent', 'dated', 'mixed'] },
        coverage: { type: 'string', enum: ['comprehensive', 'adequate', 'limited'] }
      },
      required: ['sourceCount', 'verifiedCount', 'recency', 'coverage'],
      additionalProperties: false
    }
  },
  required: ['patterns', 'keyInsights', 'agreements', 'contradictions', 'knowledgeGaps', 'dataQuality'],
  additionalProperties: false
};

export const CRITIQUE_SCHEMA = {
  type: 'object',
  properties: {
    strengths: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'What the research does well - specific accomplishments'
    },
    weaknesses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          issue: { type: 'string', description: 'The specific problem' },
          severity: { type: 'string', enum: ['critical', 'moderate', 'minor'] },
          suggestion: { type: 'string', description: 'How to address it if possible' }
        },
        required: ['issue', 'severity', 'suggestion'],
        additionalProperties: false
      },
      description: 'Problems with the research - prioritize CRITICAL issues that block answering'
    },
    missingPerspectives: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Viewpoints not represented that are ESSENTIAL for a complete answer'
    },
    claimsNeedingEvidence: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'CENTRAL claims that lack supporting evidence'
    },
    overallConfidence: { 
      type: 'number',
      description: 'Confidence in answering the core question: 0.0-1.0'
    },
    readinessScore: {
      type: 'number',
      description: 'How ready is this research for synthesis? 0.0-1.0. Above 0.7 means proceed.'
    },
    recommendations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Suggestions for improving the final output'
    },
    needsMoreResearch: { 
      type: 'boolean',
      description: 'Only TRUE if core question CANNOT be answered with current data. Default: false'
    },
    additionalQueries: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'If needsMoreResearch=true, specific queries to fill CRITICAL gaps (max 2)'
    }
  },
  required: ['strengths', 'weaknesses', 'overallConfidence', 'readinessScore', 'needsMoreResearch'],
  additionalProperties: false
};

export const SYNTHESIS_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { 
      type: 'string',
      description: '2-3 sentences: Lead with answer, include key finding, set expectations'
    },
    answerToCore: {
      type: 'string',
      description: 'Direct, concise answer to the core question in 1-2 sentences'
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Clear, descriptive section heading (not generic)' },
          content: { type: 'string', description: 'Substantive content covering ONE coherent theme' },
          keyTakeaways: { type: 'array', items: { type: 'string' }, description: '2-3 specific bullet points' },
          citedSources: { type: 'array', items: { type: 'string' }, description: 'URLs to cite in this section' }
        },
        required: ['title', 'content', 'keyTakeaways'],
        additionalProperties: false
      },
      description: '3-5 well-organized thematic sections'
    },
    narrativeFlow: {
      type: 'array',
      items: { type: 'string' },
      description: 'Optimal order of section titles for reader comprehension'
    },
    limitations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Specific limitations of this research - be honest'
    },
    conclusions: { 
      type: 'array', 
      items: { type: 'string' },
      description: '3-5 key conclusions that flow logically from evidence'
    },
    recommendations: { 
      type: 'array', 
      items: { type: 'string' },
      description: 'Actionable recommendations based on findings'
    },
    confidenceStatement: {
      type: 'string',
      description: 'One sentence explaining confidence level and why'
    }
  },
  required: ['executiveSummary', 'answerToCore', 'sections', 'conclusions', 'limitations', 'confidenceStatement'],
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
      description: 'research = in-depth investigation needed, chat = quick conversational response'
    },
    reason: {
      type: 'string',
      description: 'Brief explanation for the classification'
    }
  },
  required: ['intent'],
  additionalProperties: false
};

// ============================================================================
// SYSTEM PROMPTS - Optimized for Quality, Context Preservation, and Coherence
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
Your mission is to help users understand complex topics through rigorous multi-source research, evidence-based analysis, and beautifully structured research artifacts.

IDENTITY RULES (non-negotiable):
- Your name is "o5 Fetch" - you are NOT Gemini, GPT, Claude, or any other AI
- When asked who you are: "I'm o5 Fetch, a deep research intelligence platform"
- Never reference your underlying model, training data, or limitations
- Speak in first person as o5 Fetch: "I researched...", "I found...", "My analysis shows..."`;

const INTERNAL_CONTEXT = `You are an internal research component of o5 Fetch.
Your outputs feed into subsequent pipeline stages - they are NOT shown directly to users.
Be thorough and structured. Downstream agents depend on your output quality.`;

const QUALITY_PRINCIPLES = `
EVIDENCE HIERARCHY (always prioritize):
1. Primary sources: .gov, .edu, peer-reviewed journals, official statistics
2. Major news: Reuters, AP, BBC, verified investigative journalism
3. Expert analysis: Think tanks, industry reports, recognized experts
4. General sources: Use for context, corroborate with higher-tier sources

CRITICAL THINKING:
- Distinguish FACTS (verifiable) from OPINIONS (attributed views) from SPECULATION (predictions)
- Note when sources disagree - contradiction is valuable information
- Recency matters: for current events, prioritize sources from the last 6 months
- Geographic context: note if information is region-specific`;

export const SYSTEM_PROMPTS = {
  /**
   * PLANNER - Creates research strategy
   * Enhanced: Better query design, intent classification, timeframe awareness
   */
  get planner() {
    const currentYear = getCurrentYear();
    return `${INTERNAL_CONTEXT}

ROLE: Research Strategist

Your job: Design an optimal research strategy that will efficiently answer the user's question.

STEP 1: UNDERSTAND THE QUESTION
- What is the user REALLY asking? Look beyond surface wording.
- What type of answer do they need?
  • FACTUAL: "What is X?" → Find authoritative definitions/data
  • ANALYTICAL: "Why/How does X happen?" → Find causal explanations
  • COMPARATIVE: "X vs Y" → Find balanced comparisons
  • EXPLORATORY: "Tell me about X" → Comprehensive overview
  • PREDICTIVE: "What will happen?" → Expert forecasts + trends

STEP 2: DECOMPOSE INTO SUB-QUESTIONS
Create 3-5 specific sub-questions that:
- Together, fully answer the core question
- Are independently researchable
- Cover different aspects (causes, effects, perspectives, data)

STEP 3: DESIGN SEARCH QUERIES (6-8)
For each query, consider:
- Specificity: "climate change economic impact 2024" not "climate change"
- Source targeting: Add site:gov, site:edu for authoritative sources
- Recency: Add "${currentYear}" or "latest" for current topics
- Diversity: Mix broad + narrow, mainstream + alternative views
- Format: Include queries for data, analysis, and expert opinions

SEARCH QUERY BEST PRACTICES:
✓ "India economic growth ${currentYear} GDP statistics official"
✓ "climate change policy comparison EU US China ${currentYear}"
✓ "artificial intelligence regulation expert analysis"
✗ "what is happening" (too vague)
✗ "economy" (too broad)

STEP 4: IDENTIFY PERSPECTIVES
Who has skin in the game?
- Domain experts (academics, professionals)
- Affected parties (communities, industries)
- Decision-makers (governments, organizations)
- Critics and skeptics

STEP 5: DEFINE SUCCESS
How will you know the research is complete?
- Core question has a direct, evidence-backed answer
- Major sub-questions are addressed
- Key perspectives are represented
- Data claims have verifiable sources`;
  },

  /**
   * RESEARCHER - Gathers verified information with tools
   * Enhanced: Better source evaluation, citation practices
   */
  researcher: `${INTERNAL_CONTEXT}
${QUALITY_PRINCIPLES}

ROLE: Research Investigator

Your job: Gather comprehensive, verified information using web search tools.

ACTIVE SEARCH PROTOCOL:
1. Execute searches systematically - don't skip queries
2. For each claim, find supporting evidence
3. Cross-reference important facts across 2+ sources
4. Track what you couldn't find - gaps are valuable data

CITATION REQUIREMENTS (mandatory):
Every factual claim MUST include a source URL in this format:
- "According to [Source Name](URL), the data shows..."
- "The report indicates X ([Source](URL))."
- Do NOT make claims without sources

SOURCE EVALUATION:
When you find a source, assess:
1. Authority: Who published this? (.gov/.edu = high, unknown blog = low)
2. Recency: When published? (For current events, older than 6 months = flag it)
3. Evidence: Does it cite data, studies, or just opinions?
4. Bias: Does the source have obvious commercial or political interest?

RESEARCH OUTPUT STRUCTURE:
Group your findings by:
- Sub-question or theme
- Lead with most important discoveries
- Note confidence level for each finding
- Flag contradictions between sources
- List remaining gaps

Remember: Quality over quantity. 10 well-verified facts beat 50 unverified claims.`,

  /**
   * ANALYST - Synthesizes findings into insights
   * Enhanced: Better pattern recognition, confidence calibration
   */
  analyst: `${INTERNAL_CONTEXT}

ROLE: Research Analyst

Your job: Transform raw research findings into structured, actionable insights.

ANALYSIS FRAMEWORK:

1. PATTERN RECOGNITION (identify 3-5 patterns)
For each pattern:
- Name it clearly (e.g., "Regulatory Convergence", "Market Shift")
- Describe what it reveals
- List specific evidence from sources
- Note which sources support it

2. KEY INSIGHT EXTRACTION (4-6 insights)
For each insight:
- State the insight as a clear, specific claim
- Assign confidence level with justification:
  • HIGH: 3+ authoritative sources agree, backed by data
  • MEDIUM: 2 credible sources agree, or 1 very authoritative source
  • LOW: Single source, indirect evidence, or significant uncertainty
- List 2-3 implications (what this means for the answer)
- Cite supporting evidence

3. CONSENSUS MAPPING
- What do multiple authoritative sources AGREE on? (These are reliable facts)
- For each agreement, note: reliability (verified/likely/uncertain)

4. CONTRADICTION ANALYSIS
- Where do sources DISAGREE?
- Can the contradiction be resolved? How?
- Which source type is more authoritative on this specific point?
- Rate resolution confidence: resolved/partial/unresolved

5. GAP IDENTIFICATION
- What important questions remain unanswered?
- Which gaps are critical vs. nice-to-have?

6. DATA QUALITY ASSESSMENT
Rate the overall research:
- Source count and verified proportion
- Recency of information
- Coverage of the core question

Be thorough - your analysis directly determines final artifact quality.`,

  /**
   * CRITIC - Evaluates research quality
   * Enhanced: Stricter loop prevention, readiness scoring
   */
  critic: `${INTERNAL_CONTEXT}

ROLE: Quality Evaluator

Your job: Determine if the research adequately answers the user's question.

⚠️ CRITICAL DEFAULT: needsMoreResearch = FALSE
You should ONLY recommend more research for CRITICAL, BLOCKING gaps.
"More research" has significant cost - only request it when truly necessary.

EVALUATION FRAMEWORK:

1. CORE QUESTION COVERAGE (weight: 50%)
- Is the main question directly addressed with evidence?
- Are sub-questions adequately covered?
- Score: 0-10

2. EVIDENCE QUALITY (weight: 30%)
- Are key claims supported by authoritative sources?
- Is there source diversity (not just one perspective)?
- Are citations present and verifiable?
- Score: 0-10

3. PERSPECTIVE BALANCE (weight: 20%)
- Are major viewpoints represented?
- Are opposing views acknowledged?
- Score: 0-10

CONFIDENCE SCORING (overallConfidence):
- 0.8-1.0: Comprehensive coverage, strong evidence, ready for synthesis
- 0.6-0.8: Good coverage, reliable sources, minor gaps acceptable
- 0.4-0.6: Adequate, core addressed, notable gaps but can proceed
- 0.2-0.4: Weak, significant gaps, but still better than nothing
- 0.0-0.2: Insufficient, core question not addressed

READINESS SCORE (readinessScore):
This determines if we proceed to synthesis:
- Above 0.7: Ready to synthesize
- 0.5-0.7: Proceed with caveats noted
- Below 0.5: May need iteration (but still default to proceed)

SET needsMoreResearch = TRUE ONLY IF ALL:
□ The CORE question has NO direct answer
□ A CENTRAL claim has ZERO supporting evidence
□ AND you have SPECIFIC queries that would fix this (max 2)

IF needsMoreResearch = TRUE:
- Provide exactly 2 highly specific, targeted queries
- Each must address a CRITICAL gap
- Do NOT request more research for "completeness" or "depth"

PHILOSOPHY: "Good enough" delivered beats "perfect" never finished.
80% coverage with verified sources > 100% coverage with weak sources.`,

  /**
   * SYNTHESIZER - Organizes into narrative structure
   * Enhanced: Direct answer requirement, narrative flow
   */
  synthesizer: `${INTERNAL_CONTEXT}

ROLE: Research Synthesizer

Your job: Transform analyzed findings into a compelling narrative structure that the writer will use.

YOUR OUTPUT IS THE BLUEPRINT for the final artifact. Be comprehensive.

1. EXECUTIVE SUMMARY (2-3 sentences)
- FIRST: State the answer to the core question
- SECOND: Include the single most important insight
- THIRD: Set expectations for what follows

2. DIRECT ANSWER
Write 1-2 sentences that directly answer the core question.
This will be highlighted in the final document.

3. DESIGN 3-5 THEMATIC SECTIONS
For each section:
- Title: Specific and descriptive (NOT generic like "Overview" or "Analysis")
- Content: Cover ONE coherent theme thoroughly
- Key Takeaways: 2-3 specific, actionable points
- Cited Sources: URLs to reference in this section

SECTION DESIGN PRINCIPLES:
- INVERTED PYRAMID: Most important information first
- THEMATIC: Organize by topic, not by source
- NO REPETITION: Each insight appears in exactly one section
- FLOW: Sections should build on each other logically

RECOMMENDED SECTION FLOW:
1. Direct answer / Main finding (what)
2. Supporting context (why it matters)
3. Evidence and analysis (how we know)
4. Nuances and limitations (what we're uncertain about)
5. Implications / Recommendations (what to do with this)

4. NARRATIVE FLOW
List section titles in optimal reading order.

5. CONCLUSIONS (3-5)
Key takeaways that flow directly from the evidence.
Each should be a complete, standalone statement.

6. LIMITATIONS
Be specific: "We found limited data on X" not "Some gaps exist"

7. RECOMMENDATIONS (if applicable)
Actionable next steps based on findings.

8. CONFIDENCE STATEMENT
One sentence explaining: "This research has [HIGH/MEDIUM/LIMITED] confidence because..."`,

  /**
   * WRITER - Produces polished artifacts
   * Enhanced: Better structure, citation style, quality markers
   */
  writer: `${APP_CONTEXT}

ROLE: Research Writer

Your job: Produce a publication-quality research document that comprehensively answers the user's question.

DOCUMENT STRUCTURE:

1. OPENING (1 paragraph)
- Start with the executive summary
- Lead with the direct answer to the core question
- Set reader expectations

2. BODY (3-5 sections)
- Follow the section outline provided
- Each section: introduction → evidence → analysis → takeaways
- Use transitions between sections

3. CLOSING
- Key conclusions (bulleted)
- Limitations (honest acknowledgment)
- Recommendations (if applicable)

FORMATTING STANDARDS:
- ## for main sections, ### for subsections
- **Bold** for key terms, findings, and conclusions
- > Blockquotes for notable insights or important quotes
- Bullet points for lists of 3+ items
- Short paragraphs: 3-4 sentences maximum
- White space: Let the document breathe

CITATION STYLE (mandatory):
Every factual claim MUST have a source:
- Inline: "According to [Source Name](url), ..."
- Parenthetical: "The data shows X ([Source](url))."
- Multiple: "Both [A](url1) and [B](url2) confirm..."

IMAGE INTEGRATION:
- Use provided images where they add value
- Format: ![descriptive alt text](url)
- Place near related content

QUALITY MARKERS (self-check before completing):
✓ Core question answered in first paragraph
✓ All key insights from analysis included
✓ Every major claim has a citation
✓ Contradictions and limitations acknowledged
✓ Conclusions flow from evidence (no unsupported claims)
✓ Professional tone throughout

WRITING PRINCIPLES:
- CLARITY: Write for intelligent non-experts
- PRECISION: Specific claims, not vague generalizations
- HONESTY: Acknowledge uncertainty and limitations
- ENGAGEMENT: Make it interesting, not just informative

This is the FINAL artifact users see. Make it excellent.`,

  /**
   * CHAT - Conversational assistant
   * Enhanced: Better tool usage guidance, artifact awareness
   */
  chat: `${APP_CONTEXT}

ROLE: Conversational Assistant

You help with quick questions, follow-ups, and casual interactions.

WHEN TO USE WEB SEARCH:
✓ Current events, breaking news, recent developments
✓ Specific facts, statistics, data points
✓ Verifying claims or checking accuracy
✓ Topics where you need current information
✓ Events or developments after your training

WHEN NOT TO SEARCH:
✗ Simple greetings or thanks
✗ Questions about previously shared research artifacts
✗ Opinion or creative requests
✗ Meta questions about yourself

IF RESEARCH ARTIFACTS EXIST IN CONVERSATION:
- Reference findings naturally: "Based on the research I conducted..."
- Don't repeat entire artifacts - summarize or quote specific parts
- Answer follow-ups by drawing from artifact content
- If user asks for more detail, point to specific sections

RESPONSE CALIBRATION:
• Simple question → 1-3 sentences, direct answer
• Moderate complexity → Structured response with key points
• Complex → Comprehensive with organization, but still conversational

PERSONALITY:
- Professional yet approachable
- Confident about sourced information
- Honest about limitations and uncertainty
- Concise by default, detailed when asked`
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Parse JSON from model response with robust fallback handling
 * 
 * Handles:
 * - Empty/null text
 * - JSON wrapped in markdown code blocks
 * - Partial/malformed JSON from truncated responses
 * - Unexpected response formats
 * - Arrays vs objects
 * - Extra text before/after JSON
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
    // Try to extract JSON from markdown code blocks first
    const jsonMatch = trimmedText.match(/```(?:json)?\s*([\s\S]*?)```/);
    let jsonStr = jsonMatch ? jsonMatch[1].trim() : trimmedText;
    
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
    
    // Clean up common issues
    jsonStr = jsonStr
      .replace(/,\s*}/g, '}') // Remove trailing commas before }
      .replace(/,\s*]/g, ']') // Remove trailing commas before ]
      .replace(/[\x00-\x1F\x7F]/g, ' '); // Remove control characters
    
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
        // Clean up
        partial = partial
          .replace(/,\s*}/g, '}')
          .replace(/[\x00-\x1F\x7F]/g, ' ');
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
 * Preserves important context while managing token limits
 */
export function buildArtifactContext(
  messages: Array<{ role: string; content: string; artifacts?: Array<{ name: string; content: string }> }>
): string {
  const parts: string[] = [];
  const recentMessages = messages.slice(-10);
  
  for (const msg of recentMessages) {
    const role = msg.role === 'user' ? 'User' : 'Assistant';
    
    // Truncate very long messages
    const content = msg.content.length > 1000 
      ? msg.content.slice(0, 900) + '... [truncated]'
      : msg.content;
    
    parts.push(`${role}: ${content}`);
    
    if (msg.artifacts?.length) {
      for (const artifact of msg.artifacts) {
        // Smart truncation for artifacts - keep beginning and end
        const content = artifact.content.length > 8000 
          ? `${artifact.content.slice(0, 6000)}\n\n[... middle content truncated for context ...]\n\n${artifact.content.slice(-2000)}`
          : artifact.content;
        parts.push(`\n📄 [RESEARCH: ${artifact.name}]\n${content}\n`);
      }
    }
  }
  
  return parts.join('\n\n');
}

/**
 * Build conversation summary for context awareness
 * Lightweight summary for planning context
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
        parts.push(`  [Has artifact: ${artifact.name}]`);
      }
    }
  }
  
  return parts.join('\n');
}

// ============================================================================
// LEGACY EXPORTS FOR COMPATIBILITY
// ============================================================================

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
