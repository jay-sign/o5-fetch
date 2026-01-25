import { ref, set, get, update, remove } from 'firebase/database';
import { database } from '@/lib/firebase';
import { nanoid } from 'nanoid';
import type { Artifact } from '@/types/conversation';
import type { SharedArtifact } from '@/types/user';

// NOTE: Firebase rules in this project allow public sharing under `shared/`.
// Using a new top-level path (e.g. `shared-artifacts/`) is blocked by rules and causes PERMISSION_DENIED.
const SHARED_ARTIFACTS_PATH = 'shared';
const USER_ARTIFACT_SHARES_PATH = (uid: string) => `users/${uid}/sharedArtifacts`;

/**
 * Generate a clean, readable share ID
 * Format: 8 character alphanumeric (e.g., "Xk9mP2nQ")
 */
function generateShareId(): string {
  return nanoid(8);
}

/**
 * Recursively remove undefined values from an object (Firebase rejects undefined)
 */
function sanitizeForFirebase(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    if (value === null) {
      result[key] = null;
    } else if (Array.isArray(value)) {
      result[key] = value.map(item => 
        typeof item === 'object' && item !== null ? sanitizeForFirebase(item) : item
      );
    } else if (typeof value === 'object') {
      result[key] = sanitizeForFirebase(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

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
    // Validate required data
    if (!uid || !artifact?.id || !conversationId) {
      throw new Error('Missing required data for sharing');
    }
    
    // Generate a clean, short share ID
    const shareId = generateShareId();
    const shareRef = ref(database, `${SHARED_ARTIFACTS_PATH}/${shareId}`);
    
    // Build share data with safe defaults (no undefined values)
    const shareData: Record<string, any> = {
      id: shareId,
      artifactId: artifact.id || `artifact-${Date.now()}`,
      conversationId: conversationId,
      ownerId: uid,
      ownerName: ownerName || 'Anonymous',
      title: artifact.name || 'Untitled Research',
      content: artifact.content || '',
      createdAt: Date.now(),
      isRevoked: false,
      type: 'artifact' // Explicit type marker for validation
    };
    
    // Only add expiresAt if specified
    if (expiresInDays && expiresInDays > 0) {
      shareData.expiresAt = Date.now() + (expiresInDays * 24 * 60 * 60 * 1000);
    }
    
    // Sanitize and store in public shared path
    const sanitizedShareData = sanitizeForFirebase(shareData);
    console.log('[ArtifactShare] Creating share:', { shareId, path: `${SHARED_ARTIFACTS_PATH}/${shareId}` });
    await set(shareRef, sanitizedShareData);
    
    // Track in user's shared artifacts (minimal data)
    const userShareRef = ref(database, `${USER_ARTIFACT_SHARES_PATH(uid)}/${shareId}`);
    const userShareData: Record<string, any> = {
      id: shareId,
      artifactId: artifact.id || `artifact-${Date.now()}`,
      title: artifact.name || 'Untitled Research',
      createdAt: shareData.createdAt,
      isRevoked: false
    };
    
    if (shareData.expiresAt) {
      userShareData.expiresAt = shareData.expiresAt;
    }
    
    const sanitizedUserShareData = sanitizeForFirebase(userShareData);
    console.log('[ArtifactShare] Tracking for user:', { uid, path: USER_ARTIFACT_SHARES_PATH(uid) });
    await set(userShareRef, sanitizedUserShareData);
    
    console.log('[ArtifactShare] Share created successfully:', shareId);
    return shareId;
  } catch (error) {
    console.error('[ArtifactShare] Error creating share link:', error);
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
