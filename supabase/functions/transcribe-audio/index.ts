import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/**
 * Transcribe audio using Lovable AI Gateway with Gemini
 * Accepts audio in base64 format and returns transcribed text
 */
serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY not configured");
      throw new Error("Transcription service not configured");
    }

    const contentType = req.headers.get("content-type") || "";
    
    let audioBase64: string;
    let mimeType = "audio/webm";
    let language = "en";
    
    if (contentType.includes("multipart/form-data")) {
      // Handle FormData upload
      const formData = await req.formData();
      const audioFile = formData.get("audio") as File | null;
      language = (formData.get("language") as string) || "en";
      
      if (!audioFile) {
        throw new Error("No audio file provided");
      }
      
      // Convert File to base64
      const arrayBuffer = await audioFile.arrayBuffer();
      audioBase64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
      mimeType = audioFile.type || "audio/webm";
    } else {
      // Handle JSON with base64 audio
      const body = await req.json();
      audioBase64 = body.audio;
      mimeType = body.mimeType || "audio/webm";
      language = body.language || "en";
      
      if (!audioBase64) {
        throw new Error("No audio data provided");
      }
    }

    console.log(`Transcribing audio: mimeType=${mimeType}, language=${language}, size=${audioBase64.length} chars`);

    // Determine the audio format for Gemini
    // Gemini supports: wav, mp3, aiff, aac, ogg, flac
    // webm needs to be treated as ogg (opus codec)
    let audioFormat = "wav";
    if (mimeType.includes("webm") || mimeType.includes("opus")) {
      audioFormat = "ogg";
    } else if (mimeType.includes("mp3") || mimeType.includes("mpeg")) {
      audioFormat = "mp3";
    } else if (mimeType.includes("mp4") || mimeType.includes("m4a") || mimeType.includes("aac")) {
      audioFormat = "aac";
    } else if (mimeType.includes("ogg")) {
      audioFormat = "ogg";
    } else if (mimeType.includes("flac")) {
      audioFormat = "flac";
    }

    // Use Gemini for transcription via Lovable AI Gateway
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Transcribe this audio recording exactly as spoken. The speaker is using ${language} language. 
Rules:
- Output ONLY the transcribed text, nothing else
- Do not add any prefixes like "The speaker says:" or similar
- Do not add quotation marks around the text
- Preserve natural punctuation
- If there's no clear speech or it's unintelligible, output an empty string
- Do not describe sounds, only transcribe spoken words`
              },
              {
                type: "input_audio",
                input_audio: {
                  data: audioBase64,
                  format: audioFormat
                }
              }
            ]
          }
        ],
        max_tokens: 2000,
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini transcription error:", response.status, errorText);
      
      // Check for rate limit or payment errors
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Service busy, please try again in a moment", code: "RATE_LIMITED" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Service temporarily unavailable", code: "QUOTA_EXCEEDED" }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`Transcription failed: ${response.status}`);
    }

    const result = await response.json();
    const transcribedText = result.choices?.[0]?.message?.content?.trim() || "";
    
    // Clean up any unwanted prefixes the model might add
    let cleanText = transcribedText
      .replace(/^["']|["']$/g, '') // Remove quotes
      .replace(/^(The speaker says?:?|Audio:?|Transcription:?)\s*/i, '') // Remove common prefixes
      .trim();
    
    console.log(`Transcription complete: "${cleanText.substring(0, 50)}..."`);
    
    return new Response(
      JSON.stringify({ text: cleanText }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Transcription error:", error);
    const message = error instanceof Error ? error.message : "Transcription failed";
    return new Response(
      JSON.stringify({ error: message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
