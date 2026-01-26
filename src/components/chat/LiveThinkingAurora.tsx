import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * Flowing aurora gradient animation for live thinking states.
 * 
 * DESIGN PHILOSOPHY:
 * - Asymmetric wave movement creates organic, non-repetitive feel
 * - Multiple layers at different speeds for depth
 * - Luminance pulse syncs with overall flow
 * - Colors shift subtly between teal/cyan/violet spectrum
 * 
 * MODES:
 * - chat: Subtle neutral tones with gentle movement
 * - research: Richer teal/cyan aurora with more dynamic flow
 */
export const LiveThinkingAurora = memo(forwardRef<HTMLDivElement, LiveThinkingAuroraProps>(
  function LiveThinkingAurora({ mode, isActive = true, className }, ref) {
    const isResearch = mode === 'research';
    
    return (
      <div 
        ref={ref}
        className={cn(
          "absolute inset-0 overflow-hidden pointer-events-none",
          "transition-opacity duration-700 ease-out",
          isActive ? "opacity-100" : "opacity-0",
          className
        )}
        aria-hidden="true"
      >
        {/* Base luminance layer - breathing effect */}
        <div className="aurora-luminance" />
        
        {/* Aurora wave layers - asymmetric movement */}
        <div className={cn(
          "aurora-wave aurora-wave-1",
          isResearch && "aurora-wave-1--research"
        )} />
        <div className={cn(
          "aurora-wave aurora-wave-2",
          isResearch && "aurora-wave-2--research"
        )} />
        <div className={cn(
          "aurora-wave aurora-wave-3",
          isResearch && "aurora-wave-3--research"
        )} />
        
        {/* Accent shimmer - subtle highlight that flows */}
        <div className={cn(
          "aurora-shimmer",
          isResearch && "aurora-shimmer--research"
        )} />
        
        {/* Core glow - central luminance pulse */}
        <div className={cn(
          "aurora-core",
          isResearch && "aurora-core--research"
        )} />

        <style>{`
          /* ============================================
             AURORA LIVE THINKING - Flowing Gradient System
             
             ANIMATION TIMING (asymmetric for organic feel):
             - Wave 1: 12s (primary, slowest)
             - Wave 2: 9s (secondary, offset start)
             - Wave 3: 15s (tertiary, counter-movement)
             - Luminance: 4s (breathing pulse)
             - Shimmer: 8s (flowing highlight)
             - Core: 6s (central glow pulse)
             ============================================ */

          .aurora-luminance {
            position: absolute;
            inset: 0;
            background: radial-gradient(
              ellipse 120% 100% at 50% 100%,
              hsla(0, 0%, 50%, 0.04) 0%,
              transparent 60%
            );
            animation: aurora-breathe 4s ease-in-out infinite;
          }

          .aurora-wave {
            position: absolute;
            border-radius: 50%;
            filter: blur(40px);
            will-change: transform, opacity;
          }

          /* Wave 1 - Large, slow, primary movement */
          .aurora-wave-1 {
            width: 180%;
            height: 200%;
            top: -60%;
            left: -40%;
            background: radial-gradient(
              ellipse at 30% 70%,
              hsla(200, 15%, 45%, 0.12) 0%,
              hsla(210, 12%, 40%, 0.06) 40%,
              transparent 70%
            );
            animation: aurora-flow-1 12s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }

          .aurora-wave-1--research {
            background: radial-gradient(
              ellipse at 30% 70%,
              hsla(175, 45%, 45%, 0.16) 0%,
              hsla(185, 40%, 40%, 0.08) 40%,
              transparent 70%
            );
          }

          /* Wave 2 - Medium, offset timing, counter-drift */
          .aurora-wave-2 {
            width: 140%;
            height: 160%;
            bottom: -40%;
            right: -30%;
            background: radial-gradient(
              ellipse at 70% 30%,
              hsla(220, 12%, 50%, 0.10) 0%,
              hsla(230, 10%, 45%, 0.05) 50%,
              transparent 80%
            );
            animation: aurora-flow-2 9s cubic-bezier(0.4, 0, 0.2, 1) infinite;
            animation-delay: -3s;
          }

          .aurora-wave-2--research {
            background: radial-gradient(
              ellipse at 70% 30%,
              hsla(190, 50%, 50%, 0.14) 0%,
              hsla(200, 45%, 45%, 0.07) 50%,
              transparent 80%
            );
          }

          /* Wave 3 - Smaller, faster, tertiary accent */
          .aurora-wave-3 {
            width: 100%;
            height: 120%;
            top: 20%;
            left: 20%;
            background: radial-gradient(
              circle at center,
              hsla(260, 15%, 50%, 0.08) 0%,
              hsla(270, 12%, 45%, 0.04) 50%,
              transparent 70%
            );
            animation: aurora-flow-3 15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
            animation-delay: -7s;
          }

          .aurora-wave-3--research {
            background: radial-gradient(
              circle at center,
              hsla(165, 40%, 50%, 0.10) 0%,
              hsla(170, 35%, 45%, 0.05) 50%,
              transparent 70%
            );
          }

          /* Shimmer - flowing highlight accent */
          .aurora-shimmer {
            position: absolute;
            inset: 0;
            background: linear-gradient(
              105deg,
              transparent 0%,
              transparent 35%,
              hsla(0, 0%, 60%, 0.04) 50%,
              transparent 65%,
              transparent 100%
            );
            animation: aurora-shimmer-flow 8s ease-in-out infinite;
          }

          .aurora-shimmer--research {
            background: linear-gradient(
              105deg,
              transparent 0%,
              transparent 35%,
              hsla(180, 50%, 60%, 0.06) 50%,
              transparent 65%,
              transparent 100%
            );
          }

          /* Core glow - central luminance */
          .aurora-core {
            position: absolute;
            width: 60%;
            height: 60%;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            border-radius: 50%;
            filter: blur(50px);
            background: radial-gradient(
              circle at center,
              hsla(0, 0%, 55%, 0.08) 0%,
              hsla(0, 0%, 50%, 0.03) 50%,
              transparent 70%
            );
            animation: aurora-core-pulse 6s ease-in-out infinite;
          }

          .aurora-core--research {
            background: radial-gradient(
              circle at center,
              hsla(175, 45%, 55%, 0.12) 0%,
              hsla(180, 40%, 50%, 0.04) 50%,
              transparent 70%
            );
          }

          /* ============================================
             KEYFRAME ANIMATIONS - Asymmetric Flow
             ============================================ */

          /* Breathing luminance pulse */
          @keyframes aurora-breathe {
            0%, 100% {
              opacity: 0.6;
              transform: scale(1);
            }
            50% {
              opacity: 1;
              transform: scale(1.02);
            }
          }

          /* Wave 1 - Primary drift (diagonal movement) */
          @keyframes aurora-flow-1 {
            0%, 100% {
              transform: translate(0, 0) scale(1) rotate(0deg);
              opacity: 0.7;
            }
            25% {
              transform: translate(8%, 5%) scale(1.05) rotate(2deg);
              opacity: 0.85;
            }
            50% {
              transform: translate(3%, 12%) scale(0.98) rotate(-1deg);
              opacity: 0.75;
            }
            75% {
              transform: translate(-5%, 8%) scale(1.02) rotate(1deg);
              opacity: 0.8;
            }
          }

          /* Wave 2 - Counter movement (opposite drift) */
          @keyframes aurora-flow-2 {
            0%, 100% {
              transform: translate(0, 0) scale(1);
              opacity: 0.6;
            }
            30% {
              transform: translate(-10%, -6%) scale(1.08);
              opacity: 0.75;
            }
            60% {
              transform: translate(6%, -10%) scale(0.95);
              opacity: 0.65;
            }
            85% {
              transform: translate(-4%, 4%) scale(1.03);
              opacity: 0.7;
            }
          }

          /* Wave 3 - Tertiary flow (circular drift) */
          @keyframes aurora-flow-3 {
            0%, 100% {
              transform: translate(0, 0) scale(1) rotate(0deg);
              opacity: 0.5;
            }
            33% {
              transform: translate(-8%, 6%) scale(1.1) rotate(-3deg);
              opacity: 0.65;
            }
            66% {
              transform: translate(10%, -8%) scale(0.92) rotate(2deg);
              opacity: 0.55;
            }
          }

          /* Shimmer flow - diagonal sweep */
          @keyframes aurora-shimmer-flow {
            0%, 100% {
              transform: translateX(-100%) skewX(-15deg);
              opacity: 0;
            }
            40% {
              transform: translateX(0%) skewX(-15deg);
              opacity: 1;
            }
            60% {
              transform: translateX(0%) skewX(-15deg);
              opacity: 1;
            }
            100% {
              transform: translateX(100%) skewX(-15deg);
              opacity: 0;
            }
          }

          /* Core pulse - breathing center glow */
          @keyframes aurora-core-pulse {
            0%, 100% {
              transform: translate(-50%, -50%) scale(1);
              opacity: 0.6;
            }
            50% {
              transform: translate(-50%, -50%) scale(1.15);
              opacity: 0.9;
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
