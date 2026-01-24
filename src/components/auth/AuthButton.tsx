import { useState, useRef, useEffect } from 'react';
import { LogIn, LogOut, Github, Loader2, Check, X, Pencil } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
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

// Avatar styles with variety - pick based on seed hash for consistency
const AVATAR_STYLES = [
  'notionists',      // Clean, minimal illustrated faces
  'notionists-neutral', // Neutral expression variants
  'lorelei',         // Beautiful curved illustrations
  'lorelei-neutral', // Neutral lorelei variants
  'avataaars',       // Colorful cartoon style
  'personas',        // Modern illustrated personas
  'micah',           // Soft, friendly illustrations
  'adventurer',      // Adventure-style characters
  'adventurer-neutral', // Neutral adventure variants
  'big-ears',        // Cute big-eared characters
  'big-ears-neutral', // Neutral big ears
  'bottts',          // Friendly robot avatars
  'fun-emoji',       // Expressive emoji faces
];

// Solid background colors - vibrant and aesthetic
const AVATAR_COLORS = [
  'b6e3f4', // Soft sky blue
  'c0aede', // Lavender
  'ffd5dc', // Soft pink
  'd1d4f9', // Periwinkle
  'ffdfbf', // Peach
  'a3e4db', // Mint
  'ffeaa7', // Soft yellow
  'dfe6e9', // Light gray
  'fab1a0', // Coral
  'a29bfe', // Purple
  '81ecec', // Cyan
  'fdcb6e', // Amber
  '55efc4', // Emerald
  'ff7675', // Rose
  '74b9ff', // Blue
];

// Generate unique avatar based on seed - provides variety while being consistent
function getAvatarUrl(seed: string): string {
  // Hash the seed to get consistent but varied selection
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  const styleIndex = Math.abs(hash) % AVATAR_STYLES.length;
  const colorIndex = Math.abs(hash >> 4) % AVATAR_COLORS.length;
  
  const style = AVATAR_STYLES[styleIndex];
  const bgColor = AVATAR_COLORS[colorIndex];
  
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bgColor}&size=128`;
}

export function AuthButton({ isCollapsed = false }: AuthButtonProps) {
  const { user, profile, loading, signInWithGoogle, signInWithGitHub, signOut, updateUsername, isUsernameAvailable } = useAuth();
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

  // Fixed height for consistent layout (prevents layout shift)
  const containerClass = cn(
    "flex items-center gap-2.5 rounded-2xl",
    isCollapsed ? "p-1.5 justify-center h-10" : "px-2 py-1.5 h-11"
  );

  // Loading state - show skeleton
  if (loading) {
    return (
      <div className={cn(containerClass, "animate-pulse")}>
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
      <div className={containerClass}>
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
    const avatarUrl = getAvatarUrl(profile.uid);

    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            className={cn(
              "w-full flex items-center gap-2.5 rounded-2xl transition-all duration-200",
              "hover:bg-white/[0.04] active:scale-[0.98] select-none",
              isCollapsed ? "p-1.5 justify-center h-10" : "px-2 py-1.5 h-11"
            )}
          >
            <div className={cn(
              "rounded-full overflow-hidden flex-shrink-0 pointer-events-none",
              isCollapsed ? "w-7 h-7" : "w-8 h-8"
            )}>
              <img 
                src={avatarUrl} 
                alt=""
                className="w-full h-full"
                draggable={false}
              />
            </div>
            {!isCollapsed && (
              <div className="flex-1 text-left min-w-0 overflow-hidden pointer-events-none">
                <p className="text-[11px] text-foreground/60 truncate leading-tight font-medium">
                  {profile.displayName}
                </p>
                <p className="text-[10px] text-foreground/30 truncate leading-tight">
                  @{profile.username}
                </p>
              </div>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent 
          align="start" 
          side="top"
          sideOffset={8}
          className="w-64 bg-background border-border/40 rounded-2xl p-0 overflow-hidden shadow-xl"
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
                <p className="text-[14px] text-foreground/85 font-medium truncate">
                  {profile.displayName}
                </p>
                
                {isEditingUsername ? (
                  <div className="mt-2 space-y-2">
                    <div className="flex items-center gap-1.5 bg-black/30 rounded-xl px-3 py-1.5 border border-white/[0.04]">
                      <span className="text-[11px] text-foreground/30">@</span>
                      <input
                        ref={inputRef}
                        type="text"
                        value={newUsername}
                        onChange={(e) => setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                        onKeyDown={handleUsernameKeyDown}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 min-w-0 text-[12px] bg-transparent border-none outline-none text-foreground/70 placeholder:text-foreground/20"
                        placeholder="username"
                        maxLength={20}
                      />
                      <div className="w-4 h-4 flex items-center justify-center">
                        {usernameStatus === 'checking' && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-foreground/30" />
                        )}
                        {usernameStatus === 'available' && (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        {usernameStatus === 'taken' && (
                          <X className="w-3.5 h-3.5 text-rose-400/70" />
                        )}
                        {usernameStatus === 'invalid' && (
                          <span className="text-[9px] text-foreground/30">3+</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={(e) => { e.stopPropagation(); cancelEditingUsername(); }}
                        className="flex-1 px-3 py-1.5 text-[11px] text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.03] rounded-xl transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); saveUsername(); }}
                        disabled={usernameStatus !== 'available' || isSavingUsername}
                        className={cn(
                          "flex-1 px-3 py-1.5 text-[11px] rounded-xl transition-all",
                          usernameStatus === 'available'
                            ? "text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/15"
                            : "text-foreground/20 bg-white/[0.02]"
                        )}
                      >
                        {isSavingUsername ? '...' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[12px] text-foreground/35">@{profile.username}</span>
                    <button 
                      onClick={startEditingUsername}
                      className="p-1 rounded-lg hover:bg-accent transition-all"
                    >
                      <Pencil className="w-2.5 h-2.5 text-muted-foreground" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <DropdownMenuSeparator className="bg-border/30 m-0" />
          
          <div className="p-1.5">
            <DropdownMenuItem 
              onClick={handleSignOut} 
              className="text-muted-foreground hover:text-foreground focus:text-foreground focus:bg-accent gap-2.5 rounded-xl text-[12px] px-3 py-2"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
              Sign out
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  // Signed out state
  return (
    <DropdownMenu open={showSignInMenu} onOpenChange={setShowSignInMenu} modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isSigningIn}
          onPointerDown={(e) => e.stopPropagation()}
          className={cn(
            "w-full flex items-center gap-2.5 rounded-2xl transition-all duration-200",
            "text-foreground/40 hover:text-foreground/60 hover:bg-white/[0.03]",
            "active:scale-[0.98] select-none",
            isCollapsed ? "p-1.5 justify-center h-10" : "px-2 py-1.5 h-11"
          )}
        >
          {isSigningIn ? (
            <Loader2 className="w-4 h-4 animate-spin pointer-events-none" />
          ) : (
            <LogIn className="w-4 h-4 pointer-events-none" strokeWidth={1.5} />
          )}
          {!isCollapsed && (
            <span className="text-[12px] font-medium pointer-events-none">
              {isSigningIn ? 'Signing in...' : 'Sign in'}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="start" 
        side="top"
        sideOffset={8}
        className="w-52 bg-background border-border/40 rounded-2xl p-1.5 shadow-xl"
      >
        <DropdownMenuItem 
          onClick={handleGoogleSignIn}
          disabled={isSigningIn}
          className="gap-3 py-2.5 px-3 rounded-xl text-[12px] text-muted-foreground hover:text-foreground focus:bg-accent"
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
          className="gap-3 py-2.5 px-3 rounded-xl text-[12px] text-muted-foreground hover:text-foreground focus:bg-accent"
        >
          <Github className="w-4 h-4" />
          Continue with GitHub
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
