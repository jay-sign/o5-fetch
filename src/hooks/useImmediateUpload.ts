import { useState, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { 
  ref as storageRef, 
  uploadBytesResumable,
  getDownloadURL 
} from 'firebase/storage';
import { storage, STORAGE_BUCKET_PATH } from '@/lib/firebase';
import type { FileAttachment } from '@/types/conversation';

export type UploadStatus = 'pending' | 'uploading' | 'uploaded' | 'failed';

export interface UploadingAttachment extends FileAttachment {
  uploadStatus: UploadStatus;
  uploadProgress: number; // 0-100
  uploadError?: string;
}

// Get user's storage path
const getUserPath = (uid: string) => `${STORAGE_BUCKET_PATH}/users/${uid}`;

/**
 * Hook for immediate file uploads to Firebase Storage with progress tracking
 * 
 * Uploads start immediately when files are added, not when message is sent.
 * This ensures attachments persist even if user refreshes before sending.
 */
export function useImmediateUpload() {
  const { user } = useAuth();
  const [attachments, setAttachments] = useState<UploadingAttachment[]>([]);
  const uploadTasksRef = useRef<Map<string, { cancel: () => void }>>(new Map());

  /**
   * Add files and immediately start uploading to Firebase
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
  }, [user]);

  /**
   * Upload a single file to Firebase Storage with progress tracking
   */
  const uploadSingleFile = useCallback(async (attachment: UploadingAttachment, uid: string) => {
    if (!attachment.file) return;

    // Mark as uploading
    setAttachments(prev => prev.map(a => 
      a.id === attachment.id ? { ...a, uploadStatus: 'uploading' as UploadStatus, uploadProgress: 0 } : a
    ));

    try {
      const fileName = `${Date.now()}_${attachment.file.name}`;
      const path = `pending-attachments/${Date.now()}`;
      const fullPath = `${getUserPath(uid)}/${path}/${fileName}`;
      const fileRef = storageRef(storage, fullPath);
      
      // Use resumable upload for progress tracking
      const uploadTask = uploadBytesResumable(fileRef, attachment.file);
      
      // Store cancel function
      uploadTasksRef.current.set(attachment.id, {
        cancel: () => uploadTask.cancel()
      });

      // Track progress
      uploadTask.on('state_changed',
        (snapshot) => {
          const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          setAttachments(prev => prev.map(a => 
            a.id === attachment.id ? { ...a, uploadProgress: progress } : a
          ));
        },
        (error) => {
          // Handle error
          console.error(`Failed to upload ${attachment.name}:`, error);
          setAttachments(prev => prev.map(a => 
            a.id === attachment.id 
              ? { ...a, uploadStatus: 'failed' as UploadStatus, uploadError: error.message } 
              : a
          ));
          uploadTasksRef.current.delete(attachment.id);
        },
        async () => {
          // Upload completed successfully
          try {
            const url = await getDownloadURL(uploadTask.snapshot.ref);
            
            // Revoke old blob URL
            if (attachment.url.startsWith('blob:')) {
              URL.revokeObjectURL(attachment.url);
            }

            setAttachments(prev => prev.map(a => 
              a.id === attachment.id 
                ? { 
                    ...a, 
                    url,
                    storagePath: fullPath,
                    uploadStatus: 'uploaded' as UploadStatus,
                    uploadProgress: 100,
                    isUploaded: true,
                    file: undefined,
                  } 
                : a
            ));
          } catch (error) {
            console.error(`Failed to get download URL for ${attachment.name}:`, error);
            setAttachments(prev => prev.map(a => 
              a.id === attachment.id 
                ? { ...a, uploadStatus: 'failed' as UploadStatus, uploadError: 'Failed to get URL' } 
                : a
            ));
          }
          uploadTasksRef.current.delete(attachment.id);
        }
      );
    } catch (error) {
      console.error(`Failed to start upload for ${attachment.name}:`, error);
      setAttachments(prev => prev.map(a => 
        a.id === attachment.id 
          ? { ...a, uploadStatus: 'failed' as UploadStatus, uploadError: String(error) } 
          : a
      ));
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
    const task = uploadTasksRef.current.get(id);
    if (task) {
      task.cancel();
      uploadTasksRef.current.delete(id);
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
    uploadTasksRef.current.forEach(task => task.cancel());
    uploadTasksRef.current.clear();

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
