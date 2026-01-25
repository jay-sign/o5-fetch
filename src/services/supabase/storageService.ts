import { supabase } from '@/integrations/supabase/client';
import { generateVideoPosterFromFile } from '@/lib/imageOptimization';

const BUCKET_NAME = 'attachments';
const THUMBNAILS_BUCKET = 'thumbnails';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Max file size for edge function processing (10MB - base64 increases size)
const MAX_EDGE_FUNCTION_SIZE = 10 * 1024 * 1024;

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
 * Convert File to base64 string
 */
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Upload a file via the process-media edge function
 * This generates thumbnails for images server-side
 */
async function uploadViaEdgeFunction(
  userId: string,
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  // Show initial progress
  onProgress?.({ loaded: 0, total: file.size, percent: 0 });

  // Convert file to base64
  const fileBase64 = await fileToBase64(file);
  
  onProgress?.({ loaded: file.size * 0.3, total: file.size, percent: 30 });

  // Call edge function
  const response = await fetch(`${SUPABASE_URL}/functions/v1/process-media`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({
      fileBase64,
      fileName: file.name,
      fileType: file.type,
      userId,
    }),
  });

  onProgress?.({ loaded: file.size * 0.9, total: file.size, percent: 90 });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(error.error || 'Upload failed');
  }

  const result = await response.json();
  
  onProgress?.({ loaded: file.size, total: file.size, percent: 100 });

  return {
    url: result.originalUrl,
    path: result.originalPath,
    thumbnailUrl: result.thumbnailUrl,
    thumbnailPath: result.thumbnailPath,
  };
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
 * Upload a file directly to Supabase Storage
 * For videos: generates and uploads a poster frame first
 */
async function uploadDirect(
  userId: string,
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  const timestamp = Date.now();
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${userId}/${timestamp}_${sanitizedName}`;

  let thumbnailUrl: string | undefined;
  let thumbnailPath: string | undefined;

  // For videos: generate and upload poster before main upload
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
    
    onProgress?.({ loaded: file.size * 0.1, total: file.size, percent: 10 });
  }

  // Use XMLHttpRequest for progress tracking on main file
  if (onProgress) {
    const baseResult = await uploadWithProgress(filePath, file, (p) => {
      // Offset progress for videos (poster already took 10%)
      const adjustedPercent = isVideo(file.type) 
        ? 10 + Math.round(p.percent * 0.9)
        : p.percent;
      onProgress({ ...p, percent: adjustedPercent });
    });
    return { ...baseResult, thumbnailUrl, thumbnailPath };
  }

  // Standard upload without progress
  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    console.error('Supabase upload error:', error);
    throw new Error(error.message);
  }

  return {
    url: getPublicUrl(BUCKET_NAME, data.path),
    path: data.path,
    thumbnailUrl,
    thumbnailPath,
  };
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
 * Upload a file to Supabase Storage with optional thumbnail generation
 * - Images under 10MB: Processed via edge function for server-side thumbnails
 * - Large files or non-images: Direct upload to storage
 */
export async function uploadFileToSupabase(
  userId: string,
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  // Use edge function for processable images under size limit
  const shouldUseEdgeFunction = 
    isProcessableImage(file.type) && 
    file.size <= MAX_EDGE_FUNCTION_SIZE;

  if (shouldUseEdgeFunction) {
    try {
      return await uploadViaEdgeFunction(userId, file, onProgress);
    } catch (error) {
      console.warn('Edge function upload failed, falling back to direct upload:', error);
      // Fall back to direct upload if edge function fails
      return await uploadDirect(userId, file, onProgress);
    }
  }

  // Direct upload for large files or non-images
  return await uploadDirect(userId, file, onProgress);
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
