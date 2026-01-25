import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/**
 * Transcribe audio using OpenAI Whisper API (compatible with Lovable AI gateway)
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
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const contentType = req.headers.get("content-type") || "";
    
    let audioBlob: Blob;
    let language = "en";
    
    if (contentType.includes("multipart/form-data")) {
      // Handle FormData upload
      const formData = await req.formData();
      const audioFile = formData.get("audio") as File | null;
      language = (formData.get("language") as string) || "en";
      
      if (!audioFile) {
        throw new Error("No audio file provided");
      }
      audioBlob = audioFile;
    } else {
      // Handle JSON with base64 audio
      const { audio, mimeType = "audio/webm", language: lang = "en" } = await req.json();
      language = lang;
      
      if (!audio) {
        throw new Error("No audio data provided");
      }
      
      // Convert base64 to Blob
      const binaryString = atob(audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      audioBlob = new Blob([bytes], { type: mimeType });
    }

    // Create form data for OpenAI Whisper API
    const formData = new FormData();
    formData.append("file", audioBlob, "audio.webm");
    formData.append("model", "whisper-1");
    formData.append("language", language);
    formData.append("response_format", "json");

    // Call OpenAI Whisper API
    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Whisper API error:", response.status, errorText);
      
      // Fallback: Use Gemini for audio transcription if Whisper fails
      // Convert audio to base64 for Gemini multimodal
      const arrayBuffer = await audioBlob.arrayBuffer();
      const base64Audio = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
      
      const geminiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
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
                  text: "Transcribe this audio exactly as spoken. Output ONLY the transcribed text, nothing else. If there's no speech or you can't understand it, output an empty string."
                },
                {
                  type: "input_audio",
                  input_audio: {
                    data: base64Audio,
                    format: "webm"
                  }
                }
              ]
            }
          ],
          max_tokens: 1000,
        }),
      });

      if (!geminiResponse.ok) {
        const geminiError = await geminiResponse.text();
        console.error("Gemini fallback error:", geminiError);
        throw new Error("Transcription failed");
      }

      const geminiResult = await geminiResponse.json();
      const transcribedText = geminiResult.choices?.[0]?.message?.content?.trim() || "";
      
      return new Response(
        JSON.stringify({ text: transcribedText, source: "gemini" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await response.json();
    
    return new Response(
      JSON.stringify({ text: result.text || "", source: "whisper" }),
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
