import { cn } from '@/lib/utils';

interface AuroraThinkingIndicatorProps {
  className?: string;
  size?: 'sm' | 'md';
}

/**
 * Aurora thinking indicator - flowing gradient waves synced with luminance pulse.
 * Replaces the old pulsing dot with an elegant, animated aurora bar.
 * 
 * The gradient flows horizontally with colors that shift and breathe,
 * creating a mesmerizing "thinking" effect without being distracting.
 */
export function AuroraThinkingIndicator({ className, size = 'md' }: AuroraThinkingIndicatorProps) {
  const sizeClasses = size === 'sm' 
    ? 'h-[3px] w-16 rounded-full' 
    : 'h-1 w-20 rounded-full';

  return (
    <div 
      className={cn(
        "aurora-thinking-indicator relative overflow-hidden",
        sizeClasses,
        className
      )}
      aria-label="Thinking"
    >
      {/* Base glow layer */}
      <div className="aurora-glow absolute inset-0" />
      
      {/* Flowing gradient layer */}
      <div className="aurora-flow absolute inset-0" />
      
      {/* Luminance pulse overlay */}
      <div className="aurora-pulse absolute inset-0" />

      <style>{`
        .aurora-thinking-indicator {
          background: hsl(0 0% 15%);
        }

        .aurora-glow {
          background: linear-gradient(
            90deg,
            hsl(280 60% 65% / 0.4) 0%,
            hsl(200 80% 60% / 0.5) 25%,
            hsl(160 70% 55% / 0.5) 50%,
            hsl(200 80% 60% / 0.5) 75%,
            hsl(280 60% 65% / 0.4) 100%
          );
          filter: blur(2px);
          animation: aurora-glow-pulse 2s ease-in-out infinite;
        }

        .aurora-flow {
          background: linear-gradient(
            90deg,
            transparent 0%,
            hsl(280 70% 70% / 0.8) 10%,
            hsl(220 80% 70% / 0.9) 30%,
            hsl(180 75% 65% / 1) 50%,
            hsl(220 80% 70% / 0.9) 70%,
            hsl(280 70% 70% / 0.8) 90%,
            transparent 100%
          );
          background-size: 200% 100%;
          animation: aurora-wave 2.5s ease-in-out infinite;
        }

        .aurora-pulse {
          background: linear-gradient(
            90deg,
            transparent 0%,
            hsl(0 0% 100% / 0.15) 50%,
            transparent 100%
          );
          background-size: 200% 100%;
          animation: aurora-shimmer 1.5s ease-in-out infinite;
        }

        @keyframes aurora-glow-pulse {
          0%, 100% {
            opacity: 0.6;
            transform: scaleY(1);
          }
          50% {
            opacity: 1;
            transform: scaleY(1.2);
          }
        }

        @keyframes aurora-wave {
          0% {
            background-position: 200% 0;
          }
          100% {
            background-position: -200% 0;
          }
        }

        @keyframes aurora-shimmer {
          0% {
            background-position: 200% 0;
            opacity: 0;
          }
          50% {
            opacity: 1;
          }
          100% {
            background-position: -200% 0;
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
