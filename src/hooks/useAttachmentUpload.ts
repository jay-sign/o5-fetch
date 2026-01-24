import { useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { uploadFile } from '@/services/firebase/storageService';
import type { FileAttachment } from '@/types/conversation';

/**
 * Hook for handling attachment uploads to Firebase Storage
 * 
 * When a user is authenticated:
 * - Attachments are uploaded to Firebase Storage
 * - The URL is replaced with a persistent Firebase download URL
 * - The storagePath is stored for future reference
 * 
 * When a user is not authenticated:
 * - Attachments remain as local ObjectURLs
 * - They won't persist across sessions
 */
export function useAttachmentUpload() {
  const { user } = useAuth();

  /**
   * Upload attachments to Firebase Storage if user is authenticated
   * Returns updated attachments with persistent URLs
   */
  const uploadAttachments = useCallback(async (
    attachments: FileAttachment[],
    conversationId: string
  ): Promise<FileAttachment[]> => {
    if (!user || attachments.length === 0) {
      return attachments;
    }

    const uploadPromises = attachments.map(async (attachment) => {
      // Skip if already uploaded or no file object available
      if (attachment.isUploaded || !attachment.file) {
        return attachment;
      }

      try {
        const path = `chats/${conversationId}/attachments`;
        const result = await uploadFile(user.uid, attachment.file, path);
        
        // Revoke the old ObjectURL to prevent memory leaks
        if (attachment.url.startsWith('blob:')) {
          URL.revokeObjectURL(attachment.url);
        }

        return {
          ...attachment,
          url: result.url,
          storagePath: result.path,
          isUploaded: true,
          file: undefined, // Remove File object (can't be serialized anyway)
        };
      } catch (error) {
        console.error(`Failed to upload attachment ${attachment.name}:`, error);
        // Keep the original attachment if upload fails
        return attachment;
      }
    });

    return Promise.all(uploadPromises);
  }, [user]);

  /**
   * Check if an attachment URL is valid for display
   * ObjectURLs become invalid after page refresh
   */
  const isAttachmentUrlValid = useCallback((attachment: FileAttachment): boolean => {
    // Firebase Storage URLs are always valid
    if (attachment.isUploaded && attachment.storagePath) {
      return true;
    }
    // ObjectURLs are only valid if the file object exists
    if (attachment.url.startsWith('blob:') && attachment.file) {
      return true;
    }
    // URL-based attachments (from Firebase) are valid
    if (attachment.url.startsWith('http')) {
      return true;
    }
    return false;
  }, []);

  /**
   * Get the display URL for an attachment
   * Handles both local and persisted attachments
   */
  const getAttachmentDisplayUrl = useCallback((attachment: FileAttachment): string | null => {
    if (attachment.isUploaded && attachment.url.startsWith('http')) {
      return attachment.url;
    }
    if (attachment.file) {
      // Recreate ObjectURL if needed (this happens after page refresh if file was preserved)
      if (!attachment.url.startsWith('blob:')) {
        return URL.createObjectURL(attachment.file);
      }
      return attachment.url;
    }
    // If it's an HTTP URL (from Firebase), use it
    if (attachment.url.startsWith('http')) {
      return attachment.url;
    }
    // Invalid - no way to display this attachment
    return null;
  }, []);

  return {
    uploadAttachments,
    isAttachmentUrlValid,
    getAttachmentDisplayUrl,
    isAuthenticated: !!user,
  };
}
