import { useState, useEffect, useRef, useCallback } from 'react';
import type { FileAttachment } from '@/types/conversation';

// Thumbnail cache to avoid regenerating
const thumbnailCache = new Map<string, string>();
const fullUrlCache = new Map<string, string>();

// Quality levels for progressive loading
export type ImageQuality = 'thumbnail' | 'preview' | 'full';

interface ThumbnailOptions {
  maxSize?: number;
  quality?: number;
}

// Generate a cache key for an attachment
function getCacheKey(attachment: FileAttachment, quality: ImageQuality): string {
  const baseKey = attachment.url || attachment.id;
  return `${baseKey}_${quality}`;
}

// Generate low-res thumbnail from image URL or blob
async function generateImageThumbnail(
  src: string,
  options: ThumbnailOptions = {}
): Promise<string | null> {
  const { maxSize = 150, quality = 0.6 } = options;
  
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = Math.max(1, Math.floor(img.width * ratio));
        canvas.height = Math.max(1, Math.floor(img.height * ratio));
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Use faster image smoothing for thumbnails
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'low';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } else {
          resolve(null);
        }
      } catch (e) {
        console.warn('Failed to generate thumbnail:', e);
        resolve(null);
      }
    };
    
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Generate video thumbnail from first frame
async function generateVideoThumbnail(
  src: string,
  options: ThumbnailOptions = {}
): Promise<string | null> {
  const { maxSize = 150, quality = 0.5 } = options;
  
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    
    // Try with crossOrigin first for same-origin/CORS-enabled sources
    // Fall back without it for blob URLs and local files
    const isBlobOrLocal = src.startsWith('blob:') || src.startsWith('data:');
    if (!isBlobOrLocal) {
      video.crossOrigin = 'anonymous';
    }
    
    let resolved = false;
    const cleanup = () => {
      if (!resolved) {
        resolved = true;
        video.pause();
        video.src = '';
        video.load();
      }
    };
    
    const captureFrame = () => {
      if (resolved) return;
      try {
        const canvas = document.createElement('canvas');
        const vw = video.videoWidth || 320;
        const vh = video.videoHeight || 180;
        const ratio = Math.min(maxSize / vw, maxSize / vh, 1);
        canvas.width = Math.max(1, Math.floor(vw * ratio));
        canvas.height = Math.max(1, Math.floor(vh * ratio));
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolved = true;
          cleanup();
          resolve(dataUrl);
        } else {
          cleanup();
          resolve(null);
        }
      } catch (e) {
        // CORS or tainted canvas error - try without crossOrigin
        console.warn('Video thumbnail capture failed:', e);
        cleanup();
        
        // Retry without crossOrigin for external sources
        if (!isBlobOrLocal && video.crossOrigin) {
          generateVideoThumbnailNoCORS(src, options).then(resolve);
        } else {
          resolve(null);
        }
      }
    };
    
    video.onloadeddata = () => {
      if (resolved) return;
      // Seek to a frame for thumbnail
      const seekTime = Math.min(1, (video.duration || 2) * 0.1);
      video.currentTime = seekTime;
    };
    
    video.onseeked = captureFrame;
    
    // Also try on canplay as fallback
    video.oncanplay = () => {
      if (!resolved && video.readyState >= 2) {
        // If not yet seeked, try capturing current frame
        setTimeout(() => {
          if (!resolved) captureFrame();
        }, 100);
      }
    };
    
    video.onerror = () => {
      cleanup();
      resolve(null);
    };
    
    // Timeout to prevent hanging
    setTimeout(() => {
      if (!resolved) {
        cleanup();
        resolve(null);
      }
    }, 8000);
    
    video.src = src;
    video.load();
  });
}

// Fallback without CORS for external videos (won't work for canvas but shows video)
async function generateVideoThumbnailNoCORS(
  src: string,
  options: ThumbnailOptions = {}
): Promise<string | null> {
  const { maxSize = 150, quality = 0.5 } = options;
  
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    // No crossOrigin - allows loading but canvas will be tainted
    
    let resolved = false;
    
    video.onloadeddata = () => {
      if (resolved) return;
      video.currentTime = Math.min(1, (video.duration || 2) * 0.1);
    };
    
    video.onseeked = () => {
      if (resolved) return;
      try {
        const canvas = document.createElement('canvas');
        const vw = video.videoWidth || 320;
        const vh = video.videoHeight || 180;
        const ratio = Math.min(maxSize / vw, maxSize / vh, 1);
        canvas.width = Math.max(1, Math.floor(vw * ratio));
        canvas.height = Math.max(1, Math.floor(vh * ratio));
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolved = true;
          video.src = '';
          resolve(dataUrl);
        } else {
          resolve(null);
        }
      } catch {
        // Canvas tainted - can't extract pixels
        resolve(null);
      }
    };
    
    video.onerror = () => resolve(null);
    
    setTimeout(() => {
      if (!resolved) {
        video.src = '';
        resolve(null);
      }
    }, 5000);
    
    video.src = src;
    video.load();
  });
}

// Get the full display URL for an attachment (with memory management)
export function getDisplayUrl(attachment: FileAttachment): string | null {
  // Check cache first
  const cacheKey = getCacheKey(attachment, 'full');
  if (fullUrlCache.has(cacheKey)) {
    return fullUrlCache.get(cacheKey)!;
  }
  
  // HTTP URLs don't need blob creation
  if (attachment.url?.startsWith('http')) {
    return attachment.url;
  }
  
  // Existing blob URL
  if (attachment.url?.startsWith('blob:')) {
    return attachment.url;
  }
  
  // Create new blob URL from file
  if (attachment.file) {
    const blobUrl = URL.createObjectURL(attachment.file);
    fullUrlCache.set(cacheKey, blobUrl);
    return blobUrl;
  }
  
  return null;
}

// Clean up blob URLs to prevent memory leaks
export function revokeDisplayUrl(attachment: FileAttachment): void {
  const cacheKey = getCacheKey(attachment, 'full');
  const url = fullUrlCache.get(cacheKey);
  
  if (url?.startsWith('blob:') && !attachment.url?.startsWith('blob:')) {
    // Only revoke URLs we created, not ones passed in
    URL.revokeObjectURL(url);
    fullUrlCache.delete(cacheKey);
  }
}

// Hook for progressive image loading
export function useProgressiveImage(
  attachment: FileAttachment | null,
  enabled: boolean = true
): {
  thumbnailUrl: string | null;
  fullUrl: string | null;
  isLoading: boolean;
  loadFull: () => void;
} {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [fullUrl, setFullUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const mountedRef = useRef(true);
  
  // Generate thumbnail on mount
  useEffect(() => {
    if (!attachment || !enabled) {
      setThumbnailUrl(null);
      setFullUrl(null);
      return;
    }
    
    const isImage = attachment.type.startsWith('image/');
    const isVideo = attachment.type.startsWith('video/');
    
    if (!isImage && !isVideo) {
      setThumbnailUrl(null);
      return;
    }
    
    const cacheKey = getCacheKey(attachment, 'thumbnail');
    
    // Check cache
    if (thumbnailCache.has(cacheKey)) {
      setThumbnailUrl(thumbnailCache.get(cacheKey)!);
      return;
    }
    
    // Generate thumbnail
    const sourceUrl = getDisplayUrl(attachment);
    if (!sourceUrl) return;
    
    setIsLoading(true);
    
    const generateThumb = async () => {
      const thumb = isVideo
        ? await generateVideoThumbnail(sourceUrl, { maxSize: 200, quality: 0.5 })
        : await generateImageThumbnail(sourceUrl, { maxSize: 200, quality: 0.6 });
      
      if (mountedRef.current && thumb) {
        thumbnailCache.set(cacheKey, thumb);
        setThumbnailUrl(thumb);
      }
      if (mountedRef.current) {
        setIsLoading(false);
      }
    };
    
    generateThumb();
    
    return () => {
      mountedRef.current = false;
    };
  }, [attachment, enabled]);
  
  // Load full resolution on demand
  const loadFull = useCallback(() => {
    if (!attachment) return;
    const url = getDisplayUrl(attachment);
    setFullUrl(url);
  }, [attachment]);
  
  // Cleanup on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (attachment) {
        revokeDisplayUrl(attachment);
      }
    };
  }, [attachment]);
  
  return { thumbnailUrl, fullUrl, isLoading, loadFull };
}

// Hook for managing multiple attachment thumbnails efficiently
export function useAttachmentThumbnails(
  attachments: FileAttachment[]
): Map<string, string | null> {
  const [thumbnails, setThumbnails] = useState<Map<string, string | null>>(new Map());
  const mountedRef = useRef(true);
  const processingRef = useRef(new Set<string>());
  
  useEffect(() => {
    mountedRef.current = true;
    
    const generateAll = async () => {
      const newThumbnails = new Map<string, string | null>();
      
      for (const att of attachments) {
        const isImage = att.type.startsWith('image/');
        const isVideo = att.type.startsWith('video/');
        
        if (!isImage && !isVideo) {
          newThumbnails.set(att.id, null);
          continue;
        }
        
        const cacheKey = getCacheKey(att, 'thumbnail');
        
        // Check cache first
        if (thumbnailCache.has(cacheKey)) {
          newThumbnails.set(att.id, thumbnailCache.get(cacheKey)!);
          continue;
        }
        
        // Skip if already processing
        if (processingRef.current.has(cacheKey)) {
          continue;
        }
        
        processingRef.current.add(cacheKey);
        
        const sourceUrl = getDisplayUrl(att);
        if (!sourceUrl) {
          newThumbnails.set(att.id, null);
          processingRef.current.delete(cacheKey);
          continue;
        }
        
        // Generate in background
        const thumb = isVideo
          ? await generateVideoThumbnail(sourceUrl, { maxSize: 150, quality: 0.5 })
          : await generateImageThumbnail(sourceUrl, { maxSize: 150, quality: 0.6 });
        
        if (mountedRef.current) {
          if (thumb) {
            thumbnailCache.set(cacheKey, thumb);
          }
          newThumbnails.set(att.id, thumb);
          setThumbnails(new Map(newThumbnails));
        }
        
        processingRef.current.delete(cacheKey);
      }
    };
    
    generateAll();
    
    return () => {
      mountedRef.current = false;
    };
  }, [attachments]);
  
  return thumbnails;
}

// Categorize file type (shared utility)
export function getFileCategory(type: string, name: string): 'image' | 'video' | 'audio' | 'document' | 'other' {
  const mimeType = type.toLowerCase();
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const docExts = ['pdf', 'doc', 'docx', 'txt', 'md', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'json', 'xml', 'yaml', 'yml'];
  if (docExts.includes(ext) || mimeType.includes('document') || mimeType.includes('pdf') || mimeType.includes('text')) {
    return 'document';
  }
  return 'other';
}

// Preload an image for smooth transitions
export function preloadImage(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = src;
  });
}

// Clear all caches (useful for memory management)
export function clearMediaCaches(): void {
  // Revoke all cached blob URLs
  fullUrlCache.forEach((url) => {
    if (url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  });
  fullUrlCache.clear();
  thumbnailCache.clear();
}
