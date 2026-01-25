import { useState, useCallback, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { uploadFileToSupabase, type UploadProgress } from '@/services/supabase/storageService';
import type { FileAttachment } from '@/types/conversation';
import { toast } from 'sonner';

export type UploadStatus = 'pending' | 'uploading' | 'uploaded' | 'failed';

export interface UploadingAttachment extends FileAttachment {
  uploadStatus: UploadStatus;
  uploadProgress: number; // 0-100
  uploadError?: string;
}

// Max file size: 50MB
const MAX_FILE_SIZE = 50 * 1024 * 1024;

// Custom event type for thumbnail ready
interface ThumbnailReadyDetail {
  storagePath: string;
  thumbnailUrl: string;
  thumbnailPath: string;
}

/**
 * Get user-friendly error message from upload errors
 */
function getUploadErrorMessage(error: unknown, fileName: string): string {
  const message = error instanceof Error ? error.message : String(error);
  
  if (message.includes('exceeded the maximum allowed size')) {
    return `File "${fileName}" is too large. Maximum size is 50MB.`;
  }
  if (message.includes('mime type') || message.includes('not allowed')) {
    return `File type not supported for "${fileName}".`;
  }
  if (message.includes('network') || message.includes('Network')) {
    return `Network error uploading "${fileName}". Check your connection.`;
  }
  if (message.includes('cancelled') || message.includes('aborted')) {
    return `Upload cancelled for "${fileName}".`;
  }
  
  return `Failed to upload "${fileName}": ${message}`;
}

/**
 * Hook for immediate file uploads to Supabase Storage with progress tracking
 * 
 * Uploads start immediately when files are added, not when message is sent.
 * This ensures attachments persist even if user refreshes before sending.
 */
export function useImmediateUpload() {
  const { user } = useAuth();
  const [attachments, setAttachments] = useState<UploadingAttachment[]>([]);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  // Listen for background thumbnail generation completion
  useEffect(() => {
    const handleThumbnailReady = (event: CustomEvent<ThumbnailReadyDetail>) => {
      const { storagePath, thumbnailUrl } = event.detail;
      setAttachments(prev => prev.map(a => 
        a.storagePath === storagePath 
          ? { ...a, thumbnailUrl } 
          : a
      ));
    };

    window.addEventListener('thumbnail-ready', handleThumbnailReady as EventListener);
    return () => {
      window.removeEventListener('thumbnail-ready', handleThumbnailReady as EventListener);
    };
  }, []);

  /**
   * Add files and immediately start uploading to Supabase
   */
  const addFiles = useCallback((files: File[]) => {
    if (files.length === 0) return;

    // Validate and create attachments
    const validFiles: File[] = [];
    const oversizedFiles: string[] = [];
    const duplicateFiles: string[] = [];
    
    // Get current attachment names and sizes for duplicate detection
    const existingFiles = new Set(
      attachments.map(a => `${a.name}:${a.size}`)
    );
    
    for (const file of files) {
      const fileKey = `${file.name}:${file.size}`;
      
      if (existingFiles.has(fileKey)) {
        duplicateFiles.push(file.name);
      } else if (file.size > MAX_FILE_SIZE) {
        oversizedFiles.push(file.name);
      } else {
        validFiles.push(file);
        existingFiles.add(fileKey); // Prevent duplicates within same batch
      }
    }
    
    // Show toast for duplicates
    if (duplicateFiles.length > 0) {
      toast.warning('Duplicate files skipped', {
        description: `${duplicateFiles.join(', ')} ${duplicateFiles.length === 1 ? 'is' : 'are'} already attached.`,
        duration: 3000,
      });
    }
    
    // Show toast for oversized files
    if (oversizedFiles.length > 0) {
      toast.error('Files too large', {
        description: `${oversizedFiles.join(', ')} exceed the 50MB limit.`,
        duration: 5000,
      });
    }
    
    if (validFiles.length === 0) return;

    const newAttachments: UploadingAttachment[] = validFiles.map(file => ({
      id: crypto.randomUUID(),
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file), // Temp display URL
      file,
      uploadStatus: user ? 'pending' : 'uploaded', // If not logged in, skip upload
      uploadProgress: user ? 0 : 100,
      isUploaded: !user, // Non-auth users don't upload
    }));

    setAttachments(prev => [...prev, ...newAttachments].slice(0, 10));

    // Start uploading each file immediately
    if (user) {
      newAttachments.forEach(att => {
        uploadSingleFile(att, user.uid);
      });
    }
  }, [user, attachments]);

  /**
   * Upload a single file to Supabase Storage with progress tracking
   */
  const uploadSingleFile = useCallback(async (attachment: UploadingAttachment, userId: string) => {
    if (!attachment.file) return;

    const controller = new AbortController();
    abortControllersRef.current.set(attachment.id, controller);

    // Mark as uploading
    setAttachments(prev => prev.map(a => 
      a.id === attachment.id ? { ...a, uploadStatus: 'uploading' as UploadStatus, uploadProgress: 0 } : a
    ));

    try {
      const result = await uploadFileToSupabase(
        userId,
        attachment.file,
        (progress: UploadProgress) => {
          setAttachments(prev => prev.map(a => 
            a.id === attachment.id ? { ...a, uploadProgress: progress.percent } : a
          ));
        }
      );

      // Revoke old blob URL
      if (attachment.url.startsWith('blob:')) {
        URL.revokeObjectURL(attachment.url);
      }

      // Update with Supabase URL and thumbnail
      setAttachments(prev => prev.map(a => 
        a.id === attachment.id 
          ? { 
              ...a, 
              url: result.url,
              storagePath: result.path,
              thumbnailUrl: result.thumbnailUrl, // Server-generated thumbnail
              uploadStatus: 'uploaded' as UploadStatus,
              uploadProgress: 100,
              isUploaded: true,
              file: undefined, // Clear File object
            } 
          : a
      ));
    } catch (error) {
      const errorMessage = getUploadErrorMessage(error, attachment.name);
      console.error(`Failed to upload ${attachment.name}:`, error);
      
      // Show toast with user-friendly error
      toast.error('Upload failed', {
        description: errorMessage,
        duration: 5000,
      });
      
      setAttachments(prev => prev.map(a => 
        a.id === attachment.id 
          ? { 
              ...a, 
              uploadStatus: 'failed' as UploadStatus, 
              uploadError: errorMessage,
            } 
          : a
      ));
    } finally {
      abortControllersRef.current.delete(attachment.id);
    }
  }, []);

  /**
   * Retry a failed upload
   */
  const retryUpload = useCallback((attachmentId: string) => {
    if (!user) return;

    const attachment = attachments.find(a => a.id === attachmentId);
    if (attachment && attachment.file && attachment.uploadStatus === 'failed') {
      uploadSingleFile(attachment, user.uid);
    }
  }, [user, attachments, uploadSingleFile]);

  /**
   * Remove an attachment and cancel any pending upload
   */
  const removeAttachment = useCallback((id: string) => {
    const controller = abortControllersRef.current.get(id);
    if (controller) {
      controller.abort();
      abortControllersRef.current.delete(id);
    }

    setAttachments(prev => {
      const att = prev.find(a => a.id === id);
      if (att?.url.startsWith('blob:')) {
        URL.revokeObjectURL(att.url);
      }
      return prev.filter(a => a.id !== id);
    });
  }, []);

  /**
   * Clear all attachments (after message is sent)
   */
  const clearAttachments = useCallback(() => {
    // Cancel any pending uploads
    abortControllersRef.current.forEach(controller => controller.abort());
    abortControllersRef.current.clear();

    // Revoke blob URLs
    attachments.forEach(a => {
      if (a.url.startsWith('blob:')) {
        URL.revokeObjectURL(a.url);
      }
    });

    setAttachments([]);
  }, [attachments]);

  /**
   * Get attachments ready to be sent (strips upload metadata)
   */
  const getReadyAttachments = useCallback((): FileAttachment[] => {
    return attachments
      .filter(a => a.uploadStatus === 'uploaded' || !user) // Include all if not logged in
      .map(({ uploadStatus, uploadProgress, uploadError, ...rest }) => rest);
  }, [attachments, user]);

  /**
   * Check if any uploads are still in progress
   */
  const isUploading = attachments.some(a => a.uploadStatus === 'uploading' || a.uploadStatus === 'pending');

  /**
   * Check if any uploads failed
   */
  const hasFailed = attachments.some(a => a.uploadStatus === 'failed');

  /**
   * Count of ready attachments
   */
  const readyCount = attachments.filter(a => a.uploadStatus === 'uploaded' || !user).length;

  return {
    attachments,
    addFiles,
    removeAttachment,
    retryUpload,
    clearAttachments,
    getReadyAttachments,
    isUploading,
    hasFailed,
    readyCount,
    totalCount: attachments.length,
    isAuthenticated: !!user,
  };
}
