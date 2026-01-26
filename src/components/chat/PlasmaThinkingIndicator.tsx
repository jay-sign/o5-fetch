import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface PlasmaThinkingIndicatorProps {
  mode: ResponseMode;
  label: string;
  className?: string;
}

/**
 * Premium plasma thinking indicator
 * Luminance pulses with aurora gradients - the visual centerpiece
 */
export function PlasmaThinkingIndicator({ mode, label, className }: PlasmaThinkingIndicatorProps) {
  const isResearch = mode === 'research';
  
  return (
    <div className={cn("relative flex items-center gap-3", className)}>
      {/* Plasma orb container */}
      <div className="relative w-5 h-5 flex-shrink-0">
        {/* Outer glow ring - pulses outward */}
        <div 
          className={cn(
            "absolute inset-0 rounded-full",
            "animate-plasma-ring-pulse",
            isResearch 
              ? "bg-gradient-to-r from-emerald-500/40 via-teal-400/30 to-cyan-500/40"
              : "bg-gradient-to-r from-violet-500/40 via-indigo-400/30 to-blue-500/40"
          )}
          style={{ filter: 'blur(4px)' }}
        />
        
        {/* Secondary ring - counter-pulse */}
        <div 
          className={cn(
            "absolute inset-[2px] rounded-full",
            "animate-plasma-ring-counter",
            isResearch
              ? "bg-gradient-to-br from-teal-400/50 to-emerald-500/30"
              : "bg-gradient-to-br from-indigo-400/50 to-violet-500/30"
          )}
          style={{ filter: 'blur(2px)' }}
        />
        
        {/* Core orb - luminance pulse */}
        <div 
          className={cn(
            "absolute inset-[4px] rounded-full",
            "animate-plasma-core-pulse",
            isResearch
              ? "bg-gradient-radial from-emerald-300 via-teal-400 to-cyan-500"
              : "bg-gradient-radial from-violet-300 via-indigo-400 to-blue-500"
          )}
        />
        
        {/* Hot center - bright pulse */}
        <div 
          className={cn(
            "absolute inset-[6px] rounded-full",
            "animate-plasma-hot-center",
            "bg-white/80"
          )}
          style={{ filter: 'blur(1px)' }}
        />
      </div>

      {/* Animated gradient label */}
      <span 
        className={cn(
          "text-[13px] font-medium tracking-wide",
          "animate-plasma-text-shimmer bg-clip-text text-transparent",
          "bg-[length:200%_100%]",
          isResearch
            ? "bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300"
            : "bg-gradient-to-r from-violet-300 via-indigo-200 to-blue-300"
        )}
      >
        {label}
      </span>

      {/* Trailing plasma particles */}
      <div className="relative flex items-center gap-1 ml-1">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={cn(
              "w-1 h-1 rounded-full",
              "animate-plasma-particle",
              isResearch
                ? "bg-gradient-to-r from-emerald-400 to-teal-400"
                : "bg-gradient-to-r from-violet-400 to-indigo-400"
            )}
            style={{
              animationDelay: `${i * 200}ms`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
