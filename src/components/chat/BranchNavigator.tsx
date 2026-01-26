import { forwardRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BranchNavigatorProps {
  currentIndex: number;
  totalBranches: number;
  onNavigate: (index: number) => void;
  className?: string;
}

export const BranchNavigator = forwardRef<HTMLDivElement, BranchNavigatorProps>(
  function BranchNavigator({ 
    currentIndex, 
    totalBranches, 
    onNavigate,
    className 
  }, ref) {
    if (totalBranches <= 1) return null;

    const canGoPrev = currentIndex > 0;
    const canGoNext = currentIndex < totalBranches - 1;

    return (
      <div 
        ref={ref}
        className={cn(
          "flex items-center gap-0.5 sm:gap-1 text-[11px] sm:text-[12px] flex-shrink-0",
          className
        )}
      >
        <button
          onClick={() => canGoPrev && onNavigate(currentIndex - 1)}
          disabled={!canGoPrev}
          className={cn(
            "p-0.5 sm:p-1 rounded transition-colors touch-manipulation",
            canGoPrev 
              ? "text-muted-foreground hover:text-foreground hover:bg-accent active:bg-accent" 
              : "text-muted-foreground/40"
          )}
          aria-label="Previous version"
        >
          <ChevronLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={2.25} />
        </button>
        
        <span className="text-muted-foreground min-w-[3ch] text-center font-medium tabular-nums">
          {currentIndex + 1}/{totalBranches}
        </span>
        
        <button
          onClick={() => canGoNext && onNavigate(currentIndex + 1)}
          disabled={!canGoNext}
          className={cn(
            "p-0.5 sm:p-1 rounded transition-colors touch-manipulation",
            canGoNext 
              ? "text-muted-foreground hover:text-foreground hover:bg-accent active:bg-accent" 
              : "text-muted-foreground/40"
          )}
          aria-label="Next version"
        >
          <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={2.25} />
        </button>
      </div>
    );
  }
);
