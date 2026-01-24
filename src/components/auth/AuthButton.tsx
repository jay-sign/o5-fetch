import { useState, useEffect, useRef } from 'react';
import { LogIn, LogOut, Check, X, Pencil, Loader2 } from 'lucide-react';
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

export function AuthButton({ isCollapsed = false }: AuthButtonProps) {
  const { user, profile, loading, signInWithGoogle, signInWithGitHub, signOut, updateUsername, isUsernameAvailable } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const checkTimeoutRef = useRef<NodeJS.Timeout>();

  // Check username availability with debounce
  useEffect(() => {
    if (!isEditingUsername || !newUsername || newUsername === profile?.username) {
      setUsernameStatus('idle');
      return;
    }

    if (newUsername.length < 3) {
      setUsernameStatus('idle');
      return;
    }

    setUsernameStatus('checking');
    
    if (checkTimeoutRef.current) {
      clearTimeout(checkTimeoutRef.current);
    }

    checkTimeoutRef.current = setTimeout(async () => {
      const available = await isUsernameAvailable(newUsername);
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
      setIsSigningIn(false);
    }
  };

  const handleGitHubSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithGitHub();
    } catch (error: any) {
      console.error('Sign in failed:', error);
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  const startEditUsername = () => {
    setNewUsername(profile?.username || '');
    setIsEditingUsername(true);
    setUsernameStatus('idle');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const cancelEditUsername = () => {
    setIsEditingUsername(false);
    setNewUsername('');
    setUsernameStatus('idle');
  };

  const saveUsername = async () => {
    if (usernameStatus !== 'available' || !newUsername) return;
    
    setIsSaving(true);
    const success = await updateUsername(newUsername);
    setIsSaving(false);
    
    if (success) {
      setIsEditingUsername(false);
      setNewUsername('');
    }
  };

  if (loading) {
    return (
      <div className={cn(
        "flex items-center justify-center py-3",
        isCollapsed ? "px-2" : "px-3"
      )}>
        <Loader2 className="w-4 h-4 animate-spin text-foreground/40" />
      </div>
    );
  }

  // Signed in state
  if (user && profile) {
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
              src={profile.avatarUrl || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${profile.uid}&backgroundColor=transparent&size=256`} 
              alt={profile.displayName}
              className={cn(
                "rounded-md bg-white/5",
                isCollapsed ? "w-7 h-7" : "w-8 h-8"
              )}
            />
            {!isCollapsed && (
              <div className="flex-1 text-left min-w-0">
                <p className="text-[12px] text-foreground/70 truncate leading-tight">
                  {profile.displayName}
                </p>
                <p className="text-[10px] text-foreground/40 truncate leading-tight">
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
          className="w-56 bg-[#1a1a1a] border-white/10"
        >
          <div className="px-3 py-2.5">
            <div className="flex items-center gap-2.5 mb-2">
              <img 
                src={profile.avatarUrl || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${profile.uid}&backgroundColor=transparent&size=256`}
                alt={profile.displayName}
                className="w-10 h-10 rounded-lg bg-white/5"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground/90 truncate">{profile.displayName}</p>
                <p className="text-[11px] text-foreground/50 truncate">{profile.email}</p>
              </div>
            </div>
            
            {/* Username editor */}
            <div className="mt-3 pt-3 border-t border-white/5">
              <label className="text-[10px] uppercase tracking-wider text-foreground/40 mb-1.5 block">
                Username
              </label>
              {isEditingUsername ? (
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-foreground/30 text-xs">@</span>
                    <input
                      ref={inputRef}
                      type="text"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                      className={cn(
                        "w-full pl-5 pr-2 py-1.5 text-xs rounded-md bg-white/5 border transition-colors",
                        usernameStatus === 'available' && "border-green-500/50",
                        usernameStatus === 'taken' && "border-red-500/50",
                        usernameStatus === 'checking' && "border-yellow-500/30",
                        usernameStatus === 'idle' && "border-white/10"
                      )}
                      placeholder="username"
                      maxLength={20}
                    />
                    {usernameStatus === 'checking' && (
                      <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 animate-spin text-foreground/40" />
                    )}
                  </div>
                  <button
                    onClick={saveUsername}
                    disabled={usernameStatus !== 'available' || isSaving}
                    className={cn(
                      "p-1.5 rounded-md transition-colors",
                      usernameStatus === 'available' 
                        ? "bg-green-500/20 text-green-400 hover:bg-green-500/30" 
                        : "bg-white/5 text-foreground/30"
                    )}
                  >
                    {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={cancelEditUsername}
                    className="p-1.5 rounded-md bg-white/5 text-foreground/50 hover:bg-white/10 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={startEditUsername}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-md bg-white/5 hover:bg-white/8 transition-colors group"
                >
                  <span className="text-xs text-foreground/70">@{profile.username}</span>
                  <Pencil className="w-3 h-3 text-foreground/30 group-hover:text-foreground/50 transition-colors" />
                </button>
              )}
              {usernameStatus === 'taken' && (
                <p className="text-[10px] text-red-400 mt-1">Username already taken</p>
              )}
              {usernameStatus === 'available' && (
                <p className="text-[10px] text-green-400 mt-1">Username available</p>
              )}
            </div>
          </div>
          
          <DropdownMenuSeparator className="bg-white/5" />
          
          <DropdownMenuItem 
            onClick={handleSignOut} 
            className="text-red-400 focus:text-red-400 focus:bg-red-500/10 mx-1 rounded-md"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  // Signed out state - minimal design
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          disabled={isSigningIn}
          className={cn(
            "w-full flex items-center gap-2 rounded-lg transition-all duration-200",
            "bg-white/[0.03] hover:bg-white/[0.06]",
            "text-foreground/60 hover:text-foreground/80",
            isCollapsed ? "p-2 justify-center" : "px-3 py-2"
          )}
        >
          {isSigningIn ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LogIn className="w-4 h-4" strokeWidth={1.5} />
          )}
          {!isCollapsed && (
            <span className="text-xs">
              {isSigningIn ? 'Signing in...' : 'Sign in'}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="start" 
        side="top"
        sideOffset={8}
        className="w-48 bg-[#1a1a1a] border-white/10"
      >
        <DropdownMenuItem 
          onClick={handleGoogleSignIn}
          disabled={isSigningIn}
          className="gap-2.5 py-2 mx-1 rounded-md"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          <span className="text-xs">Google</span>
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={handleGitHubSignIn}
          disabled={isSigningIn}
          className="gap-2.5 py-2 mx-1 rounded-md"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
          </svg>
          <span className="text-xs">GitHub</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
