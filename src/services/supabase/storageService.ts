import { supabase } from '@/integrations/supabase/client';
import { generateVideoPosterFromFile } from '@/lib/imageOptimization';

const BUCKET_NAME = 'attachments';
const THUMBNAILS_BUCKET = 'thumbnails';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export interface UploadResult {
  url: string;
  path: string;
  thumbnailUrl?: string;
  thumbnailPath?: string;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percent: number;
}

/**
 * Get the public URL for a file in storage
 */
function getPublicUrl(bucket: string, path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

/**
 * Check if file type is an image that can be processed for thumbnails
 */
function isProcessableImage(type: string): boolean {
  const processableTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/bmp'];
  return processableTypes.includes(type.toLowerCase());
}

/**
 * Check if file type is a video
 */
function isVideo(type: string): boolean {
  return type.toLowerCase().startsWith('video/');
}

/**
 * Upload a video poster to the thumbnails bucket
 */
async function uploadVideoPoster(
  userId: string,
  posterBlob: Blob,
  originalFileName: string,
  timestamp: number
): Promise<{ url: string; path: string } | null> {
  try {
    const sanitizedName = originalFileName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.[^.]+$/, '.jpg');
    const posterPath = `${userId}/${timestamp}_poster_${sanitizedName}`;

    const { data, error } = await supabase.storage
      .from(THUMBNAILS_BUCKET)
      .upload(posterPath, posterBlob, {
        contentType: 'image/jpeg',
        cacheControl: '31536000', // Cache for 1 year
        upsert: false,
      });

    if (error) {
      console.warn('Video poster upload error:', error);
      return null;
    }

    return {
      url: getPublicUrl(THUMBNAILS_BUCKET, data.path),
      path: data.path,
    };
  } catch (err) {
    console.warn('Failed to upload video poster:', err);
    return null;
  }
}

/**
 * Generate thumbnail asynchronously via edge function (fire-and-forget for faster UX)
 * This is called AFTER the main file is uploaded, so it doesn't block the user.
 */
async function generateThumbnailAsync(
  storagePath: string,
  userId: string
): Promise<{ thumbnailUrl: string; thumbnailPath: string } | null> {
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/process-media`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({
        storagePath,
        userId,
      }),
    });

    if (!response.ok) {
      console.warn('Thumbnail generation failed:', await response.text());
      return null;
    }

    const result = await response.json();
    return {
      thumbnailUrl: result.thumbnailUrl,
      thumbnailPath: result.thumbnailPath,
    };
  } catch (err) {
    console.warn('Thumbnail generation error:', err);
    return null;
  }
}

/**
 * Upload with progress tracking using XMLHttpRequest
 */
async function uploadWithProgress(
  filePath: string,
  file: File,
  onProgress: (progress: UploadProgress) => void
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = `${SUPABASE_URL}/storage/v1/object/${BUCKET_NAME}/${filePath}`;
    
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        onProgress({
          loaded: event.loaded,
          total: event.total,
          percent: Math.round((event.loaded / event.total) * 100),
        });
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          url: getPublicUrl(BUCKET_NAME, filePath),
          path: filePath,
        });
      } else {
        let errorMessage = 'Upload failed';
        try {
          const response = JSON.parse(xhr.responseText);
          errorMessage = response.message || response.error || errorMessage;
        } catch {
          // Use default message
        }
        reject(new Error(errorMessage));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Network error during upload'));
    });

    xhr.addEventListener('abort', () => {
      reject(new Error('Upload was cancelled'));
    });

    xhr.open('POST', url);
    xhr.setRequestHeader('Authorization', `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.send(file);
  });
}

/**
 * Upload a file to Supabase Storage with optimized flow:
 * 1. Upload file directly to storage (fast, with real progress)
 * 2. Generate thumbnail in background (non-blocking for images)
 * 3. Generate poster for videos client-side before upload
 */
export async function uploadFileToSupabase(
  userId: string,
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  const timestamp = Date.now();
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${userId}/${timestamp}_${sanitizedName}`;

  let thumbnailUrl: string | undefined;
  let thumbnailPath: string | undefined;

  // For videos: generate poster client-side first (takes ~100ms)
  if (isVideo(file.type)) {
    onProgress?.({ loaded: 0, total: file.size, percent: 0 });
    
    const posterBlob = await generateVideoPosterFromFile(file);
    if (posterBlob) {
      const posterResult = await uploadVideoPoster(userId, posterBlob, file.name, timestamp);
      if (posterResult) {
        thumbnailUrl = posterResult.url;
        thumbnailPath = posterResult.path;
      }
    }
    
    // Video poster upload takes about 5% of perceived progress
    onProgress?.({ loaded: file.size * 0.05, total: file.size, percent: 5 });
  }

  // Upload main file with real progress
  const uploadResult = await uploadWithProgress(filePath, file, (p) => {
    // For videos, offset by 5% (poster already done)
    const adjustedPercent = isVideo(file.type)
      ? 5 + Math.round(p.percent * 0.95)
      : p.percent;
    onProgress?.({ ...p, percent: adjustedPercent });
  });

  // For images: generate thumbnail in background (don't block)
  if (isProcessableImage(file.type)) {
    // Fire-and-forget: Generate thumbnail asynchronously
    // The result will update the attachment when ready
    generateThumbnailAsync(uploadResult.path, userId).then((thumbResult) => {
      if (thumbResult) {
        // Dispatch a custom event that the UI can listen to for thumbnail updates
        window.dispatchEvent(new CustomEvent('thumbnail-ready', {
          detail: {
            storagePath: uploadResult.path,
            thumbnailUrl: thumbResult.thumbnailUrl,
            thumbnailPath: thumbResult.thumbnailPath,
          }
        }));
      }
    });
  }

  return {
    url: uploadResult.url,
    path: uploadResult.path,
    thumbnailUrl,
    thumbnailPath,
  };
}

/**
 * Delete a file from Supabase Storage
 */
export async function deleteFileFromSupabase(path: string): Promise<void> {
  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .remove([path]);

  if (error) {
    console.error('Error deleting file:', error);
    throw new Error(error.message);
  }
}

/**
 * List files for a user
 */
export async function listUserFiles(userId: string): Promise<{ name: string; path: string; url: string }[]> {
  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .list(userId);

  if (error) {
    console.error('Error listing files:', error);
    return [];
  }

  return data.map((file) => ({
    name: file.name,
    path: `${userId}/${file.name}`,
    url: getPublicUrl(BUCKET_NAME, `${userId}/${file.name}`),
  }));
}
