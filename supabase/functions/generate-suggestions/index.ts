import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SuggestionRequest {
  type: "home" | "followup";
  context?: string; // Research artifact content for follow-up suggestions
  topic?: string; // Research topic for context
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { type, context, topic } = (await req.json()) as SuggestionRequest;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    let systemPrompt: string;
    let userPrompt: string;

    if (type === "home") {
      systemPrompt = `You are a research assistant that generates compelling research prompts. Generate exactly 6 diverse, thought-provoking research prompts that would interest an intellectually curious user.

Focus on:
- Current global events and geopolitics
- Emerging technologies and their implications
- Economic trends and market dynamics
- Scientific discoveries and breakthroughs
- Social and cultural phenomena
- Environmental and sustainability topics

Each prompt should be:
- Specific enough to generate meaningful research
- Open-ended enough to allow deep exploration
- Written in a natural, conversational tone
- Between 8-20 words

Return ONLY a JSON array of strings, no other text.`;

      userPrompt = `Generate 6 compelling research prompts for today (${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}). Consider recent world events and trending topics.`;
    } else {
      // Follow-up suggestions based on research context
      systemPrompt = `You are a research assistant. Based on the completed research, generate exactly 4 follow-up questions that would naturally extend or deepen the investigation.

Each follow-up should:
- Build logically on the research findings
- Explore a new angle or implication
- Be specific and actionable
- Be between 6-15 words

Return ONLY a JSON array of strings, no other text.`;

      userPrompt = `Research topic: ${topic || "Unknown topic"}

Research summary/excerpt:
${context?.slice(0, 2000) || "No context provided"}

Generate 4 natural follow-up research questions.`;
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.9,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited", suggestions: [] }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required", suggestions: [] }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "AI error", suggestions: [] }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "[]";
    
    // Parse the JSON array from the response
    let suggestions: string[] = [];
    try {
      // Try to extract JSON array from the response
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        suggestions = JSON.parse(jsonMatch[0]);
      }
    } catch (parseError) {
      console.error("Failed to parse suggestions:", parseError);
      suggestions = [];
    }

    return new Response(JSON.stringify({ suggestions }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error generating suggestions:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        suggestions: [] 
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
