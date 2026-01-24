import { useState } from 'react';
import { LogIn, LogOut, User, Github, Loader2 } from 'lucide-react';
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
  const { user, profile, loading, signInWithGoogle, signInWithGitHub, signOut } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [showSignInMenu, setShowSignInMenu] = useState(false);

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
              "w-full flex items-center gap-3 rounded-xl transition-all duration-200",
              "bg-white/[0.03] hover:bg-white/[0.06]",
              "border border-white/[0.06] hover:border-white/[0.1]",
              isCollapsed ? "p-2 justify-center" : "px-3 py-2.5"
            )}
          >
            {profile.avatarUrl ? (
              <img 
                src={profile.avatarUrl} 
                alt={profile.displayName}
                className="w-7 h-7 rounded-full ring-1 ring-white/10"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center">
                <User className="w-4 h-4 text-primary" />
              </div>
            )}
            {!isCollapsed && (
              <div className="flex-1 text-left min-w-0">
                <p className="text-[13px] text-foreground/80 truncate font-medium">
                  {profile.displayName}
                </p>
                <p className="text-[10px] text-foreground/40 truncate">
                  @{profile.username}
                </p>
              </div>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          <div className="px-2 py-1.5">
            <p className="text-sm font-medium">{profile.displayName}</p>
            <p className="text-xs text-muted-foreground">@{profile.username}</p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">
            <LogOut className="w-4 h-4 mr-2" />
            Sign out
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
            "w-full flex items-center gap-2.5 rounded-xl transition-all duration-200",
            "bg-primary/10 hover:bg-primary/15",
            "border border-primary/20 hover:border-primary/30",
            "text-primary/80 hover:text-primary",
            isCollapsed ? "p-2.5 justify-center" : "px-3.5 py-2.5"
          )}
        >
          {isSigningIn ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LogIn className="w-4 h-4" strokeWidth={1.5} />
          )}
          {!isCollapsed && (
            <span className="text-[13px] font-medium">
              {isSigningIn ? 'Signing in...' : 'Sign in'}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuItem 
          onClick={handleGoogleSignIn}
          disabled={isSigningIn}
          className="gap-2.5 py-2.5"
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
          Continue with Google
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={handleGitHubSignIn}
          disabled={isSigningIn}
          className="gap-2.5 py-2.5"
        >
          <Github className="w-4 h-4" />
          Continue with GitHub
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
