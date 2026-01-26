import { useState, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { copyToClipboardSilent } from '@/lib/export';

interface MessageActionsProps {
  content: string;
  onRetry?: () => void;
  showRetry?: boolean;
  className?: string;
  branchNavigator?: ReactNode;
}

export function MessageActions({ content, onRetry, showRetry = false, className, branchNavigator }: MessageActionsProps) {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = async () => {
    const success = await copyToClipboardSilent(content);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  return (
    <div className={cn(
      "flex items-center gap-1 mt-2 sm:mt-3 pt-2 sm:pt-3 flex-wrap",
      className
    )}>
      {/* Branch navigator - at the start */}
      {branchNavigator && (
        <div className="mr-auto flex-shrink-0">
          {branchNavigator}
        </div>
      )}
      
      {/* Copy button */}
      <button
        onClick={handleCopy}
        className={cn(
          "flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg",
          "text-[11px] sm:text-xs font-medium",
          "transition-all duration-200 touch-manipulation",
          copied 
            ? "bg-accent/50 text-accent-foreground" 
            : "text-muted-foreground hover:text-secondary-foreground hover:bg-accent/50 active:bg-accent/50"
        )}
      >
        {copied ? (
          <>
            <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" strokeWidth={2.25} />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" strokeWidth={2.25} />
            <span>Copy</span>
          </>
        )}
      </button>
      
      {/* Retry button */}
      {showRetry && onRetry && (
        <button
          onClick={onRetry}
          className={cn(
            "flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg",
            "text-[11px] sm:text-[12px] font-medium",
            "text-muted-foreground hover:text-secondary-foreground hover:bg-accent/50 active:bg-accent/50",
            "transition-all duration-200 touch-manipulation"
          )}
        >
          <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" strokeWidth={2.25} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
