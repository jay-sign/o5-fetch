import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface AuroraThinkingIndicatorProps {
  mode: ResponseMode;
  label?: string;
  className?: string;
}

/**
 * Beautiful aurora gradient indicator for thinking states.
 * Features flowing gradient waves that sync with a gentle pulse.
 * Replaces the pulsing dot with an elegant animated glow bar.
 */
export function AuroraThinkingIndicator({ 
  mode, 
  label,
  className 
}: AuroraThinkingIndicatorProps) {
  const isResearch = mode === 'research';
  const displayLabel = label || (isResearch ? 'Researching' : 'Thinking');

  return (
    <div className={cn("flex items-center gap-3", className)}>
      {/* Aurora glow bar */}
      <div className="aurora-indicator">
        <div className="aurora-bar" />
        <div className="aurora-shimmer" />
      </div>
      
      {/* Label with subtle gradient text */}
      <span className="aurora-label">
        {displayLabel}
      </span>

      <style>{`
        .aurora-indicator {
          position: relative;
          width: 24px;
          height: 4px;
          border-radius: 4px;
          overflow: hidden;
          flex-shrink: 0;
        }

        .aurora-bar {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          background: linear-gradient(
            90deg,
            hsl(200, 60%, 50%) 0%,
            hsl(250, 60%, 55%) 25%,
            hsl(280, 50%, 50%) 50%,
            hsl(320, 50%, 50%) 75%,
            hsl(200, 60%, 50%) 100%
          );
          background-size: 200% 100%;
          animation: aurora-flow 3s ease-in-out infinite;
        }

        .aurora-shimmer {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(255, 255, 255, 0.4) 50%,
            transparent 100%
          );
          background-size: 200% 100%;
          animation: aurora-shimmer 2s ease-in-out infinite;
        }

        .aurora-label {
          font-size: 12px;
          font-weight: 500;
          letter-spacing: 0.01em;
          background: linear-gradient(
            90deg,
            hsl(0, 0%, 75%) 0%,
            hsl(0, 0%, 65%) 50%,
            hsl(0, 0%, 75%) 100%
          );
          background-size: 200% 100%;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: aurora-text 4s ease-in-out infinite;
        }

        @keyframes aurora-flow {
          0%, 100% {
            background-position: 0% 50%;
            opacity: 0.7;
          }
          50% {
            background-position: 100% 50%;
            opacity: 1;
          }
        }

        @keyframes aurora-shimmer {
          0%, 100% {
            background-position: -200% 50%;
            opacity: 0;
          }
          50% {
            background-position: 200% 50%;
            opacity: 1;
          }
        }

        @keyframes aurora-text {
          0%, 100% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
        }
      `}</style>
    </div>
  );
}
