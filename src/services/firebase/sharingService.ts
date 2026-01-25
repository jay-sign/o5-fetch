import { ref, set, get, update, remove } from 'firebase/database';
import { database } from '@/lib/firebase';
import { nanoid } from 'nanoid';
import type { Conversation } from '@/types/conversation';
import type { SharedResearch } from '@/types/user';

const SHARED_PATH = 'shared';
const USER_SHARES_PATH = (uid: string) => `users/${uid}/sharedResearch`;

/**
 * Generate a clean, readable share ID
 * Format: 8 character alphanumeric (e.g., "Xk9mP2nQ")
 */
function generateShareId(): string {
  return nanoid(8);
}

// Generate a share link for a conversation
export async function createShareLink(
  uid: string,
  ownerName: string,
  conversation: Conversation,
  expiresInDays?: number
): Promise<string> {
  try {
    // Generate a clean, short share ID
    const shareId = generateShareId();
    const shareRef = ref(database, `${SHARED_PATH}/${shareId}`);
    
    const shareData: SharedResearch = {
      id: shareId,
      conversationId: conversation.id,
      ownerId: uid,
      ownerName,
      title: conversation.title,
      createdAt: Date.now(),
      isRevoked: false
    };
    
    // Only add expiresAt if specified (Firebase rejects undefined values)
    if (expiresInDays) {
      shareData.expiresAt = Date.now() + (expiresInDays * 24 * 60 * 60 * 1000);
    }
    
    // Store the share metadata
    await set(shareRef, shareData);
    
    // Store a copy of the conversation for sharing (read-only snapshot)
    // Filter out undefined values recursively to prevent Firebase errors
    const sharedConvRef = ref(database, `${SHARED_PATH}/${shareId}/conversation`);
    const sanitizedMessages = conversation.messages.map(msg => {
      const sanitized: Record<string, any> = {
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
      };
      
      // Only add optional fields if they exist
      if (msg.attachments && msg.attachments.length > 0) {
        sanitized.attachments = msg.attachments.map(a => ({ 
          id: a.id, 
          name: a.name, 
          type: a.type 
        }));
      }
      if (msg.thinking && msg.thinking.length > 0) sanitized.thinking = msg.thinking;
      if (msg.artifacts && msg.artifacts.length > 0) sanitized.artifacts = msg.artifacts;
      if (msg.sources && msg.sources.length > 0) sanitized.sources = msg.sources;
      if (msg.images && msg.images.length > 0) sanitized.images = msg.images;
      if (msg.mode) sanitized.mode = msg.mode;
      if (msg.branchId) sanitized.branchId = msg.branchId;
      if (msg.parentMessageId) sanitized.parentMessageId = msg.parentMessageId;
      if (msg.grounding) sanitized.grounding = msg.grounding;
      
      return sanitized;
    });
    
    await set(sharedConvRef, {
      id: conversation.id,
      title: conversation.title,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      messages: sanitizedMessages,
    });
    
    // Track in user's shared research (minimal data, no undefined)
    const userShareRef = ref(database, `${USER_SHARES_PATH(uid)}/${shareId}`);
    const userShareData: Record<string, any> = {
      id: shareId,
      conversationId: conversation.id,
      title: conversation.title,
      createdAt: shareData.createdAt,
      isRevoked: false
    };
    
    if (shareData.expiresAt) {
      userShareData.expiresAt = shareData.expiresAt;
    }
    
    await set(userShareRef, userShareData);
    
    return shareId;
  } catch (error) {
    console.error('Error creating share link:', error);
    throw error;
  }
}

// Get shared research by ID (public access)
export async function getSharedResearch(shareId: string): Promise<{
  metadata: SharedResearch;
  conversation: Conversation;
} | null> {
  try {
    const shareRef = ref(database, `${SHARED_PATH}/${shareId}`);
    const snapshot = await get(shareRef);
    
    if (!snapshot.exists()) {
      return null;
    }
    
    const data = snapshot.val();
    const metadata = data as SharedResearch;
    
    // Check if revoked or expired
    if (metadata.isRevoked) {
      return null;
    }
    
    if (metadata.expiresAt && Date.now() > metadata.expiresAt) {
      return null;
    }
    
    return {
      metadata,
      conversation: data.conversation
    };
  } catch (error) {
    console.error('Error getting shared research:', error);
    return null;
  }
}

// Revoke a share link
export async function revokeShareLink(uid: string, shareId: string): Promise<void> {
  try {
    // Update public share to revoked
    const shareRef = ref(database, `${SHARED_PATH}/${shareId}`);
    await update(shareRef, { isRevoked: true });
    
    // Update user's share record
    const userShareRef = ref(database, `${USER_SHARES_PATH(uid)}/${shareId}`);
    await update(userShareRef, { isRevoked: true });
  } catch (error) {
    console.error('Error revoking share link:', error);
    throw error;
  }
}

// Delete a share link completely
export async function deleteShareLink(uid: string, shareId: string): Promise<void> {
  try {
    // Remove from public shared
    const shareRef = ref(database, `${SHARED_PATH}/${shareId}`);
    await remove(shareRef);
    
    // Remove from user's shares
    const userShareRef = ref(database, `${USER_SHARES_PATH(uid)}/${shareId}`);
    await remove(userShareRef);
  } catch (error) {
    console.error('Error deleting share link:', error);
    throw error;
  }
}

// Get all shares by a user
export async function getUserShares(uid: string): Promise<SharedResearch[]> {
  try {
    const sharesRef = ref(database, USER_SHARES_PATH(uid));
    const snapshot = await get(sharesRef);
    
    if (!snapshot.exists()) {
      return [];
    }
    
    return Object.values(snapshot.val() as Record<string, SharedResearch>)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.error('Error getting user shares:', error);
    return [];
  }
}

// Generate shareable URL
export function getShareUrl(shareId: string): string {
  const baseUrl = window.location.origin;
  return `${baseUrl}/shared/${shareId}`;
}
