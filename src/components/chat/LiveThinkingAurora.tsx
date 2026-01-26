import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * DESIGN PHILOSOPHY:
 * 
 * "Thinking is in a continuous latent space of gradient colors"
 * 
 * The component is a WINDOW into an infinite, flowing gradient space.
 * The gradient space itself flows THROUGH our design continuously.
 * 
 * A luminous pulse periodically propagates through, ACCELERATING
 * the journey through the gradient space, then returning to normal.
 * 
 * IMPLEMENTATION:
 * 1. Infinite gradient canvas (much larger than viewport)
 * 2. Continuous flow animation (the space moving through)
 * 3. Luminous pulse that accelerates + brightens the flow
 * 4. Everything synced to create unified rhythm
 */
export const LiveThinkingAurora = memo(forwardRef<HTMLDivElement, LiveThinkingAuroraProps>(
  function LiveThinkingAurora({ mode, isActive = true, className }, ref) {
    const isResearch = mode === 'research';
    
    return (
      <div 
        ref={ref}
        className={cn(
          "absolute inset-0 overflow-hidden pointer-events-none",
          "transition-opacity duration-500 ease-out",
          isActive ? "opacity-100" : "opacity-0",
          className
        )}
        aria-hidden="true"
      >
        {/* The infinite gradient canvas */}
        <div className={cn(
          "gradient-cosmos",
          isResearch ? "gradient-cosmos--research" : "gradient-cosmos--chat"
        )}>
          {/* Primary flowing gradient layer */}
          <div className="cosmos-flow cosmos-flow-primary" />
          
          {/* Secondary offset layer for depth */}
          <div className="cosmos-flow cosmos-flow-secondary" />
          
          {/* Tertiary layer for color richness */}
          <div className="cosmos-flow cosmos-flow-tertiary" />
          
          {/* The luminous pulse - accelerates the perceived flow */}
          <div className="lume-pulse" />
          
          {/* Ambient glow that breathes with the pulse */}
          <div className="ambient-breath" />
        </div>

        <style>{`
          /* ============================================
             THE GRADIENT COSMOS
             An infinite space of flowing colors
             ============================================ */
          
          .gradient-cosmos {
            position: absolute;
            inset: -100%;
            width: 300%;
            height: 300%;
          }

          .cosmos-flow {
            position: absolute;
            inset: 0;
            will-change: transform;
          }

          .lume-pulse {
            position: absolute;
            inset: -50%;
            width: 200%;
            height: 200%;
            will-change: transform, opacity;
          }

          .ambient-breath {
            position: absolute;
            inset: 0;
            will-change: opacity;
          }

          /* ============================================
             CHAT MODE - Subtle silver/blue cosmos
             Elegant, understated, continuous flow
             ============================================ */

          .gradient-cosmos--chat .cosmos-flow-primary {
            background: linear-gradient(
              135deg,
              hsla(220, 25%, 18%, 0.9) 0%,
              hsla(210, 30%, 25%, 0.85) 15%,
              hsla(200, 28%, 30%, 0.8) 30%,
              hsla(215, 32%, 35%, 0.75) 45%,
              hsla(225, 28%, 28%, 0.8) 60%,
              hsla(205, 25%, 22%, 0.85) 75%,
              hsla(195, 30%, 26%, 0.8) 90%,
              hsla(220, 25%, 18%, 0.9) 100%
            );
            background-size: 200% 200%;
            filter: blur(60px);
            animation: cosmos-drift 12s ease-in-out infinite;
          }

          .gradient-cosmos--chat .cosmos-flow-secondary {
            background: linear-gradient(
              -45deg,
              hsla(195, 22%, 20%, 0.7) 0%,
              hsla(205, 28%, 28%, 0.65) 20%,
              hsla(230, 25%, 32%, 0.6) 40%,
              hsla(215, 30%, 26%, 0.65) 60%,
              hsla(190, 25%, 24%, 0.7) 80%,
              hsla(195, 22%, 20%, 0.7) 100%
            );
            background-size: 200% 200%;
            filter: blur(80px);
            animation: cosmos-drift 12s ease-in-out infinite;
            animation-delay: -4s;
          }

          .gradient-cosmos--chat .cosmos-flow-tertiary {
            background: linear-gradient(
              90deg,
              hsla(200, 20%, 22%, 0.5) 0%,
              hsla(210, 25%, 30%, 0.45) 25%,
              hsla(220, 22%, 28%, 0.5) 50%,
              hsla(205, 28%, 25%, 0.45) 75%,
              hsla(200, 20%, 22%, 0.5) 100%
            );
            background-size: 200% 200%;
            filter: blur(70px);
            animation: cosmos-drift 12s ease-in-out infinite;
            animation-delay: -8s;
          }

          .gradient-cosmos--chat .lume-pulse {
            background: radial-gradient(
              ellipse 60% 40% at 50% 50%,
              hsla(210, 40%, 70%, 0.35) 0%,
              hsla(200, 35%, 60%, 0.2) 30%,
              hsla(215, 30%, 50%, 0.1) 60%,
              transparent 100%
            );
            filter: blur(40px);
            animation: lume-propagate 4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }

          .gradient-cosmos--chat .ambient-breath {
            background: radial-gradient(
              ellipse 80% 60% at 50% 50%,
              hsla(210, 30%, 50%, 0.15) 0%,
              transparent 70%
            );
            filter: blur(50px);
            animation: ambient-sync 4s ease-in-out infinite;
          }

          /* ============================================
             RESEARCH MODE - Rich multi-color cosmos
             Teal → Cyan → Blue → Violet → Emerald
             ============================================ */

          .gradient-cosmos--research .cosmos-flow-primary {
            background: linear-gradient(
              135deg,
              hsla(165, 45%, 25%, 0.9) 0%,
              hsla(175, 50%, 32%, 0.85) 12%,
              hsla(185, 55%, 38%, 0.8) 24%,
              hsla(200, 50%, 42%, 0.75) 36%,
              hsla(220, 48%, 45%, 0.7) 48%,
              hsla(255, 45%, 42%, 0.75) 60%,
              hsla(280, 40%, 38%, 0.8) 72%,
              hsla(160, 45%, 32%, 0.85) 84%,
              hsla(165, 45%, 25%, 0.9) 100%
            );
            background-size: 200% 200%;
            filter: blur(55px);
            animation: cosmos-drift 8s ease-in-out infinite;
          }

          .gradient-cosmos--research .cosmos-flow-secondary {
            background: linear-gradient(
              -45deg,
              hsla(180, 50%, 28%, 0.75) 0%,
              hsla(195, 55%, 35%, 0.7) 16%,
              hsla(210, 52%, 40%, 0.65) 32%,
              hsla(240, 48%, 42%, 0.6) 48%,
              hsla(270, 45%, 38%, 0.65) 64%,
              hsla(155, 48%, 32%, 0.7) 80%,
              hsla(180, 50%, 28%, 0.75) 100%
            );
            background-size: 200% 200%;
            filter: blur(70px);
            animation: cosmos-drift 8s ease-in-out infinite;
            animation-delay: -2.67s;
          }

          .gradient-cosmos--research .cosmos-flow-tertiary {
            background: linear-gradient(
              90deg,
              hsla(170, 48%, 30%, 0.6) 0%,
              hsla(190, 52%, 38%, 0.55) 20%,
              hsla(215, 50%, 42%, 0.5) 40%,
              hsla(250, 45%, 40%, 0.55) 60%,
              hsla(145, 50%, 35%, 0.6) 80%,
              hsla(170, 48%, 30%, 0.6) 100%
            );
            background-size: 200% 200%;
            filter: blur(65px);
            animation: cosmos-drift 8s ease-in-out infinite;
            animation-delay: -5.33s;
          }

          .gradient-cosmos--research .lume-pulse {
            background: radial-gradient(
              ellipse 70% 50% at 50% 50%,
              hsla(180, 60%, 65%, 0.45) 0%,
              hsla(195, 55%, 55%, 0.3) 25%,
              hsla(210, 50%, 50%, 0.15) 50%,
              transparent 100%
            );
            filter: blur(35px);
            animation: lume-propagate 3s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }

          .gradient-cosmos--research .ambient-breath {
            background: radial-gradient(
              ellipse 90% 70% at 50% 50%,
              hsla(180, 50%, 55%, 0.2) 0%,
              hsla(200, 45%, 45%, 0.1) 40%,
              transparent 70%
            );
            filter: blur(45px);
            animation: ambient-sync 3s ease-in-out infinite;
          }

          /* ============================================
             KEYFRAME ANIMATIONS
             
             The key insight: cosmos-drift is the continuous
             journey through gradient space. lume-propagate
             creates acceleration moments.
             ============================================ */

          /* The continuous flow through gradient space */
          @keyframes cosmos-drift {
            0% {
              background-position: 0% 0%;
              transform: translate(0%, 0%) rotate(0deg);
            }
            25% {
              background-position: 50% 25%;
              transform: translate(2%, -1%) rotate(0.5deg);
            }
            50% {
              background-position: 100% 50%;
              transform: translate(0%, 0%) rotate(0deg);
            }
            75% {
              background-position: 50% 75%;
              transform: translate(-2%, 1%) rotate(-0.5deg);
            }
            100% {
              background-position: 0% 100%;
              transform: translate(0%, 0%) rotate(0deg);
            }
          }

          /* The luminous pulse - accelerates through the space
             Builds up → bursts → dissipates → rests */
          @keyframes lume-propagate {
            0% {
              transform: scale(0.6) translateX(-30%);
              opacity: 0;
            }
            /* Pulse enters, accelerating */
            15% {
              transform: scale(0.85) translateX(-10%);
              opacity: 0.6;
            }
            /* Peak intensity - maximum acceleration */
            35% {
              transform: scale(1.15) translateX(10%);
              opacity: 1;
            }
            /* Pulse passes through */
            55% {
              transform: scale(1.0) translateX(25%);
              opacity: 0.7;
            }
            /* Dissipating */
            75% {
              transform: scale(0.8) translateX(40%);
              opacity: 0.3;
            }
            /* Rest period - normal flow */
            100% {
              transform: scale(0.6) translateX(50%);
              opacity: 0;
            }
          }

          /* Ambient breath syncs with the pulse */
          @keyframes ambient-sync {
            0% {
              opacity: 0.4;
              transform: scale(0.95);
            }
            /* Brightens with the pulse */
            35% {
              opacity: 1;
              transform: scale(1.05);
            }
            /* Returns to normal */
            70% {
              opacity: 0.5;
              transform: scale(0.98);
            }
            100% {
              opacity: 0.4;
              transform: scale(0.95);
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
