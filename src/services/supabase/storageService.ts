import { supabase } from '@/integrations/supabase/client';
import { getThumbnailUrl, supportsTransformation } from '@/lib/imageOptimization';

const BUCKET_NAME = 'attachments';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export interface UploadResult {
  url: string;
  path: string;
  thumbnailUrl?: string; // Low-res thumbnail URL for progressive loading
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percent: number;
}

/**
 * Get the public URL for a file in storage
 */
function getPublicUrl(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${path}`;
}

/**
 * Generate thumbnail URL if the file type supports transformations
 */
function generateThumbnailUrl(url: string, mimeType: string): string | undefined {
  if (supportsTransformation(mimeType)) {
    return getThumbnailUrl(url, mimeType);
  }
  return undefined;
}

/**
 * Upload a file to Supabase Storage with progress tracking
 * Files are organized by user ID: {userId}/{timestamp}_{filename}
 */
export async function uploadFileToSupabase(
  userId: string,
  file: File,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadResult> {
  const timestamp = Date.now();
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${userId}/${timestamp}_${sanitizedName}`;

  // Use XMLHttpRequest for progress tracking
  if (onProgress) {
    return uploadWithProgress(filePath, file, file.type, onProgress);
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

  const url = getPublicUrl(data.path);
  return {
    url,
    path: data.path,
    thumbnailUrl: generateThumbnailUrl(url, file.type),
  };
}

/**
 * Upload with progress tracking using XMLHttpRequest
 */
async function uploadWithProgress(
  filePath: string,
  file: File,
  mimeType: string,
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
        const publicUrl = getPublicUrl(filePath);
        resolve({
          url: publicUrl,
          path: filePath,
          thumbnailUrl: generateThumbnailUrl(publicUrl, mimeType),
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
    url: getPublicUrl(`${userId}/${file.name}`),
  }));
}
