import { ref, set, get, update, remove, push } from 'firebase/database';
import { database } from '@/lib/firebase';
import type { Conversation } from '@/types/conversation';
import type { SharedResearch } from '@/types/user';

const SHARED_PATH = 'shared';
const USER_SHARES_PATH = (uid: string) => `users/${uid}/sharedResearch`;

// Generate a share link for a conversation
export async function createShareLink(
  uid: string,
  ownerName: string,
  conversation: Conversation,
  expiresInDays?: number
): Promise<string> {
  try {
    // Create share record in public shared path
    const sharedRef = ref(database, SHARED_PATH);
    const newShareRef = push(sharedRef);
    const shareId = newShareRef.key!;
    
    const shareData: SharedResearch = {
      id: shareId,
      conversationId: conversation.id,
      ownerId: uid,
      ownerName,
      title: conversation.title,
      createdAt: Date.now(),
      expiresAt: expiresInDays ? Date.now() + (expiresInDays * 24 * 60 * 60 * 1000) : undefined,
      isRevoked: false
    };
    
    // Store the share metadata
    await set(newShareRef, shareData);
    
    // Store a copy of the conversation for sharing (read-only snapshot)
    const sharedConvRef = ref(database, `${SHARED_PATH}/${shareId}/conversation`);
    await set(sharedConvRef, {
      ...conversation,
      // Remove any sensitive data
      messages: conversation.messages.map(msg => ({
        ...msg,
        // Keep only essential message data
        attachments: msg.attachments?.map(a => ({ 
          id: a.id, 
          name: a.name, 
          type: a.type 
        }))
      }))
    });
    
    // Track in user's shared research
    const userShareRef = ref(database, `${USER_SHARES_PATH(uid)}/${shareId}`);
    await set(userShareRef, shareData);
    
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
