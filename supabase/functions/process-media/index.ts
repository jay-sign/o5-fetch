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
  fileBase64: string;
  fileName: string;
  fileType: string;
  userId: string;
}

interface ProcessResponse {
  originalUrl: string;
  originalPath: string;
  thumbnailUrl?: string;
  thumbnailPath?: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { fileBase64, fileName, fileType, userId }: ProcessRequest = await req.json();

    if (!fileBase64 || !fileName || !fileType || !userId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client with service role for storage operations
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Decode base64 to Uint8Array
    const binaryString = atob(fileBase64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const timestamp = Date.now();
    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const originalPath = `${userId}/${timestamp}_${sanitizedName}`;

    // Upload original file to attachments bucket
    const { data: originalData, error: originalError } = await supabase.storage
      .from('attachments')
      .upload(originalPath, bytes, {
        contentType: fileType,
        cacheControl: '3600',
        upsert: false,
      });

    if (originalError) {
      console.error('Original upload error:', originalError);
      return new Response(
        JSON.stringify({ error: originalError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const originalUrl = `${SUPABASE_URL}/storage/v1/object/public/attachments/${originalPath}`;

    const response: ProcessResponse = {
      originalUrl,
      originalPath,
    };

    // Generate thumbnail for images only
    const isImage = fileType.startsWith('image/') && 
      !fileType.includes('svg') && 
      !fileType.includes('gif');

    if (isImage) {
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

        // Upload thumbnail
        const thumbnailPath = `${userId}/${timestamp}_thumb_${sanitizedName.replace(/\.[^.]+$/, '.jpg')}`;
        
        const { error: thumbError } = await supabase.storage
          .from('thumbnails')
          .upload(thumbnailPath, thumbnailBytes, {
            contentType: 'image/jpeg',
            cacheControl: '31536000', // Cache for 1 year
            upsert: false,
          });

        if (!thumbError) {
          response.thumbnailUrl = `${SUPABASE_URL}/storage/v1/object/public/thumbnails/${thumbnailPath}`;
          response.thumbnailPath = thumbnailPath;
        } else {
          console.error('Thumbnail upload error:', thumbError);
        }
      } catch (thumbGenError) {
        // Log but don't fail - original upload succeeded
        console.error('Thumbnail generation error:', thumbGenError);
      }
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
