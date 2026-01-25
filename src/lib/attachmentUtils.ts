import type { FileAttachment } from '@/types/conversation';

// ============================================================================
// URL UTILITIES
// ============================================================================

/**
 * Get display URL for an attachment
 * Handles various URL sources: HTTP, blob, File objects
 */
export function getDisplayUrl(attachment: FileAttachment): string | null {
  if (attachment.url?.startsWith('http')) return attachment.url;
  if (attachment.file) {
    if (attachment.url?.startsWith('blob:')) return attachment.url;
    return URL.createObjectURL(attachment.file);
  }
  if (attachment.url?.startsWith('blob:')) return null;
  return null;
}

/**
 * Get optimized URL for Supabase storage images
 * Returns transformed URL with width/quality params
 */
export function getOptimizedImageUrl(
  url: string | null, 
  size: 'thumbnail' | 'preview' | 'full' = 'preview'
): string | null {
  if (!url) return null;
  
  // For Supabase storage URLs, use image transform
  if (url.includes('supabase.co/storage/v1/object')) {
    const transformUrl = url.replace('/storage/v1/object/', '/storage/v1/render/image/');
    
    switch (size) {
      case 'thumbnail':
        return `${transformUrl}?width=120&quality=60`;
      case 'preview':
        return `${transformUrl}?width=480&quality=75`;
      case 'full':
        return url;
    }
  }
  
  // For other URLs, return as-is
  return url;
}

// ============================================================================
// FILE CATEGORIZATION
// ============================================================================

export type FileCategory = 'image' | 'video' | 'audio' | 'document' | 'other';

const DOCUMENT_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'txt', 'md', 'xls', 'xlsx', 
  'ppt', 'pptx', 'csv', 'json', 'xml', 'yaml', 'yml'
]);

/**
 * Categorize file type based on MIME type and extension
 */
export function getFileCategory(type: string, name: string): FileCategory {
  const mimeType = type.toLowerCase();
  
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (
    DOCUMENT_EXTENSIONS.has(ext) || 
    mimeType.includes('document') || 
    mimeType.includes('pdf') || 
    mimeType.includes('text')
  ) {
    return 'document';
  }
  
  return 'other';
}

/**
 * Check if attachment is a media type (image or video)
 */
export function isMediaAttachment(attachment: FileAttachment): boolean {
  const category = getFileCategory(attachment.type, attachment.name);
  return category === 'image' || category === 'video';
}

// ============================================================================
// SIZE FORMATTING
// ============================================================================

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// ============================================================================
// PRELOADING
// ============================================================================

const preloadedUrls = new Set<string>();

/**
 * Preload an image URL for faster subsequent display
 */
export function preloadImage(url: string): Promise<void> {
  if (preloadedUrls.has(url)) return Promise.resolve();
  
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      preloadedUrls.add(url);
      resolve();
    };
    img.onerror = reject;
    img.src = url;
  });
}

/**
 * Preload multiple images in parallel
 */
export function preloadImages(urls: string[]): Promise<void[]> {
  return Promise.all(urls.map(url => preloadImage(url).catch(() => {})));
}

/**
 * Preload full resolution image when hovering/near viewing
 */
export function preloadFullResolution(attachment: FileAttachment): void {
  const category = getFileCategory(attachment.type, attachment.name);
  if (category !== 'image') return;
  
  const url = getDisplayUrl(attachment);
  if (url) {
    preloadImage(url);
  }
}
