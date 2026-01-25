/**
 * Image optimization utilities
 * 
 * Server-side thumbnails are generated at upload time via the process-media edge function.
 * This file contains:
 * - Type checking utilities for media files
 * - Video poster generation (videos can't be processed server-side easily)
 * - Placeholder generation as fallback for images without server thumbnails
 */

// ============================================================================
// TYPE CHECKING UTILITIES
// ============================================================================

/**
 * Check if a MIME type is an image
 */
export function isImageType(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith('image/');
}

/**
 * Check if a MIME type is a video
 */
export function isVideoType(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith('video/');
}

/**
 * Check if a MIME type is audio
 */
export function isAudioType(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith('audio/');
}

// ============================================================================
// VIDEO POSTER GENERATION (Client-side - videos can't be processed server-side)
// ============================================================================

interface CachedPoster {
  dataUrl: string;
  timestamp: number;
}

// In-memory cache for generated video posters
const posterCache = new Map<string, CachedPoster>();
const CACHE_DURATION = 1000 * 60 * 30; // 30 minutes

/**
 * Generate a poster image from a video File object (for pre-upload)
 * This is faster than URL-based generation as the file is already local
 */
export function generateVideoPosterFromFile(file: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    const objectUrl = URL.createObjectURL(file);

    const timeout = setTimeout(() => {
      cleanup();
      resolve(null);
    }, 8000);

    const cleanup = () => {
      clearTimeout(timeout);
      video.removeEventListener('loadeddata', handleLoaded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('seeked', handleSeeked);
      URL.revokeObjectURL(objectUrl);
      video.src = '';
    };

    const handleSeeked = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSize = 400;
        const ratio = Math.min(
          maxSize / (video.videoWidth || 320),
          maxSize / (video.videoHeight || 180),
          1
        );
        canvas.width = Math.round((video.videoWidth || 320) * ratio);
        canvas.height = Math.round((video.videoHeight || 180) * ratio);

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              cleanup();
              resolve(blob);
            },
            'image/jpeg',
            0.75
          );
        } else {
          cleanup();
          resolve(null);
        }
      } catch (e) {
        console.warn('Failed to generate video poster from file:', e);
        cleanup();
        resolve(null);
      }
    };

    const handleLoaded = () => {
      // Seek to 0.5 seconds or 10% into video
      video.currentTime = Math.min(0.5, (video.duration || 1) * 0.1);
    };

    const handleError = () => {
      cleanup();
      resolve(null);
    };

    video.addEventListener('loadeddata', handleLoaded);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('error', handleError);

    video.src = objectUrl;
  });
}

/**
 * Generate a poster image from a video URL
 * Captures a frame at 0.5 seconds into the video
 */
export function generateVideoPoster(
  videoUrl: string,
  captureTime: number = 0.5
): Promise<string | null> {
  const cacheKey = `vid:${captureTime}:${videoUrl}`;
  const cached = posterCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return Promise.resolve(cached.dataUrl);
  }

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    const timeout = setTimeout(() => {
      cleanup();
      resolve(null);
    }, 10000);

    const cleanup = () => {
      clearTimeout(timeout);
      video.removeEventListener('loadeddata', handleLoaded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('seeked', handleSeeked);
      video.src = '';
    };

    const handleSeeked = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSize = 400;
        const ratio = Math.min(
          maxSize / (video.videoWidth || 320),
          maxSize / (video.videoHeight || 180),
          1
        );
        canvas.width = Math.round((video.videoWidth || 320) * ratio);
        canvas.height = Math.round((video.videoHeight || 180) * ratio);

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          
          // Cache the result
          if (posterCache.size > 50) {
            const oldestKey = posterCache.keys().next().value;
            if (oldestKey) posterCache.delete(oldestKey);
          }
          posterCache.set(cacheKey, { dataUrl, timestamp: Date.now() });
          
          cleanup();
          resolve(dataUrl);
        } else {
          cleanup();
          resolve(null);
        }
      } catch (e) {
        console.warn('Failed to generate video poster:', e);
        cleanup();
        resolve(null);
      }
    };

    const handleLoaded = () => {
      video.currentTime = Math.min(captureTime, video.duration || captureTime);
    };

    const handleError = () => {
      cleanup();
      resolve(null);
    };

    video.addEventListener('loadeddata', handleLoaded);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('error', handleError);

    video.src = videoUrl;
  });
}

// ============================================================================
// PLACEHOLDER GENERATION (Fallback for images without server thumbnails)
// ============================================================================

/**
 * Generate a tiny placeholder from an image for blur-up effect
 * Only used as fallback when server-side thumbnailUrl isn't available
 */
export function generatePlaceholder(
  imageUrl: string,
  size: number = 20
): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const timeout = setTimeout(() => resolve(null), 5000);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
          resolve(null);
          return;
        }

        const aspectRatio = img.width / img.height;
        let width: number;
        let height: number;

        if (aspectRatio > 1) {
          width = size;
          height = Math.round(size / aspectRatio);
        } else {
          height = size;
          width = Math.round(size * aspectRatio);
        }

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.3);
        resolve(dataUrl);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      clearTimeout(timeout);
      resolve(null);
    };
    
    img.src = imageUrl;
  });
}

/**
 * Preload an image URL
 */
export function preloadImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });
}

/**
 * Clear the poster cache
 */
export function clearPosterCache(): void {
  posterCache.clear();
}
