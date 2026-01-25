import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { Image } from "https://deno.land/x/imagescript@1.3.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const THUMBNAIL_SIZE = 200;
const THUMBNAIL_QUALITY = 60;

interface ProcessRequest {
  storagePath: string;
  userId: string;
}

interface ProcessResponse {
  thumbnailUrl?: string;
  thumbnailPath?: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { storagePath, userId }: ProcessRequest = await req.json();

    if (!storagePath || !userId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: storagePath and userId' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client with service role for storage operations
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Download the original file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from('attachments')
      .download(storagePath);

    if (downloadError || !fileData) {
      console.error('Download error:', downloadError);
      return new Response(
        JSON.stringify({ error: downloadError?.message || 'Failed to download file' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Convert blob to Uint8Array
    const bytes = new Uint8Array(await fileData.arrayBuffer());
    
    const response: ProcessResponse = {};

    try {
      // Decode image using imagescript
      const image = await Image.decode(bytes);
      
      // Calculate new dimensions maintaining aspect ratio
      const aspectRatio = image.width / image.height;
      let newWidth: number;
      let newHeight: number;
      
      if (aspectRatio > 1) {
        newWidth = Math.min(THUMBNAIL_SIZE, image.width);
        newHeight = Math.round(newWidth / aspectRatio);
      } else {
        newHeight = Math.min(THUMBNAIL_SIZE, image.height);
        newWidth = Math.round(newHeight * aspectRatio);
      }

      // Resize image
      image.resize(newWidth, newHeight);

      // Encode to JPEG with quality
      const thumbnailBytes = await image.encodeJPEG(THUMBNAIL_QUALITY);

      // Generate thumbnail path from original path
      const pathParts = storagePath.split('/');
      const fileName = pathParts.pop() || 'image';
      const sanitizedThumbName = fileName.replace(/\.[^.]+$/, '.jpg');
      const thumbnailPath = `${pathParts.join('/')}/thumb_${sanitizedThumbName}`;
      
      const { error: thumbError } = await supabase.storage
        .from('thumbnails')
        .upload(thumbnailPath, thumbnailBytes, {
          contentType: 'image/jpeg',
          cacheControl: '31536000', // Cache for 1 year
          upsert: true,
        });

      if (!thumbError) {
        response.thumbnailUrl = `${SUPABASE_URL}/storage/v1/object/public/thumbnails/${thumbnailPath}`;
        response.thumbnailPath = thumbnailPath;
      } else {
        console.error('Thumbnail upload error:', thumbError);
      }
    } catch (thumbGenError) {
      console.error('Thumbnail generation error:', thumbGenError);
      return new Response(
        JSON.stringify({ error: 'Failed to generate thumbnail' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify(response),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Process media error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
