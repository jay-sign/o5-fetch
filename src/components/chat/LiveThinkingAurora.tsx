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
 * - Multiple color layers that blend and shift together
 * - Synchronized wave movement with shared timing
 * - Luminance pulses that sync with color flow
 * - Colors shift between teal → cyan → violet → emerald spectrum
 * 
 * ANIMATION SYNC:
 * - All animations share a base period (8s) or multiples thereof
 * - Phase offsets create wave-like cascading
 * - Opacity and scale pulse together for unified breathing
 * 
 * MODES:
 * - chat: Subtle silver/blue aurora with gentle movement
 * - research: Rich teal/cyan/violet aurora with dynamic flow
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
        {/* Multi-layer aurora mesh container */}
        <div className={cn(
          "aurora-container",
          isResearch ? "aurora-container--research" : "aurora-container--chat"
        )}>
          {/* Orb 1 - Primary color, large, slow drift */}
          <div className="aurora-orb aurora-orb-1" />
          
          {/* Orb 2 - Secondary color, counter-movement */}
          <div className="aurora-orb aurora-orb-2" />
          
          {/* Orb 3 - Tertiary color, wave motion */}
          <div className="aurora-orb aurora-orb-3" />
          
          {/* Orb 4 - Accent color, breathing */}
          <div className="aurora-orb aurora-orb-4" />
          
          {/* Central glow - synced luminance pulse */}
          <div className="aurora-glow" />
        </div>

        <style>{`
          /* ============================================
             AURORA LIVE THINKING - Synchronized Color Flow
             
             SYNC SYSTEM:
             - Base period: 8s (all animations are multiples)
             - Orb 1: 16s (2x base)
             - Orb 2: 12s (1.5x base)  
             - Orb 3: 24s (3x base)
             - Orb 4: 8s (1x base)
             - Glow: 4s (0.5x base)
             
             Phase offsets create wave cascade effect
             ============================================ */

          .aurora-container {
            position: absolute;
            inset: -20%;
            filter: blur(40px);
          }

          .aurora-orb {
            position: absolute;
            border-radius: 50%;
            will-change: transform, opacity;
          }

          .aurora-glow {
            position: absolute;
            width: 80%;
            height: 80%;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            border-radius: 50%;
            will-change: transform, opacity;
          }

          /* ============================================
             CHAT MODE - Subtle silver/slate aurora
             Elegant, understated, professional
             ============================================ */

          .aurora-container--chat .aurora-orb-1 {
            width: 70%;
            height: 80%;
            top: -10%;
            left: -10%;
            background: radial-gradient(
              ellipse at 40% 60%,
              hsla(210, 15%, 60%, 0.15) 0%,
              hsla(220, 12%, 50%, 0.08) 50%,
              transparent 80%
            );
            animation: aurora-drift-sync 16s ease-in-out infinite;
          }

          .aurora-container--chat .aurora-orb-2 {
            width: 60%;
            height: 70%;
            bottom: -10%;
            right: -5%;
            background: radial-gradient(
              ellipse at 60% 40%,
              hsla(200, 18%, 55%, 0.12) 0%,
              hsla(190, 15%, 45%, 0.06) 50%,
              transparent 80%
            );
            animation: aurora-counter-sync 12s ease-in-out infinite;
            animation-delay: -2s;
          }

          .aurora-container--chat .aurora-orb-3 {
            width: 50%;
            height: 60%;
            top: 30%;
            right: 10%;
            background: radial-gradient(
              circle at center,
              hsla(230, 20%, 58%, 0.10) 0%,
              hsla(240, 15%, 48%, 0.05) 50%,
              transparent 70%
            );
            animation: aurora-wave-sync 24s ease-in-out infinite;
            animation-delay: -4s;
          }

          .aurora-container--chat .aurora-orb-4 {
            width: 45%;
            height: 50%;
            bottom: 20%;
            left: 15%;
            background: radial-gradient(
              circle at center,
              hsla(195, 15%, 52%, 0.08) 0%,
              hsla(205, 12%, 45%, 0.04) 50%,
              transparent 70%
            );
            animation: aurora-breathe-sync 8s ease-in-out infinite;
            animation-delay: -6s;
          }

          .aurora-container--chat .aurora-glow {
            background: radial-gradient(
              ellipse at center,
              hsla(210, 10%, 60%, 0.06) 0%,
              hsla(220, 8%, 50%, 0.02) 50%,
              transparent 70%
            );
            animation: aurora-pulse-sync 4s ease-in-out infinite;
          }

          /* ============================================
             RESEARCH MODE - Rich teal/cyan/violet aurora
             Dynamic, energetic, multi-chromatic
             ============================================ */

          .aurora-container--research .aurora-orb-1 {
            width: 75%;
            height: 85%;
            top: -15%;
            left: -10%;
            background: radial-gradient(
              ellipse at 35% 65%,
              hsla(170, 55%, 50%, 0.22) 0%,
              hsla(175, 50%, 45%, 0.12) 40%,
              hsla(180, 45%, 40%, 0.05) 70%,
              transparent 90%
            );
            animation: aurora-drift-sync 16s ease-in-out infinite;
          }

          .aurora-container--research .aurora-orb-2 {
            width: 65%;
            height: 75%;
            bottom: -15%;
            right: -10%;
            background: radial-gradient(
              ellipse at 65% 35%,
              hsla(195, 60%, 55%, 0.20) 0%,
              hsla(200, 55%, 48%, 0.10) 40%,
              hsla(205, 50%, 42%, 0.04) 70%,
              transparent 90%
            );
            animation: aurora-counter-sync 12s ease-in-out infinite;
            animation-delay: -2s;
          }

          .aurora-container--research .aurora-orb-3 {
            width: 55%;
            height: 65%;
            top: 25%;
            right: 5%;
            background: radial-gradient(
              ellipse at 50% 50%,
              hsla(260, 45%, 55%, 0.16) 0%,
              hsla(270, 40%, 48%, 0.08) 45%,
              hsla(280, 35%, 42%, 0.03) 75%,
              transparent 90%
            );
            animation: aurora-wave-sync 24s ease-in-out infinite;
            animation-delay: -4s;
          }

          .aurora-container--research .aurora-orb-4 {
            width: 50%;
            height: 55%;
            bottom: 15%;
            left: 10%;
            background: radial-gradient(
              circle at center,
              hsla(155, 50%, 48%, 0.14) 0%,
              hsla(160, 45%, 42%, 0.07) 45%,
              hsla(165, 40%, 38%, 0.02) 75%,
              transparent 90%
            );
            animation: aurora-breathe-sync 8s ease-in-out infinite;
            animation-delay: -6s;
          }

          .aurora-container--research .aurora-glow {
            background: radial-gradient(
              ellipse at center,
              hsla(185, 55%, 55%, 0.12) 0%,
              hsla(190, 50%, 48%, 0.06) 40%,
              hsla(195, 45%, 42%, 0.02) 70%,
              transparent 90%
            );
            animation: aurora-pulse-sync 4s ease-in-out infinite;
          }

          /* ============================================
             SYNCHRONIZED KEYFRAME ANIMATIONS
             All based on 8s period for perfect sync
             ============================================ */

          /* Primary drift - 16s (2x base) - smooth diagonal flow */
          @keyframes aurora-drift-sync {
            0% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.8;
            }
            25% {
              transform: translate(8%, 12%) scale(1.08);
              opacity: 1;
            }
            50% {
              transform: translate(4%, 18%) scale(0.95);
              opacity: 0.85;
            }
            75% {
              transform: translate(-6%, 10%) scale(1.04);
              opacity: 0.95;
            }
            100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.8;
            }
          }

          /* Counter movement - 12s (1.5x base) - opposite flow */
          @keyframes aurora-counter-sync {
            0% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.75;
            }
            33% {
              transform: translate(-10%, -8%) scale(1.1);
              opacity: 0.95;
            }
            66% {
              transform: translate(6%, -14%) scale(0.92);
              opacity: 0.7;
            }
            100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.75;
            }
          }

          /* Wave motion - 24s (3x base) - flowing undulation */
          @keyframes aurora-wave-sync {
            0% {
              transform: translate(0%, 0%) scale(1) rotate(0deg);
              opacity: 0.7;
            }
            20% {
              transform: translate(-8%, 6%) scale(1.06) rotate(-2deg);
              opacity: 0.85;
            }
            40% {
              transform: translate(-12%, -4%) scale(0.96) rotate(-4deg);
              opacity: 0.75;
            }
            60% {
              transform: translate(4%, -10%) scale(1.08) rotate(2deg);
              opacity: 0.9;
            }
            80% {
              transform: translate(10%, 2%) scale(0.94) rotate(3deg);
              opacity: 0.72;
            }
            100% {
              transform: translate(0%, 0%) scale(1) rotate(0deg);
              opacity: 0.7;
            }
          }

          /* Breathing - 8s (1x base) - gentle pulsing */
          @keyframes aurora-breathe-sync {
            0% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.65;
            }
            50% {
              transform: translate(-4%, 5%) scale(1.12);
              opacity: 0.9;
            }
            100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.65;
            }
          }

          /* Central pulse - 4s (0.5x base) - luminance heartbeat */
          @keyframes aurora-pulse-sync {
            0% {
              transform: translate(-50%, -50%) scale(1);
              opacity: 0.6;
            }
            50% {
              transform: translate(-50%, -50%) scale(1.15);
              opacity: 1;
            }
            100% {
              transform: translate(-50%, -50%) scale(1);
              opacity: 0.6;
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
