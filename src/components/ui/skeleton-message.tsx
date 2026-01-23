import { cn } from '@/lib/utils';

interface SkeletonMessageProps {
  className?: string;
  variant?: 'user' | 'assistant';
}

/**
 * Loading skeleton for message bubbles.
 * Provides visual feedback while content is loading.
 */
export function SkeletonMessage({ className, variant = 'assistant' }: SkeletonMessageProps) {
  if (variant === 'user') {
    return (
      <div className={cn("flex justify-end animate-in fade-in duration-300", className)}>
        <div className="max-w-[60%] space-y-2">
          <div className="h-10 rounded-2xl skeleton" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex justify-start animate-in fade-in duration-300", className)}>
      <div className="w-full max-w-2xl space-y-3 p-5">
        {/* Thinking indicator */}
        <div className="flex items-center gap-2">
          <div className="w-20 h-4 rounded skeleton" />
        </div>
        
        {/* Content lines */}
        <div className="space-y-2">
          <div className="w-full h-4 rounded skeleton" />
          <div className="w-[85%] h-4 rounded skeleton" />
          <div className="w-[70%] h-4 rounded skeleton" />
        </div>
      </div>
    </div>
  );
}

/**
 * Loading skeleton for the artifact viewer panel.
 */
export function SkeletonArtifact({ className }: { className?: string }) {
  return (
    <div className={cn("p-8 space-y-6 animate-in fade-in duration-300", className)}>
      {/* Title */}
      <div className="w-48 h-8 rounded skeleton" />
      
      {/* Content paragraphs */}
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="w-full h-4 rounded skeleton" />
          <div className="w-[90%] h-4 rounded skeleton" />
          <div className="w-[75%] h-4 rounded skeleton" />
        </div>
        
        <div className="space-y-2">
          <div className="w-full h-4 rounded skeleton" />
          <div className="w-[85%] h-4 rounded skeleton" />
        </div>
        
        <div className="w-32 h-6 rounded skeleton" />
        
        <div className="space-y-2">
          <div className="w-full h-4 rounded skeleton" />
          <div className="w-[80%] h-4 rounded skeleton" />
          <div className="w-[65%] h-4 rounded skeleton" />
        </div>
      </div>
    </div>
  );
}

/**
 * Loading skeleton for source cards.
 */
export function SkeletonSource({ className }: { className?: string }) {
  return (
    <div className={cn(
      "flex items-start gap-3 p-4 rounded-xl",
      "bg-white/[0.02] border border-white/[0.04]",
      "animate-in fade-in duration-300",
      className
    )}>
      <div className="w-10 h-10 rounded-lg skeleton flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="w-[70%] h-4 rounded skeleton" />
        <div className="w-24 h-3 rounded skeleton" />
      </div>
    </div>
  );
}
