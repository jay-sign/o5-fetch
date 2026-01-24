import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { 
  User, 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut as firebaseSignOut,
  browserLocalPersistence,
  setPersistence,
  GoogleAuthProvider,
  GithubAuthProvider
} from 'firebase/auth';
import { ref, get, set, update, onValue } from 'firebase/database';
import { auth, googleProvider, githubProvider, database } from '@/lib/firebase';
import type { UserProfile } from '@/types/user';

// Generate DiceBear avatar URL
function getDiceBearAvatar(seed: string): string {
  return `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent&size=256`;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithGitHub: () => Promise<void>;
  signOut: () => Promise<void>;
  updateUsername: (newUsername: string) => Promise<boolean>;
  updateAvatar: (avatarUrl: string) => Promise<boolean>;
  isUsernameAvailable: (username: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Generate a unique username from display name
function generateUsername(displayName: string | null, uid: string): string {
  if (displayName) {
    const base = displayName.toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${base}_${uid.slice(0, 6)}`;
  }
  return `user_${uid.slice(0, 8)}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch or create user profile
  const fetchOrCreateProfile = useCallback(async (firebaseUser: User): Promise<UserProfile | null> => {
    try {
      const profileRef = ref(database, `users/${firebaseUser.uid}/profile`);
      const snapshot = await get(profileRef);
      
      if (snapshot.exists()) {
        const existingProfile = snapshot.val() as UserProfile;
        setProfile(existingProfile);
        return existingProfile;
      }

      // Create new profile - use OAuth photo if available, otherwise DiceBear
      const provider = firebaseUser.providerData[0]?.providerId === 'github.com' ? 'github' : 'google';
      const generatedUsername = generateUsername(firebaseUser.displayName, firebaseUser.uid);
      const oauthPhotoUrl = firebaseUser.photoURL;
      const newProfile: UserProfile = {
        uid: firebaseUser.uid,
        username: generatedUsername,
        displayName: firebaseUser.displayName || 'Anonymous',
        email: firebaseUser.email,
        avatarUrl: oauthPhotoUrl || getDiceBearAvatar(firebaseUser.uid),
        provider,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      await set(profileRef, newProfile);
      
      // Also store username mapping for uniqueness check
      const usernameRef = ref(database, `usernames/${newProfile.username}`);
      await set(usernameRef, firebaseUser.uid);

      setProfile(newProfile);
      return newProfile;
    } catch (error) {
      console.error('Error fetching/creating profile:', error);
      return null;
    }
  }, []);

  // Listen for auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (firebaseUser) {
        await fetchOrCreateProfile(firebaseUser);
      } else {
        setProfile(null);
      }
      
      setLoading(false);
    });

    return () => unsubscribe();
  }, [fetchOrCreateProfile]);

  // Sign in with Google - using popup with proper COOP handling
  const signInWithGoogle = useCallback(async () => {
    try {
      await setPersistence(auth, browserLocalPersistence);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account'
      });
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      // Ignore popup closed errors
      if (error.code === 'auth/popup-closed-by-user') return;
      console.error('Google sign-in error:', error);
      throw error;
    }
  }, []);

  // Sign in with GitHub - using popup with proper COOP handling
  const signInWithGitHub = useCallback(async () => {
    try {
      await setPersistence(auth, browserLocalPersistence);
      const provider = new GithubAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      // Ignore popup closed errors
      if (error.code === 'auth/popup-closed-by-user') return;
      console.error('GitHub sign-in error:', error);
      throw error;
    }
  }, []);

  // Sign out
  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth);
      setProfile(null);
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    }
  }, []);

  // Check username availability
  const isUsernameAvailable = useCallback(async (username: string): Promise<boolean> => {
    if (!username || username.length < 3) return false;
    
    try {
      const usernameRef = ref(database, `usernames/${username.toLowerCase()}`);
      const snapshot = await get(usernameRef);
      
      // Available if doesn't exist or belongs to current user
      if (!snapshot.exists()) return true;
      return snapshot.val() === user?.uid;
    } catch (error) {
      console.error('Error checking username:', error);
      return false;
    }
  }, [user]);

  // Update username
  const updateUsername = useCallback(async (newUsername: string): Promise<boolean> => {
    if (!user || !profile) return false;
    
    const normalizedUsername = newUsername.toLowerCase().replace(/[^a-z0-9_]/g, '');
    
    if (!(await isUsernameAvailable(normalizedUsername))) {
      return false;
    }

    try {
      // Remove old username mapping
      const oldUsernameRef = ref(database, `usernames/${profile.username}`);
      await set(oldUsernameRef, null);

      // Add new username mapping
      const newUsernameRef = ref(database, `usernames/${normalizedUsername}`);
      await set(newUsernameRef, user.uid);

      // Update profile
      const profileRef = ref(database, `users/${user.uid}/profile`);
      await update(profileRef, {
        username: normalizedUsername,
        updatedAt: Date.now()
      });

      setProfile(prev => prev ? { ...prev, username: normalizedUsername, updatedAt: Date.now() } : null);
      return true;
    } catch (error) {
      console.error('Error updating username:', error);
      return false;
    }
  }, [user, profile, isUsernameAvailable]);

  // Update avatar
  const updateAvatar = useCallback(async (avatarUrl: string): Promise<boolean> => {
    if (!user || !profile) return false;

    try {
      const profileRef = ref(database, `users/${user.uid}/profile`);
      await update(profileRef, {
        avatarUrl,
        updatedAt: Date.now()
      });

      setProfile(prev => prev ? { ...prev, avatarUrl, updatedAt: Date.now() } : null);
      return true;
    } catch (error) {
      console.error('Error updating avatar:', error);
      return false;
    }
  }, [user, profile]);

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      loading,
      signInWithGoogle,
      signInWithGitHub,
      signOut,
      updateUsername,
      updateAvatar,
      isUsernameAvailable
    }}>
      {children}
    </AuthContext.Provider>
  );
}
