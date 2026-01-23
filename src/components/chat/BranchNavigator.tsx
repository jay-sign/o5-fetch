import { ChevronLeft, ChevronRight, GitBranch } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BranchNavigatorProps {
  currentIndex: number;
  totalBranches: number;
  onNavigate: (index: number) => void;
  className?: string;
}

export function BranchNavigator({ 
  currentIndex, 
  totalBranches, 
  onNavigate,
  className 
}: BranchNavigatorProps) {
  if (totalBranches <= 1) return null;

  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex < totalBranches - 1;

  return (
    <div className={cn(
      "flex items-center gap-1 text-[12px]",
      className
    )}>
      <GitBranch className="w-3 h-3 text-foreground/30 mr-0.5" />
      
      <button
        onClick={() => canGoPrev && onNavigate(currentIndex - 1)}
        disabled={!canGoPrev}
        className={cn(
          "p-1 rounded transition-colors",
          canGoPrev 
            ? "text-foreground/50 hover:text-foreground/70 hover:bg-foreground/[0.05]" 
            : "text-foreground/20 cursor-not-allowed"
        )}
        aria-label="Previous version"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      
      <span className="text-foreground/40 min-w-[3ch] text-center font-medium">
        {currentIndex + 1}/{totalBranches}
      </span>
      
      <button
        onClick={() => canGoNext && onNavigate(currentIndex + 1)}
        disabled={!canGoNext}
        className={cn(
          "p-1 rounded transition-colors",
          canGoNext 
            ? "text-foreground/50 hover:text-foreground/70 hover:bg-foreground/[0.05]" 
            : "text-foreground/20 cursor-not-allowed"
        )}
        aria-label="Next version"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
