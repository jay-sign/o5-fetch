/**
 * Image & Video optimization utilities for progressive loading
 * Uses client-side canvas-based thumbnail generation
 */

interface CachedThumbnail {
  dataUrl: string;
  timestamp: number;
}

// In-memory cache for generated thumbnails
const thumbnailCache = new Map<string, CachedThumbnail>();
const CACHE_DURATION = 1000 * 60 * 30; // 30 minutes

// Predefined sizes for different use cases
export const IMAGE_SIZES = {
  thumbnail: { width: 100, height: 100, quality: 0.5 },
  preview: { width: 300, height: 300, quality: 0.7 },
  medium: { width: 600, height: 600, quality: 0.8 },
} as const;

/**
 * Check if a file type is an image that can be thumbnailed
 */
export function isImageType(mimeType: string): boolean {
  const supported = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/bmp'];
  return supported.includes(mimeType.toLowerCase());
}

/**
 * Check if a file type is a video
 */
export function isVideoType(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith('video/');
}

/**
 * Get cached thumbnail if available and not expired
 */
function getCachedThumbnail(key: string): string | null {
  const cached = thumbnailCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.dataUrl;
  }
  if (cached) {
    thumbnailCache.delete(key);
  }
  return null;
}

/**
 * Cache a generated thumbnail
 */
function cacheThumbnail(key: string, dataUrl: string): void {
  // Limit cache size
  if (thumbnailCache.size > 100) {
    const oldestKey = thumbnailCache.keys().next().value;
    if (oldestKey) thumbnailCache.delete(oldestKey);
  }
  thumbnailCache.set(key, { dataUrl, timestamp: Date.now() });
}

/**
 * Generate a low-res thumbnail from an image URL using canvas
 * Returns a data URL for immediate display
 */
export function generateImageThumbnail(
  imageUrl: string,
  size: keyof typeof IMAGE_SIZES = 'thumbnail'
): Promise<string | null> {
  const cacheKey = `img:${size}:${imageUrl}`;
  const cached = getCachedThumbnail(cacheKey);
  if (cached) return Promise.resolve(cached);

  const config = IMAGE_SIZES[size];

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const timeout = setTimeout(() => {
      resolve(null);
    }, 5000);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(config.width / img.width, config.height / img.height, 1);
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', config.quality);
          cacheThumbnail(cacheKey, dataUrl);
          resolve(dataUrl);
        } else {
          resolve(null);
        }
      } catch (e) {
        console.warn('Failed to generate image thumbnail:', e);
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
 * Generate a poster frame from a video URL using canvas
 * Captures a frame at the specified time (default: 0.5s)
 */
export function generateVideoPoster(
  videoUrl: string,
  captureTime: number = 0.5
): Promise<string | null> {
  const cacheKey = `vid:${captureTime}:${videoUrl}`;
  const cached = getCachedThumbnail(cacheKey);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    const timeout = setTimeout(() => {
      video.src = '';
      resolve(null);
    }, 8000);

    const cleanup = () => {
      clearTimeout(timeout);
      video.removeEventListener('loadeddata', handleLoaded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('seeked', handleSeeked);
    };

    const handleSeeked = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSize = 300;
        const ratio = Math.min(maxSize / (video.videoWidth || 320), maxSize / (video.videoHeight || 180), 1);
        canvas.width = Math.round((video.videoWidth || 320) * ratio);
        canvas.height = Math.round((video.videoHeight || 180) * ratio);

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          cacheThumbnail(cacheKey, dataUrl);
          cleanup();
          video.src = '';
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
 * Clear the thumbnail cache
 */
export function clearThumbnailCache(): void {
  thumbnailCache.clear();
}

// Legacy exports for compatibility
export const supportsTransformation = isImageType;
export const isSupabaseStorageUrl = () => false; // Disable server transforms
export const getThumbnailUrl = (url: string) => url;
export const getPreviewUrl = (url: string) => url;
export const getFullUrl = (url: string) => url;
