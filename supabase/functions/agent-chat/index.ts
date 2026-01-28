/**
 * Agent Chat Edge Function
 * 
 * Handles conversational chat requests with SSE streaming.
 * Uses Gemini API with grounding, thinking, and model fallback.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, handleCors } from "../_shared/cors.ts";
import { GeminiAgent, PRIMARY_MODEL, FALLBACK_MODEL, type StreamChunk, type GroundingMetadata } from "../_shared/gemini-api.ts";
import { SYSTEM_PROMPTS, INTENT_SCHEMA, parseStructuredResponse } from "../_shared/schemas.ts";

// ============================================================================
// TYPES
// ============================================================================

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  artifacts?: Array<{ name: string; content: string }>;
}

interface ChatRequest {
  messages: ChatMessage[];
  mode?: 'chat' | 'research';
  hasUsedResearch?: boolean;
  files?: Array<{ data: string; mimeType: string }>;
  continuationContext?: string;
}

// ============================================================================
// INTENT CLASSIFICATION
// ============================================================================

const RESEARCH_SIGNALS = [
  /\b(what'?s?\s+(happening|going\s+on|the\s+latest|new|news))\b/i,
  /\b(current|recent|latest|breaking|today'?s?)\s+(news|events?|developments?|situation|status|update)\b/i,
  /\b(research|investigate|analyze|analysis|deep\s+dive|in[\s-]?depth|comprehensive)\b/i,
  /\b(compare|comparison|pros?\s+and\s+cons?|versus|vs\.?|difference\s+between)\b/i,
  /\b(why\s+(is|are|do|does|did|has|have|was|were))/i,
  /\b(how\s+(does|do|did|is|are|can|could|would|should))/i,
  /\b(situation\s+in|crisis|conflict|war|economy|politics|election)\b/i,
  /\b(impact|effects?|consequences|implications|future\s+of)\b/i,
];

const CHAT_SIGNALS = [
  /^(hi|hello|hey|thanks|thank\s+you|ok(ay)?|sure|great|bye|goodbye)\s*[!.,]?\s*$/i,
  /^(hi|hello|hey)\b/i,
  /\b(this|that|the)\s+(research|report|artifact|document|above|findings?|analysis)\b/i,
  /\b(summarize|summary\s+of|explain)\s+(it|this|that|the|above|what\s+you)\b/i,
  /\b(write|code|create|generate|make|build|design)\s+(me\s+)?(a|an|the|some|this)\b/i,
  /\b(who\s+are\s+you|what\s+can\s+you\s+do|help\s+me|how\s+do\s+you\s+work)\b/i,
];

function detectIntent(query: string, hasArtifacts: boolean): 'chat' | 'research' {
  const normalizedQuery = query.trim();
  
  if (normalizedQuery.length < 8) return 'chat';
  
  if (hasArtifacts) {
    for (const pattern of CHAT_SIGNALS) {
      if (pattern.test(query)) return 'chat';
    }
  }
  
  let researchScore = 0;
  let chatScore = 0;
  
  for (const pattern of RESEARCH_SIGNALS) {
    if (pattern.test(query)) researchScore++;
  }
  
  for (const pattern of CHAT_SIGNALS) {
    if (pattern.test(query)) chatScore++;
  }
  
  if (researchScore >= 2 && chatScore === 0) return 'research';
  if (chatScore >= 2 && researchScore === 0) return 'chat';
  
  if (/^(hi|hello|hey|thanks|thank you|ok|okay|sure)\b/i.test(normalizedQuery.toLowerCase())) {
    return 'chat';
  }
  
  if (query.endsWith('?') && normalizedQuery.length > 20 && researchScore > 0) {
    return 'research';
  }
  
  // Default to research for depth
  return 'research';
}

// ============================================================================
// CONTEXT BUILDING
// ============================================================================

function buildArtifactContext(messages: ChatMessage[]): string {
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

// ============================================================================
// SSE STREAMING
// ============================================================================

function createSSEStream(
  agent: GeminiAgent,
  query: string,
  signal: AbortSignal
): ReadableStream {
  return new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      
      const sendEvent = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      
      try {
        for await (const chunk of agent.stream(query, signal)) {
          if (signal.aborted) break;
          
          if (chunk.error) {
            sendEvent('error', { error: chunk.error });
            break;
          }
          
          if (chunk.thought || chunk.thoughtTopic) {
            sendEvent('thinking', { 
              topic: chunk.thoughtTopic || 'Thinking',
              thought: chunk.thought || ''
            });
          }
          
          if (chunk.text) {
            sendEvent('content', { text: chunk.text });
          }
          
          if (chunk.grounding) {
            sendEvent('grounding', chunk.grounding);
          }
          
          if (chunk.finishReason) {
            sendEvent('finish', { reason: chunk.finishReason });
            break;
          }
        }
        
        sendEvent('done', {});
      } catch (e) {
        const errorMsg = e instanceof Error ? e.message : 'Unknown error';
        sendEvent('error', { error: errorMsg });
      } finally {
        controller.close();
      }
    }
  });
}

// ============================================================================
// MAIN HANDLER
// ============================================================================

serve(async (req) => {
  // Handle CORS
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;
  
  try {
    const { messages, mode, hasUsedResearch, files, continuationContext } = await req.json() as ChatRequest;
    
    if (!messages || messages.length === 0) {
      return new Response(JSON.stringify({ error: 'No messages provided' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    // Get last user message
    const lastUser = [...messages].reverse().find(m => m.role === 'user');
    if (!lastUser) {
      return new Response(JSON.stringify({ error: 'No user message found' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    const query = lastUser.content;
    const hasArtifacts = messages.some(m => m.artifacts?.length);
    
    // Detect intent
    let actualMode = mode || 'chat';
    if (mode === 'research' && !continuationContext) {
      const detected = detectIntent(query, hasArtifacts);
      if (detected === 'chat') {
        actualMode = 'chat';
      }
    }
    
    // If research mode detected, return signal to use research endpoint
    if (actualMode === 'research') {
      return new Response(JSON.stringify({ 
        redirect: 'research',
        mode: 'research'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    // Build chat context
    const chatSystemPrompt = SYSTEM_PROMPTS.getChatPrompt(hasUsedResearch || false);
    const context = buildArtifactContext(messages);
    const hasResearch = hasArtifacts;
    
    const continuationSection = continuationContext 
      ? `\n\n${continuationContext}`
      : '';
    
    const conversationContext = `CONVERSATION:
${context}
${hasResearch ? '\nResearch artifacts above are accessible. Reference findings naturally.' : ''}${continuationSection}`;

    // Create agent with full system prompt
    const agent = new GeminiAgent({
      model: PRIMARY_MODEL,
      systemPrompt: `${chatSystemPrompt}\n\n${conversationContext}`,
    });
    
    // Create abort controller for request timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 min timeout
    
    try {
      const stream = createSSEStream(agent, query, controller.signal);
      
      return new Response(stream, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    } finally {
      clearTimeout(timeoutId);
    }
    
  } catch (e) {
    console.error('[agent-chat] Error:', e);
    const errorMsg = e instanceof Error ? e.message : 'Unknown error';
    
    return new Response(JSON.stringify({ error: errorMsg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
