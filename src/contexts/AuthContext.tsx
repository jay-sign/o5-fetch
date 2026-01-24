import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { 
  User, 
  onAuthStateChanged, 
  signInWithRedirect,
  signOut as firebaseSignOut,
  browserLocalPersistence,
  setPersistence,
  getRedirectResult,
  linkWithCredential,
  OAuthCredential,
  fetchSignInMethodsForEmail,
  AuthError
} from 'firebase/auth';
import { ref, get, set, update } from 'firebase/database';
import { auth, googleProvider, githubProvider, database } from '@/lib/firebase';
import type { UserProfile } from '@/types/user';
import { toast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithGitHub: () => Promise<void>;
  signOut: () => Promise<void>;
  updateUsername: (newUsername: string) => Promise<boolean>;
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

      // Create new profile
      const provider = firebaseUser.providerData[0]?.providerId === 'github.com' ? 'github' : 'google';
      const newProfile: UserProfile = {
        uid: firebaseUser.uid,
        username: generateUsername(firebaseUser.displayName, firebaseUser.uid),
        displayName: firebaseUser.displayName || 'Anonymous',
        email: firebaseUser.email,
        avatarUrl: firebaseUser.photoURL,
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
    } catch (error: any) {
      console.error('Error fetching/creating profile:', error);
      // Don't fail auth if profile creation fails - user is still signed in
      // Just create a local profile
      const provider = firebaseUser.providerData[0]?.providerId === 'github.com' ? 'github' : 'google';
      const localProfile: UserProfile = {
        uid: firebaseUser.uid,
        username: generateUsername(firebaseUser.displayName, firebaseUser.uid),
        displayName: firebaseUser.displayName || 'Anonymous',
        email: firebaseUser.email,
        avatarUrl: firebaseUser.photoURL,
        provider,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      setProfile(localProfile);
      return localProfile;
    }
  }, []);

  // Handle redirect result on mount
  useEffect(() => {
    const handleRedirectResult = async () => {
      try {
        const result = await getRedirectResult(auth);
        if (result) {
          // User successfully signed in via redirect
          toast({
            title: "Welcome!",
            description: `Signed in as ${result.user.displayName || result.user.email}`,
          });
        }
      } catch (error: any) {
        console.error('Redirect result error:', error);
        
        // Handle account exists with different credential
        if (error.code === 'auth/account-exists-with-different-credential') {
          const email = error.customData?.email;
          if (email) {
            try {
              const methods = await fetchSignInMethodsForEmail(auth, email);
              const providerName = methods.includes('google.com') ? 'Google' : 'another provider';
              toast({
                title: "Account exists",
                description: `An account with this email exists. Please sign in with ${providerName} first.`,
                variant: "destructive",
              });
            } catch {
              toast({
                title: "Sign-in failed",
                description: "An account with this email already exists with a different provider.",
                variant: "destructive",
              });
            }
          }
        }
      }
    };

    handleRedirectResult();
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

  // Sign in with Google (redirect-based for iframe compatibility)
  const signInWithGoogle = useCallback(async () => {
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithRedirect(auth, googleProvider);
    } catch (error: any) {
      console.error('Google sign-in error:', error);
      toast({
        title: "Sign-in failed",
        description: error.message || "Could not sign in with Google",
        variant: "destructive",
      });
      throw error;
    }
  }, []);

  // Sign in with GitHub (redirect-based for iframe compatibility)
  const signInWithGitHub = useCallback(async () => {
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithRedirect(auth, githubProvider);
    } catch (error: any) {
      console.error('GitHub sign-in error:', error);
      toast({
        title: "Sign-in failed",
        description: error.message || "Could not sign in with GitHub",
        variant: "destructive",
      });
      throw error;
    }
  }, []);

  // Sign out
  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth);
      setProfile(null);
      toast({
        title: "Signed out",
        description: "You have been signed out successfully.",
      });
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

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      loading,
      signInWithGoogle,
      signInWithGitHub,
      signOut,
      updateUsername,
      isUsernameAvailable
    }}>
      {children}
    </AuthContext.Provider>
  );
}
