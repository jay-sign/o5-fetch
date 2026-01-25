/**
 * Image optimization utilities for progressive loading
 * Uses Supabase Storage image transformations for thumbnails
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface ImageSize {
  width: number;
  height: number;
  quality?: number;
}

// Predefined sizes for different use cases
export const IMAGE_SIZES = {
  thumbnail: { width: 100, height: 100, quality: 60 },
  preview: { width: 400, height: 400, quality: 75 },
  medium: { width: 800, height: 800, quality: 80 },
  full: { width: 1920, height: 1920, quality: 90 },
} as const;

/**
 * Check if a URL is a Supabase Storage URL that supports transformations
 */
export function isSupabaseStorageUrl(url: string): boolean {
  if (!url || !SUPABASE_URL) return false;
  return url.startsWith(SUPABASE_URL) && url.includes('/storage/v1/object/');
}

/**
 * Check if a file type supports image transformations
 */
export function supportsTransformation(mimeType: string): boolean {
  const supported = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  return supported.includes(mimeType.toLowerCase());
}

/**
 * Generate an optimized image URL using Supabase transformations
 * Falls back to original URL if transformations aren't supported
 */
export function getOptimizedImageUrl(
  originalUrl: string,
  size: keyof typeof IMAGE_SIZES | ImageSize,
  mimeType?: string
): string {
  // Return original if not a Supabase URL or transformations not supported
  if (!isSupabaseStorageUrl(originalUrl)) {
    return originalUrl;
  }

  // Check if mime type supports transformation
  if (mimeType && !supportsTransformation(mimeType)) {
    return originalUrl;
  }

  const sizeConfig = typeof size === 'string' ? IMAGE_SIZES[size] : size;
  
  try {
    const url = new URL(originalUrl);
    
    // Convert /object/ to /render/image/ for transformations
    // From: /storage/v1/object/public/bucket/path
    // To:   /storage/v1/render/image/public/bucket/path?width=X&height=Y
    const newPath = url.pathname.replace('/storage/v1/object/', '/storage/v1/render/image/');
    
    const transformUrl = new URL(url.origin + newPath);
    transformUrl.searchParams.set('width', String(sizeConfig.width));
    transformUrl.searchParams.set('height', String(sizeConfig.height));
    if (sizeConfig.quality) {
      transformUrl.searchParams.set('quality', String(sizeConfig.quality));
    }
    transformUrl.searchParams.set('resize', 'contain');
    
    return transformUrl.toString();
  } catch (e) {
    console.warn('Failed to generate optimized URL:', e);
    return originalUrl;
  }
}

/**
 * Get thumbnail URL for an attachment
 */
export function getThumbnailUrl(url: string, mimeType?: string): string {
  return getOptimizedImageUrl(url, 'thumbnail', mimeType);
}

/**
 * Get preview URL for an attachment (medium quality for grids)
 */
export function getPreviewUrl(url: string, mimeType?: string): string {
  return getOptimizedImageUrl(url, 'preview', mimeType);
}

/**
 * Get full quality URL (original or high-quality transform)
 */
export function getFullUrl(url: string): string {
  // For full quality, return original URL
  return url;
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
 * Generate a tiny placeholder (blur hash style) using canvas
 * Returns a data URL for immediate display
 */
export async function generateBlurPlaceholder(
  originalUrl: string,
  size: number = 20
): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    return new Promise((resolve) => {
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(size / img.width, size / img.height, 1);
        canvas.width = Math.max(1, img.width * ratio);
        canvas.height = Math.max(1, img.height * ratio);
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.3));
        } else {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = originalUrl;
    });
  } catch {
    return null;
  }
}
