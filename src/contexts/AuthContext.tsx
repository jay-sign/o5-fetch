import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { 
  User, 
  onAuthStateChanged, 
  signInWithPopup,
  signOut as firebaseSignOut,
  browserLocalPersistence,
  setPersistence,
  GithubAuthProvider,
  linkWithCredential,
  OAuthCredential,
  fetchSignInMethodsForEmail,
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

  // In-memory pending credential for linking accounts when the same email exists on a different provider.
  // We keep this in-memory (not localStorage) to avoid persisting sensitive OAuth secrets.
  const pendingLinkRef = useRef<{
    email: string;
    credential: OAuthCredential;
  } | null>(null);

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

      if (String(error?.message || '').toLowerCase().includes('permission denied')) {
        toast({
          title: 'Database permission denied',
          description:
            'Your Realtime Database rules are blocking access. Ensure users can read/write users/{uid} where uid === auth.uid().',
          variant: 'destructive',
        });
      }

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

  // If we previously hit account-exists-with-different-credential and the user
  // successfully signs in with the existing provider, automatically link the pending credential.
  useEffect(() => {
    const maybeLinkPending = async () => {
      if (!user) return;
      const pending = pendingLinkRef.current;
      if (!pending) return;
      if (!user.email || user.email.toLowerCase() !== pending.email.toLowerCase()) return;

      try {
        await linkWithCredential(user, pending.credential);
        pendingLinkRef.current = null;
        toast({
          title: 'Accounts linked',
          description: 'You can now sign in with either provider.',
        });
      } catch (err) {
        console.error('Account linking failed:', err);
        // Keep pending credential in memory for this session; user can try again.
        toast({
          title: 'Could not link accounts',
          description: 'Please try signing in again, or use the provider you originally used.',
          variant: 'destructive',
        });
      }
    };

    void maybeLinkPending();
  }, [user]);

  // Listen for auth state changes with timeout fallback
  useEffect(() => {
    let authResolved = false;
    
    // Timeout fallback - if Firebase auth doesn't respond in 5 seconds, stop loading
    const timeoutId = setTimeout(() => {
      if (!authResolved) {
        console.warn('Firebase auth timeout - stopping loading state');
        setLoading(false);
      }
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      authResolved = true;
      clearTimeout(timeoutId);
      
      setUser(firebaseUser);
      
      if (firebaseUser) {
        await fetchOrCreateProfile(firebaseUser);
      } else {
        setProfile(null);
      }
      
      setLoading(false);
    }, (error) => {
      // Handle auth state error
      console.error('Auth state error:', error);
      authResolved = true;
      clearTimeout(timeoutId);
      setLoading(false);
    });

    return () => {
      clearTimeout(timeoutId);
      unsubscribe();
    };
  }, [fetchOrCreateProfile]);

  const showAuthErrorToast = useCallback((error: any) => {
    const code = error?.code as string | undefined;
    const message = error?.message as string | undefined;

    // Very common when Firebase "Authorized domains" is missing the current host.
    if (code === 'auth/unauthorized-domain') {
      toast({
        title: 'Unauthorized domain',
        description: `Add this domain to Firebase Auth Authorized domains: ${window.location.host}`,
        variant: 'destructive',
      });
      return;
    }

    // Often happens in embedded previews / strict browser popup policies.
    if (code === 'auth/popup-blocked') {
      toast({
        title: 'Popup blocked',
        description:
          'Your browser blocked the sign-in popup. Try allowing popups, or open the app in a new tab and sign in there.',
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: 'Sign-in failed',
      description: message || 'Could not sign in. Please try again.',
      variant: 'destructive',
    });
  }, []);

  // Sign in with Google (popup-based, keeps the "elegant" in-app experience)
  const signInWithGoogle = useCallback(async () => {
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      console.error('Google sign-in error:', error);

      if (error?.code === 'auth/account-exists-with-different-credential') {
        const email = error.customData?.email as string | undefined;
        if (email) {
          try {
            const methods = await fetchSignInMethodsForEmail(auth, email);
            const providerName = methods.includes('github.com') ? 'GitHub' : 'your original provider';
            toast({
              title: 'Account exists',
              description: `This email already has an account. Please sign in with ${providerName} to continue.`,
              variant: 'destructive',
            });
          } catch {
            toast({
              title: 'Account exists',
              description: 'This email already has an account with a different provider.',
              variant: 'destructive',
            });
          }
        }
      } else {
        showAuthErrorToast(error);
      }
      throw error;
    }
  }, [showAuthErrorToast]);

  // Sign in with GitHub (popup-based, keeps the "elegant" in-app experience)
  const signInWithGitHub = useCallback(async () => {
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithPopup(auth, githubProvider);
    } catch (error: any) {
      console.error('GitHub sign-in error:', error);

      if (error?.code === 'auth/account-exists-with-different-credential') {
        const email = error.customData?.email as string | undefined;

        // Capture the pending credential so we can auto-link after the user signs in with the existing provider.
        const pendingCredential = GithubAuthProvider.credentialFromError(error) as OAuthCredential | null;
        if (email && pendingCredential) {
          pendingLinkRef.current = { email, credential: pendingCredential };
        }

        if (email) {
          try {
            const methods = await fetchSignInMethodsForEmail(auth, email);
            const providerName = methods.includes('google.com') ? 'Google' : 'your original provider';
            toast({
              title: 'Account exists',
              description: `This email already has an account. Please sign in with ${providerName} to link GitHub.`,
              variant: 'destructive',
            });
          } catch {
            toast({
              title: 'Account exists',
              description: 'This email already has an account with a different provider.',
              variant: 'destructive',
            });
          }
        }
      } else {
        showAuthErrorToast(error);
      }
      throw error;
    }
  }, [showAuthErrorToast]);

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
