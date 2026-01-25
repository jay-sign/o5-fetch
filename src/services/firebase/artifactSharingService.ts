import { ref, set, get, update, remove, push } from 'firebase/database';
import { database } from '@/lib/firebase';
import type { Artifact } from '@/types/conversation';
import type { SharedArtifact } from '@/types/user';

// NOTE: Firebase rules in this project allow public sharing under `shared/`.
// Using a new top-level path (e.g. `shared-artifacts/`) is blocked by rules and causes PERMISSION_DENIED.
const SHARED_ARTIFACTS_PATH = 'shared';
const USER_ARTIFACT_SHARES_PATH = (uid: string) => `users/${uid}/sharedArtifacts`;

/**
 * Create a share link for a research artifact
 */
export async function createArtifactShareLink(
  uid: string,
  ownerName: string,
  artifact: Artifact,
  conversationId: string,
  expiresInDays?: number
): Promise<string> {
  try {
    const sharedRef = ref(database, SHARED_ARTIFACTS_PATH);
    const newShareRef = push(sharedRef);
    const shareId = newShareRef.key!;
    
    const shareData: SharedArtifact = {
      id: shareId,
      artifactId: artifact.id,
      conversationId,
      ownerId: uid,
      ownerName,
      title: artifact.name,
      content: artifact.content,
      createdAt: Date.now(),
      isRevoked: false
    };
    
    // Only add expiresAt if specified (Firebase doesn't accept undefined)
    if (expiresInDays) {
      shareData.expiresAt = Date.now() + (expiresInDays * 24 * 60 * 60 * 1000);
    }
    
    // Store in public shared path
    await set(newShareRef, shareData);
    
    // Track in user's shared artifacts (minimal data)
    const userShareRef = ref(database, `${USER_ARTIFACT_SHARES_PATH(uid)}/${shareId}`);
    const userShareData: Record<string, any> = {
      id: shareId,
      artifactId: artifact.id,
      title: artifact.name,
      createdAt: shareData.createdAt,
      isRevoked: false
    };
    
    if (shareData.expiresAt) {
      userShareData.expiresAt = shareData.expiresAt;
    }
    
    await set(userShareRef, userShareData);
    
    return shareId;
  } catch (error) {
    console.error('Error creating artifact share link:', error);
    throw error;
  }
}

/**
 * Get shared artifact by ID (public access)
 */
export async function getSharedArtifact(shareId: string): Promise<SharedArtifact | null> {
  try {
    const shareRef = ref(database, `${SHARED_ARTIFACTS_PATH}/${shareId}`);
    const snapshot = await get(shareRef);
    
    if (!snapshot.exists()) {
      return null;
    }
    
    const data = snapshot.val() as Partial<SharedArtifact>;

    // Ensure this ID points to an artifact share (not a shared conversation)
    if (typeof data.content !== 'string' || typeof data.title !== 'string') {
      return null;
    }
    
    // Check if revoked or expired
    if (data.isRevoked) {
      return null;
    }
    
    if (data.expiresAt && Date.now() > data.expiresAt) {
      return null;
    }
    
    return data as SharedArtifact;
  } catch (error) {
    console.error('Error getting shared artifact:', error);
    return null;
  }
}

/**
 * Revoke an artifact share link
 */
export async function revokeArtifactShareLink(uid: string, shareId: string): Promise<void> {
  try {
    const shareRef = ref(database, `${SHARED_ARTIFACTS_PATH}/${shareId}`);
    await update(shareRef, { isRevoked: true });
    
    const userShareRef = ref(database, `${USER_ARTIFACT_SHARES_PATH(uid)}/${shareId}`);
    await update(userShareRef, { isRevoked: true });
  } catch (error) {
    console.error('Error revoking artifact share link:', error);
    throw error;
  }
}

/**
 * Delete an artifact share link completely
 */
export async function deleteArtifactShareLink(uid: string, shareId: string): Promise<void> {
  try {
    const shareRef = ref(database, `${SHARED_ARTIFACTS_PATH}/${shareId}`);
    await remove(shareRef);
    
    const userShareRef = ref(database, `${USER_ARTIFACT_SHARES_PATH(uid)}/${shareId}`);
    await remove(userShareRef);
  } catch (error) {
    console.error('Error deleting artifact share link:', error);
    throw error;
  }
}

/**
 * Get all artifact shares by a user
 */
export async function getUserArtifactShares(uid: string): Promise<SharedArtifact[]> {
  try {
    const sharesRef = ref(database, USER_ARTIFACT_SHARES_PATH(uid));
    const snapshot = await get(sharesRef);
    
    if (!snapshot.exists()) {
      return [];
    }
    
    return Object.values(snapshot.val() as Record<string, SharedArtifact>)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.error('Error getting user artifact shares:', error);
    return [];
  }
}

/**
 * Generate shareable URL for an artifact
 */
export function getArtifactShareUrl(shareId: string): string {
  const baseUrl = window.location.origin;
  return `${baseUrl}/artifact/${shareId}`;
}
