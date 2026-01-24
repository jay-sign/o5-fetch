import { useState, useRef, useEffect } from 'react';
import { LogIn, LogOut, User, Github, Loader2, Check, X, Edit2 } from 'lucide-react';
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

// Generate DiceBear avatar URL
function getDiceBearAvatar(seed: string): string {
  return `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent&size=256`;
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

  // Focus input when editing starts
  useEffect(() => {
    if (isEditingUsername && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditingUsername]);

  // Debounced username availability check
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
    
    if (checkTimeoutRef.current) {
      clearTimeout(checkTimeoutRef.current);
    }

    checkTimeoutRef.current = setTimeout(async () => {
      const available = await isUsernameAvailable(normalized);
      setUsernameStatus(available ? 'available' : 'taken');
    }, 400);

    return () => {
      if (checkTimeoutRef.current) {
        clearTimeout(checkTimeoutRef.current);
      }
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

  const startEditingUsername = () => {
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
    if (e.key === 'Enter' && usernameStatus === 'available') {
      saveUsername();
    } else if (e.key === 'Escape') {
      cancelEditingUsername();
    }
  };

  if (loading) {
    return (
      <div className={cn(
        "flex items-center justify-center py-2",
        isCollapsed ? "px-2" : "px-2"
      )}>
        <Loader2 className="w-4 h-4 animate-spin text-foreground/30" />
      </div>
    );
  }

  // Signed in state
  if (user && profile) {
    const avatarUrl = getDiceBearAvatar(profile.uid);

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(
              "w-full flex items-center gap-2.5 rounded-lg transition-all duration-200",
              "hover:bg-white/[0.04]",
              isCollapsed ? "p-1.5 justify-center" : "px-2 py-1.5"
            )}
          >
            <img 
              src={avatarUrl} 
              alt={profile.displayName}
              className={cn(
                "rounded-md bg-white/[0.03] flex-shrink-0",
                isCollapsed ? "w-7 h-7" : "w-8 h-8"
              )}
            />
            {!isCollapsed && (
              <div className="flex-1 text-left min-w-0">
                <p className="text-[12px] text-foreground/70 truncate">
                  {profile.displayName}
                </p>
                <p className="text-[10px] text-foreground/35 truncate">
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
          className="w-56 bg-[#1a1a1a] border-white/[0.08]"
        >
          {/* User info header */}
          <div className="px-3 py-2.5 flex items-center gap-2.5">
            <img 
              src={avatarUrl} 
              alt={profile.displayName}
              className="w-9 h-9 rounded-md bg-white/[0.03]"
            />
            <div className="flex-1 min-w-0">
              <p className="text-[13px] text-foreground/80 font-medium truncate">
                {profile.displayName}
              </p>
              {isEditingUsername ? (
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="text-[11px] text-foreground/40">@</span>
                  <input
                    ref={inputRef}
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    onKeyDown={handleUsernameKeyDown}
                    className="flex-1 min-w-0 text-[11px] bg-transparent border-none outline-none text-foreground/70 placeholder:text-foreground/30"
                    placeholder="username"
                    maxLength={20}
                  />
                  {usernameStatus === 'checking' && (
                    <Loader2 className="w-3 h-3 animate-spin text-foreground/40" />
                  )}
                  {usernameStatus === 'available' && (
                    <Check className="w-3 h-3 text-emerald-500" />
                  )}
                  {usernameStatus === 'taken' && (
                    <X className="w-3 h-3 text-red-400" />
                  )}
                </div>
              ) : (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditingUsername();
                  }}
                  className="flex items-center gap-1 group"
                >
                  <span className="text-[11px] text-foreground/40">@{profile.username}</span>
                  <Edit2 className="w-2.5 h-2.5 text-foreground/25 group-hover:text-foreground/50 transition-colors" />
                </button>
              )}
            </div>
          </div>

          {/* Username edit actions */}
          {isEditingUsername && (
            <div className="px-3 pb-2 flex items-center gap-1.5">
              <button
                onClick={cancelEditingUsername}
                className="flex-1 px-2 py-1 text-[11px] text-foreground/50 hover:text-foreground/70 hover:bg-white/[0.04] rounded transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveUsername}
                disabled={usernameStatus !== 'available' || isSavingUsername}
                className={cn(
                  "flex-1 px-2 py-1 text-[11px] rounded transition-colors",
                  usernameStatus === 'available'
                    ? "text-emerald-400 hover:bg-emerald-500/10"
                    : "text-foreground/30"
                )}
              >
                {isSavingUsername ? 'Saving...' : 'Save'}
              </button>
            </div>
          )}

          <DropdownMenuSeparator className="bg-white/[0.06]" />
          
          <DropdownMenuItem 
            onClick={handleSignOut} 
            className="text-foreground/50 hover:text-foreground/70 focus:text-foreground/70 focus:bg-white/[0.04] gap-2 mx-1 rounded"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span className="text-[12px]">Sign out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  // Signed out state
  return (
    <DropdownMenu open={showSignInMenu} onOpenChange={setShowSignInMenu}>
      <DropdownMenuTrigger asChild>
        <button
          disabled={isSigningIn}
          className={cn(
            "w-full flex items-center gap-2 rounded-lg transition-all duration-200",
            "hover:bg-white/[0.04]",
            "text-foreground/50 hover:text-foreground/70",
            isCollapsed ? "p-2 justify-center" : "px-2.5 py-2"
          )}
        >
          {isSigningIn ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LogIn className="w-4 h-4" strokeWidth={1.5} />
          )}
          {!isCollapsed && (
            <span className="text-[12px]">
              {isSigningIn ? 'Signing in...' : 'Sign in'}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="start" 
        side="top"
        sideOffset={8}
        className="w-52 bg-[#1a1a1a] border-white/[0.08]"
      >
        <DropdownMenuItem 
          onClick={handleGoogleSignIn}
          disabled={isSigningIn}
          className="gap-2.5 py-2.5 mx-1 rounded focus:bg-white/[0.04]"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="currentColor"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="currentColor"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="currentColor"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          <span className="text-[12px]">Continue with Google</span>
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={handleGitHubSignIn}
          disabled={isSigningIn}
          className="gap-2.5 py-2.5 mx-1 rounded focus:bg-white/[0.04]"
        >
          <Github className="w-4 h-4" />
          <span className="text-[12px]">Continue with GitHub</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
