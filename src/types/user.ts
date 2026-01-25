// Firebase user profile types

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  provider: 'google' | 'github';
  createdAt: number;
  updatedAt: number;
}

export interface SharedResearch {
  id: string;
  conversationId: string;
  ownerId: string;
  ownerName: string;
  title: string;
  createdAt: number;
  expiresAt?: number;
  isRevoked: boolean;
}

export interface SharedArtifact {
  id: string;
  artifactId: string;
  conversationId: string;
  ownerId: string;
  ownerName: string;
  title: string;
  content: string;
  createdAt: number;
  expiresAt?: number;
  isRevoked: boolean;
}

export interface UserData {
  profile: UserProfile;
  conversations: Record<string, any>;
  sharedResearch: Record<string, SharedResearch>;
  sharedArtifacts: Record<string, SharedArtifact>;
}
