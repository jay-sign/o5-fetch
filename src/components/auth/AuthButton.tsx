import { useState, useRef, useEffect, forwardRef } from 'react';
import { LogIn, LogOut, Github, Loader2, Check, X, Pencil, Dices, RotateCcw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface AuthButtonProps {
  isCollapsed?: boolean;
}

// Curated diverse avatar styles - best looking from DiceBear
const AVATAR_STYLES = [
  'notionists',        // Clean illustrated faces
  'lorelei',           // Beautiful artistic portraits
  'avataaars',         // Colorful cartoon characters
  'micah',             // Soft friendly illustrations
  'adventurer',        // Adventure-style characters
  'big-ears',          // Cute big-eared characters
  'bottts',            // Friendly colorful robots
  'fun-emoji',         // Expressive emoji faces
  'personas',          // Modern illustrated personas
  'open-peeps',        // Hand-drawn illustrations
  'pixel-art',         // Retro pixel art style
  'croodles',          // Hand-drawn doodle characters
  'dylan',             // Cute illustrated characters
  'glass',             // Modern glassmorphism style
  'identicon',         // Unique geometric patterns
  'rings',             // Abstract colorful rings
  'initials',          // Letter-based avatars
  'shapes',            // Geometric shape patterns
  'thumbs',            // Thumbs up characters
];

// Rich diverse background colors - aesthetic palette
const AVATAR_COLORS = [
  // Pastels
  'b6e3f4', 'c0aede', 'ffd5dc', 'd1d4f9', 'ffdfbf', 'a3e4db',
  // Warm tones
  'ffeaa7', 'fab1a0', 'ff7675', 'e17055', 'fdcb6e', 'f8b500',
  // Cool tones  
  'a29bfe', '81ecec', '74b9ff', '55efc4', '00cec9', '6c5ce7',
  // Unique
  'fd79a8', 'e84393', '00b894', '0984e3', 'b2bec3', '636e72',
];

// Generate DiceBear avatar URL with style and seed
function getDiceBearAvatar(seed: string, style?: string): string {
  // If no style specified, pick one based on seed hash
  if (!style) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = ((hash << 5) - hash) + seed.charCodeAt(i);
      hash = hash & hash;
    }
    style = AVATAR_STYLES[Math.abs(hash) % AVATAR_STYLES.length];
  }
  
  // Pick background color based on different hash
  let colorHash = 0;
  for (let i = 0; i < seed.length; i++) {
    colorHash = ((colorHash << 7) - colorHash) + seed.charCodeAt(i) * (i + 1);
    colorHash = colorHash & colorHash;
  }
  const bgColor = AVATAR_COLORS[Math.abs(colorHash) % AVATAR_COLORS.length];
  
  // Add extra randomization parameters for more variety
  const radius = [0, 10, 20, 50][Math.abs(colorHash >> 4) % 4];
  
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bgColor}&size=128&radius=${radius}`;
}

// Forwardable button for Radix DropdownMenu asChild
const TriggerButton = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { isCollapsed: boolean; isSigningIn?: boolean; user?: boolean; avatarUrl?: string; profile?: any }>(
  ({ isCollapsed, isSigningIn, user, avatarUrl, profile, ...props }, ref) => {
    // Signed in state
    if (user && profile) {
      return (
        <button
          ref={ref}
          {...props}
          className={cn(
            "w-full flex items-center gap-2.5 rounded-2xl transition-colors duration-200",
            "hover:bg-accent",
            isCollapsed ? "p-1.5 justify-center h-10" : "px-2 py-1.5 h-11"
          )}
        >
          <div className={cn(
            "rounded-full overflow-hidden flex-shrink-0",
            isCollapsed ? "w-7 h-7" : "w-8 h-8"
          )}>
            <img 
              src={avatarUrl} 
              alt=""
              className="w-full h-full"
            />
          </div>
          {!isCollapsed && (
            <div className="flex-1 text-left min-w-0 overflow-hidden">
              <p className="text-sm text-foreground truncate leading-tight font-medium">
                {profile.displayName}
              </p>
              <p className="text-xs text-muted-foreground truncate leading-tight">
                @{profile.username}
              </p>
            </div>
          )}
        </button>
      );
    }
    
    // Signed out state
    return (
      <button
        ref={ref}
        {...props}
        disabled={isSigningIn}
        className={cn(
          "w-full flex items-center gap-2.5 rounded-2xl transition-colors duration-200",
          "text-muted-foreground hover:text-foreground hover:bg-accent",
          isCollapsed ? "p-1.5 justify-center h-10" : "px-2 py-1.5 h-11"
        )}
      >
        {isSigningIn ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <LogIn className="w-4 h-4" strokeWidth={2.25} />
        )}
        {!isCollapsed && (
          <span className="text-sm font-medium">
            {isSigningIn ? 'Signing in...' : 'Sign in'}
          </span>
        )}
      </button>
    );
  }
);
TriggerButton.displayName = 'TriggerButton';

export const AuthButton = forwardRef<HTMLDivElement, AuthButtonProps>(
  function AuthButton({ isCollapsed = false }, ref) {
  // Using ref in wrapper divs to satisfy forwardRef requirements
  const { user, profile, loading, signInWithGoogle, signInWithGitHub, signOut, updateUsername, updateAvatar, isUsernameAvailable } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [showSignInMenu, setShowSignInMenu] = useState(false);
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const checkTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (isEditingUsername && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditingUsername]);

  useEffect(() => {
    if (!isEditingUsername || !newUsername) {
      setUsernameStatus('idle');
      return;
    }

    const normalized = newUsername.toLowerCase().replace(/[^a-z0-9_]/g, '');
    
    if (normalized.length < 3) {
      setUsernameStatus('invalid');
      return;
    }

    if (normalized === profile?.username) {
      setUsernameStatus('idle');
      return;
    }

    setUsernameStatus('checking');
    
    if (checkTimeoutRef.current) clearTimeout(checkTimeoutRef.current);

    checkTimeoutRef.current = setTimeout(async () => {
      const available = await isUsernameAvailable(normalized);
      setUsernameStatus(available ? 'available' : 'taken');
    }, 400);

    return () => {
      if (checkTimeoutRef.current) clearTimeout(checkTimeoutRef.current);
    };
  }, [newUsername, isEditingUsername, isUsernameAvailable, profile?.username]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      console.error('Sign in failed:', error);
    } finally {
      setIsSigningIn(false);
      setShowSignInMenu(false);
    }
  };

  const handleGitHubSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithGitHub();
    } catch (error: any) {
      console.error('Sign in failed:', error);
    } finally {
      setIsSigningIn(false);
      setShowSignInMenu(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  const startEditingUsername = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setNewUsername(profile?.username || '');
    setIsEditingUsername(true);
    setUsernameStatus('idle');
  };

  const cancelEditingUsername = () => {
    setIsEditingUsername(false);
    setNewUsername('');
    setUsernameStatus('idle');
  };

  const saveUsername = async () => {
    if (usernameStatus !== 'available' && newUsername !== profile?.username) return;
    
    setIsSavingUsername(true);
    try {
      const success = await updateUsername(newUsername);
      if (success) {
        setIsEditingUsername(false);
        setNewUsername('');
      }
    } finally {
      setIsSavingUsername(false);
    }
  };

  const handleUsernameKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Enter' && usernameStatus === 'available') {
      saveUsername();
    } else if (e.key === 'Escape') {
      cancelEditingUsername();
    }
  };

  // Shuffle to a new random avatar
  const shuffleAvatar = async () => {
    if (!profile) return;
    
    // Generate new random seed
    const randomSeed = `${profile.uid}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const randomStyle = AVATAR_STYLES[Math.floor(Math.random() * AVATAR_STYLES.length)];
    const newAvatarUrl = getDiceBearAvatar(randomSeed, randomStyle);
    
    await updateAvatar(newAvatarUrl);
  };

  // Reset to OAuth profile picture
  const resetToOAuthAvatar = async () => {
    if (!user || !profile) return;
    
    const oauthPhotoUrl = user.photoURL;
    if (!oauthPhotoUrl) {
      // Fall back to default DiceBear based on uid
      const diceBearUrl = getDiceBearAvatar(profile.uid);
      await updateAvatar(diceBearUrl);
      return;
    }
    
    await updateAvatar(oauthPhotoUrl);
  };

  // Fixed height for consistent layout (prevents layout shift)
  const containerClass = cn(
    "flex items-center gap-2.5 rounded-2xl",
    isCollapsed ? "p-1.5 justify-center h-10" : "px-2 py-1.5 h-11"
  );

  // Loading state - show skeleton
  if (loading) {
    return (
      <div ref={ref} className={cn(containerClass, "animate-pulse")}>
        {/* Avatar skeleton */}
        <div className={cn(
          "rounded-full bg-foreground/[0.08] flex-shrink-0",
          isCollapsed ? "w-7 h-7" : "w-8 h-8"
        )} />
        {!isCollapsed && (
          <div className="flex-1 space-y-1.5 overflow-hidden">
            {/* Name skeleton */}
            <div className="h-3 w-24 rounded bg-foreground/[0.08]" />
            {/* Username skeleton */}
            <div className="h-2.5 w-16 rounded bg-foreground/[0.05]" />
          </div>
        )}
      </div>
    );
  }

  // User exists but profile still loading
  if (user && !profile) {
    return (
      <div ref={ref} className={containerClass}>
        {/* Show placeholder avatar with loader */}
        <div className={cn(
          "rounded-full bg-foreground/[0.06] flex-shrink-0 flex items-center justify-center",
          isCollapsed ? "w-7 h-7" : "w-8 h-8"
        )}>
          <Loader2 className="w-3.5 h-3.5 animate-spin text-foreground/30" />
        </div>
        {!isCollapsed && (
          <div className="flex-1 space-y-1.5 overflow-hidden animate-pulse">
            <div className="h-3 w-20 rounded bg-foreground/[0.08]" />
            <div className="h-2.5 w-14 rounded bg-foreground/[0.05]" />
          </div>
        )}
      </div>
    );
  }

  // Signed in state
  if (user && profile) {
    // Use the profile's avatarUrl (OAuth photo or custom)
    const avatarUrl = profile.avatarUrl || getDiceBearAvatar(profile.uid);
    return (
      <div ref={ref}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <TriggerButton 
            isCollapsed={isCollapsed} 
            user={!!user} 
            avatarUrl={avatarUrl} 
            profile={profile}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent 
          align="start" 
          side="top"
          sideOffset={8}
          className="w-64 bg-popover border-border rounded-2xl p-0 overflow-hidden shadow-xl"
        >
          {/* User header - clean, no gradients */}
          <div className="p-4">
            <div className="flex items-start gap-3">
              <div className="rounded-full overflow-hidden flex-shrink-0 w-12 h-12">
                <img 
                  src={avatarUrl} 
                  alt=""
                  className="w-full h-full"
                />
              </div>
              <div className="flex-1 min-w-0 pt-1">
                <p className="text-base text-foreground font-medium truncate">
                  {profile.displayName}
                </p>
                
                {isEditingUsername ? (
                  <div className="mt-2 space-y-2">
                    <div className="flex items-center gap-1.5 bg-input rounded-xl px-3 py-1.5 border border-border">
                      <span className="text-xs text-muted-foreground">@</span>
                      <input
                        ref={inputRef}
                        type="text"
                        value={newUsername}
                        onChange={(e) => setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                        onKeyDown={handleUsernameKeyDown}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 min-w-0 text-sm bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground"
                        placeholder="username"
                        maxLength={20}
                      />
                      <div className="w-4 h-4 flex items-center justify-center">
                        {usernameStatus === 'checking' && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                        )}
                        {usernameStatus === 'available' && (
                          <Check className="w-3.5 h-3.5 text-accent-foreground" />
                        )}
                        {usernameStatus === 'taken' && (
                          <X className="w-3.5 h-3.5 text-destructive" />
                        )}
                        {usernameStatus === 'invalid' && (
                          <span className="text-[9px] text-muted-foreground">3+</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={(e) => { e.stopPropagation(); cancelEditingUsername(); }}
                        className="flex-1 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); saveUsername(); }}
                        disabled={usernameStatus !== 'available' || isSavingUsername}
                        className={cn(
                          "flex-1 px-3 py-1.5 text-xs rounded-xl transition-all",
                          usernameStatus === 'available'
                            ? "text-accent-foreground bg-accent/50 hover:bg-accent/70"
                            : "text-muted-foreground bg-muted/30"
                        )}
                      >
                        {isSavingUsername ? '...' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-sm text-muted-foreground">@{profile.username}</span>
                    <button 
                      onClick={startEditingUsername}
                      className="p-1 rounded-lg hover:bg-accent transition-all"
                    >
                      <Pencil className="w-2.5 h-2.5 text-muted-foreground hover:text-foreground" strokeWidth={2.25} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <DropdownMenuSeparator className="bg-border/30 m-0" />
          
          <div className="p-1.5 space-y-0.5">
            <DropdownMenuItem 
              onClick={(e) => { e.preventDefault(); shuffleAvatar(); }}
              onSelect={(e) => e.preventDefault()}
              className="text-secondary-foreground hover:text-foreground focus:text-foreground focus:bg-accent gap-2.5 rounded-xl text-sm px-3 py-2.5"
            >
              <Dices className="w-4 h-4" strokeWidth={2.25} />
              Randomize avatar
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={resetToOAuthAvatar}
              className="text-secondary-foreground hover:text-foreground focus:text-foreground focus:bg-accent gap-2.5 rounded-xl text-sm px-3 py-2.5"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={2.25} />
              Reset to profile picture
            </DropdownMenuItem>
            
            <DropdownMenuSeparator className="bg-border my-1" />
            
            <DropdownMenuItem 
              onClick={handleSignOut} 
              className="text-secondary-foreground hover:text-foreground focus:text-foreground focus:bg-accent gap-2.5 rounded-xl text-sm px-3 py-2.5"
            >
              <LogOut className="w-4 h-4" strokeWidth={2.25} />
              Sign out
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
      </div>
    );
  }

  // Signed out state
  return (
    <div ref={ref}>
    <DropdownMenu open={showSignInMenu} onOpenChange={setShowSignInMenu}>
      <DropdownMenuTrigger asChild>
        <TriggerButton 
          isCollapsed={isCollapsed} 
          isSigningIn={isSigningIn}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="start" 
        side="top"
        sideOffset={8}
        className="w-52 bg-popover border-border rounded-2xl p-1.5 shadow-xl"
      >
        <DropdownMenuItem 
          onClick={handleGoogleSignIn}
          disabled={isSigningIn}
          className="gap-3 py-2.5 px-3 rounded-xl text-sm text-secondary-foreground hover:text-foreground focus:bg-accent"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continue with Google
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={handleGitHubSignIn}
          disabled={isSigningIn}
          className="gap-3 py-2.5 px-3 rounded-xl text-sm text-secondary-foreground hover:text-foreground focus:bg-accent"
        >
          <Github className="w-4 h-4" />
          Continue with GitHub
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    </div>
  );
});

AuthButton.displayName = 'AuthButton';
