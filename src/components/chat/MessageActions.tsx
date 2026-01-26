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
      "flex items-center gap-1 mt-3 pt-3",
      className
    )}>
      {/* Branch navigator - at the start */}
      {branchNavigator && (
        <div className="mr-auto">
          {branchNavigator}
        </div>
      )}
      
      {/* Copy button */}
      <button
        onClick={handleCopy}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg",
          "text-xs font-medium",
          "transition-all duration-200",
          copied 
            ? "bg-accent/50 text-accent-foreground" 
            : "text-muted-foreground hover:text-secondary-foreground hover:bg-accent/50"
        )}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5" strokeWidth={2.25} />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" strokeWidth={2.25} />
            <span>Copy</span>
          </>
        )}
      </button>
      
      {/* Retry button */}
      {showRetry && onRetry && (
        <button
          onClick={onRetry}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg",
            "text-[12px] font-medium",
            "text-muted-foreground hover:text-secondary-foreground hover:bg-accent/50",
            "transition-all duration-200"
          )}
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.25} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
