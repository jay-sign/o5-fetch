import { useState, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { uploadFile } from '@/services/firebase/storageService';
import type { FileAttachment } from '@/types/conversation';

export type UploadStatus = 'pending' | 'uploading' | 'uploaded' | 'failed';

export interface UploadingAttachment extends FileAttachment {
  uploadStatus: UploadStatus;
  uploadError?: string;
}

/**
 * Hook for immediate file uploads to Firebase Storage
 * 
 * Uploads start immediately when files are added, not when message is sent.
 * This ensures attachments persist even if user refreshes before sending.
 */
export function useImmediateUpload() {
  const { user } = useAuth();
  const [attachments, setAttachments] = useState<UploadingAttachment[]>([]);
  const uploadControllerRef = useRef<Map<string, AbortController>>(new Map());

  /**
   * Add files and immediately start uploading to Firebase
   * Uses a temporary "pending" folder since we don't have conversationId yet
   */
  const addFiles = useCallback((files: File[]) => {
    if (files.length === 0) return;

    const newAttachments: UploadingAttachment[] = files.map(file => ({
      id: crypto.randomUUID(),
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file), // Temp display URL
      file,
      uploadStatus: user ? 'pending' : 'uploaded', // If not logged in, skip upload
      isUploaded: !user, // Non-auth users don't upload
    }));

    setAttachments(prev => [...prev, ...newAttachments].slice(0, 10));

    // Start uploading each file immediately
    if (user) {
      newAttachments.forEach(att => {
        uploadSingleFile(att, user.uid);
      });
    }
  }, [user]);

  /**
   * Upload a single file to Firebase Storage
   */
  const uploadSingleFile = useCallback(async (attachment: UploadingAttachment, uid: string) => {
    if (!attachment.file) return;

    const controller = new AbortController();
    uploadControllerRef.current.set(attachment.id, controller);

    // Mark as uploading
    setAttachments(prev => prev.map(a => 
      a.id === attachment.id ? { ...a, uploadStatus: 'uploading' as UploadStatus } : a
    ));

    try {
      // Upload to a "pending-attachments" folder (will be moved when message is sent)
      const path = `pending-attachments/${Date.now()}`;
      const result = await uploadFile(uid, attachment.file, path);

      // Revoke old blob URL
      if (attachment.url.startsWith('blob:')) {
        URL.revokeObjectURL(attachment.url);
      }

      // Update with Firebase URL
      setAttachments(prev => prev.map(a => 
        a.id === attachment.id 
          ? { 
              ...a, 
              url: result.url, 
              storagePath: result.path,
              uploadStatus: 'uploaded' as UploadStatus,
              isUploaded: true,
              file: undefined, // Clear File object
            } 
          : a
      ));
    } catch (error) {
      console.error(`Failed to upload ${attachment.name}:`, error);
      setAttachments(prev => prev.map(a => 
        a.id === attachment.id 
          ? { ...a, uploadStatus: 'failed' as UploadStatus, uploadError: String(error) } 
          : a
      ));
    } finally {
      uploadControllerRef.current.delete(attachment.id);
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
    const controller = uploadControllerRef.current.get(id);
    if (controller) {
      controller.abort();
      uploadControllerRef.current.delete(id);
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
    uploadControllerRef.current.forEach(controller => controller.abort());
    uploadControllerRef.current.clear();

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
      .map(({ uploadStatus, uploadError, ...rest }) => rest);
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
