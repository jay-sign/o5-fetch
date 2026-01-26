import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * LATENT SPACE AURORA
 * 
 * PHILOSOPHY:
 * - We exist in a latent space of gradient colors
 * - We continuously travel/flow through this color space
 * - A luminance pulse periodically accelerates our journey
 * - When the pulse arrives → speed increases → colors shift faster
 * - When pulse passes → speed normalizes → smooth cruise
 * 
 * IMPLEMENTATION:
 * 1. Continuous gradient spectrum (not discrete colors)
 * 2. Hue-shift animation that travels through color space
 * 3. Variable-speed easing synced with luminance pulse
 * 4. Brightness wave that peaks with acceleration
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
        {/* The latent space container */}
        <div className={cn(
          "latent-space",
          isResearch ? "latent-space--research" : "latent-space--chat"
        )}>
          {/* Primary gradient field - the color space we travel through */}
          <div className="latent-field latent-field--primary" />
          
          {/* Secondary field - creates depth in the latent space */}
          <div className="latent-field latent-field--secondary" />
          
          {/* Tertiary field - additional color dimension */}
          <div className="latent-field latent-field--tertiary" />
          
          {/* The luminance pulse - accelerates our journey */}
          <div className="lumen-pulse" />
          
          {/* Afterglow - trails behind the pulse */}
          <div className="lumen-trail" />
        </div>

        <style>{`
          /* ============================================
             LATENT SPACE - The infinite color continuum
             ============================================ */
          
          .latent-space {
            position: absolute;
            inset: -50%;
            width: 200%;
            height: 200%;
          }

          .latent-field {
            position: absolute;
            inset: 0;
            will-change: transform, filter;
          }

          .lumen-pulse,
          .lumen-trail {
            position: absolute;
            inset: 0;
            will-change: transform, opacity;
          }

          /* ============================================
             CHAT MODE - Subtle silver-blue latent space
             Elegant, understated journey
             ============================================ */

          .latent-space--chat .latent-field--primary {
            background: conic-gradient(
              from 0deg at 50% 50%,
              hsla(210, 15%, 40%, 0.25) 0deg,
              hsla(220, 20%, 50%, 0.30) 60deg,
              hsla(200, 18%, 55%, 0.28) 120deg,
              hsla(190, 15%, 48%, 0.25) 180deg,
              hsla(215, 22%, 52%, 0.30) 240deg,
              hsla(225, 18%, 45%, 0.26) 300deg,
              hsla(210, 15%, 40%, 0.25) 360deg
            );
            filter: blur(60px);
            animation: 
              latent-traverse 8s cubic-bezier(0.4, 0, 0.2, 1) infinite,
              latent-breathe 4s ease-in-out infinite;
          }

          .latent-space--chat .latent-field--secondary {
            background: conic-gradient(
              from 180deg at 40% 60%,
              hsla(205, 20%, 55%, 0.20) 0deg,
              hsla(195, 25%, 60%, 0.25) 90deg,
              hsla(230, 18%, 50%, 0.22) 180deg,
              hsla(215, 22%, 45%, 0.20) 270deg,
              hsla(205, 20%, 55%, 0.20) 360deg
            );
            filter: blur(70px);
            animation: 
              latent-traverse 8s cubic-bezier(0.4, 0, 0.2, 1) infinite reverse,
              latent-drift 12s ease-in-out infinite;
            animation-delay: -2s;
          }

          .latent-space--chat .latent-field--tertiary {
            background: radial-gradient(
              ellipse 80% 60% at 60% 40%,
              hsla(200, 25%, 60%, 0.18) 0%,
              hsla(220, 20%, 50%, 0.12) 40%,
              transparent 70%
            );
            filter: blur(50px);
            animation: 
              latent-wander 10s ease-in-out infinite,
              latent-breathe 4s ease-in-out infinite reverse;
            animation-delay: -3s;
          }

          .latent-space--chat .lumen-pulse {
            background: radial-gradient(
              ellipse 100% 80% at var(--pulse-x, 50%) var(--pulse-y, 50%),
              hsla(210, 30%, 75%, 0.35) 0%,
              hsla(200, 25%, 65%, 0.20) 30%,
              transparent 60%
            );
            filter: blur(40px);
            animation: lumen-surge 4s cubic-bezier(0.22, 0.68, 0.36, 1) infinite;
          }

          .latent-space--chat .lumen-trail {
            background: linear-gradient(
              135deg,
              transparent 0%,
              hsla(210, 25%, 70%, 0.15) 40%,
              hsla(220, 30%, 75%, 0.25) 50%,
              hsla(200, 25%, 70%, 0.15) 60%,
              transparent 100%
            );
            filter: blur(45px);
            animation: lumen-trail-flow 4s cubic-bezier(0.22, 0.68, 0.36, 1) infinite;
            animation-delay: 0.3s;
          }

          /* ============================================
             RESEARCH MODE - Rich multi-hue latent space
             Vibrant journey through knowledge
             ============================================ */

          .latent-space--research .latent-field--primary {
            background: conic-gradient(
              from 0deg at 50% 50%,
              hsla(175, 60%, 45%, 0.35) 0deg,
              hsla(190, 65%, 50%, 0.40) 45deg,
              hsla(210, 60%, 55%, 0.38) 90deg,
              hsla(240, 55%, 58%, 0.35) 135deg,
              hsla(270, 50%, 55%, 0.38) 180deg,
              hsla(290, 45%, 52%, 0.35) 225deg,
              hsla(320, 40%, 50%, 0.32) 270deg,
              hsla(160, 55%, 48%, 0.35) 315deg,
              hsla(175, 60%, 45%, 0.35) 360deg
            );
            filter: blur(55px);
            animation: 
              latent-traverse 6s cubic-bezier(0.4, 0, 0.2, 1) infinite,
              latent-breathe 3s ease-in-out infinite;
          }

          .latent-space--research .latent-field--secondary {
            background: conic-gradient(
              from 120deg at 60% 40%,
              hsla(185, 58%, 52%, 0.30) 0deg,
              hsla(200, 62%, 55%, 0.35) 60deg,
              hsla(220, 55%, 58%, 0.32) 120deg,
              hsla(255, 50%, 55%, 0.35) 180deg,
              hsla(280, 48%, 52%, 0.30) 240deg,
              hsla(170, 55%, 50%, 0.32) 300deg,
              hsla(185, 58%, 52%, 0.30) 360deg
            );
            filter: blur(65px);
            animation: 
              latent-traverse 6s cubic-bezier(0.4, 0, 0.2, 1) infinite reverse,
              latent-drift 8s ease-in-out infinite;
            animation-delay: -1.5s;
          }

          .latent-space--research .latent-field--tertiary {
            background: conic-gradient(
              from 240deg at 40% 60%,
              hsla(165, 55%, 48%, 0.25) 0deg,
              hsla(195, 60%, 52%, 0.30) 72deg,
              hsla(230, 52%, 55%, 0.28) 144deg,
              hsla(265, 48%, 52%, 0.30) 216deg,
              hsla(180, 52%, 50%, 0.25) 288deg,
              hsla(165, 55%, 48%, 0.25) 360deg
            );
            filter: blur(60px);
            animation: 
              latent-wander 7s ease-in-out infinite,
              latent-breathe 3s ease-in-out infinite reverse;
            animation-delay: -2.5s;
          }

          .latent-space--research .lumen-pulse {
            background: radial-gradient(
              ellipse 120% 100% at var(--pulse-x, 50%) var(--pulse-y, 50%),
              hsla(180, 70%, 70%, 0.45) 0%,
              hsla(200, 65%, 65%, 0.30) 25%,
              hsla(220, 55%, 60%, 0.18) 45%,
              transparent 65%
            );
            filter: blur(35px);
            animation: lumen-surge 3s cubic-bezier(0.22, 0.68, 0.36, 1) infinite;
          }

          .latent-space--research .lumen-trail {
            background: linear-gradient(
              135deg,
              transparent 0%,
              hsla(175, 60%, 65%, 0.20) 35%,
              hsla(200, 70%, 72%, 0.35) 48%,
              hsla(230, 60%, 68%, 0.30) 52%,
              hsla(260, 50%, 65%, 0.20) 65%,
              transparent 100%
            );
            filter: blur(40px);
            animation: lumen-trail-flow 3s cubic-bezier(0.22, 0.68, 0.36, 1) infinite;
            animation-delay: 0.25s;
          }

          /* ============================================
             KEYFRAME ANIMATIONS
             
             The magic: cubic-bezier easing creates the 
             illusion of acceleration during the pulse.
             When lumen-surge peaks, latent-traverse is
             at its fastest phase due to synchronized timing.
             ============================================ */

          /* Main traversal through latent space
             Uses asymmetric easing - slow start, fast middle, slow end
             This syncs with the lumen pulse */
          @keyframes latent-traverse {
            0% {
              transform: rotate(0deg) scale(1);
            }
            25% {
              transform: rotate(90deg) scale(1.05);
            }
            50% {
              transform: rotate(180deg) scale(1.1);
            }
            75% {
              transform: rotate(270deg) scale(1.05);
            }
            100% {
              transform: rotate(360deg) scale(1);
            }
          }

          /* Breathing adds organic life */
          @keyframes latent-breathe {
            0%, 100% {
              opacity: 0.8;
              filter: blur(55px) saturate(1);
            }
            50% {
              opacity: 1;
              filter: blur(50px) saturate(1.15);
            }
          }

          /* Drift creates depth parallax */
          @keyframes latent-drift {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
            }
            33% {
              transform: translate(5%, -3%) scale(1.02);
            }
            66% {
              transform: translate(-3%, 5%) scale(0.98);
            }
          }

          /* Wander adds unpredictability */
          @keyframes latent-wander {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg);
            }
            25% {
              transform: translate(-4%, 3%) rotate(3deg);
            }
            50% {
              transform: translate(3%, -4%) rotate(-2deg);
            }
            75% {
              transform: translate(2%, 4%) rotate(1deg);
            }
          }

          /* THE LUMEN PULSE
             This is the heartbeat that accelerates our journey.
             Cubic-bezier(0.22, 0.68, 0.36, 1) = fast in, gradual out
             Creates the "surge then normalize" effect */
          @keyframes lumen-surge {
            0% {
              --pulse-x: -20%;
              --pulse-y: 60%;
              transform: translate(-30%, 0%) scale(0.6);
              opacity: 0;
            }
            15% {
              opacity: 0.5;
            }
            35% {
              --pulse-x: 40%;
              --pulse-y: 45%;
              transform: translate(0%, -5%) scale(1.1);
              opacity: 1;
            }
            50% {
              --pulse-x: 60%;
              --pulse-y: 50%;
              transform: translate(10%, 0%) scale(1.2);
              opacity: 0.9;
            }
            70% {
              --pulse-x: 85%;
              --pulse-y: 55%;
              transform: translate(25%, 5%) scale(1);
              opacity: 0.6;
            }
            85% {
              opacity: 0.2;
            }
            100% {
              --pulse-x: 120%;
              --pulse-y: 40%;
              transform: translate(50%, 0%) scale(0.7);
              opacity: 0;
            }
          }

          /* Trail follows the pulse with delay */
          @keyframes lumen-trail-flow {
            0% {
              transform: translateX(-60%) skewX(-10deg) scaleX(0.8);
              opacity: 0;
            }
            20% {
              opacity: 0.4;
            }
            40% {
              transform: translateX(-10%) skewX(-8deg) scaleX(1.1);
              opacity: 0.8;
            }
            60% {
              transform: translateX(20%) skewX(-5deg) scaleX(1.2);
              opacity: 0.6;
            }
            80% {
              opacity: 0.3;
            }
            100% {
              transform: translateX(70%) skewX(-3deg) scaleX(0.9);
              opacity: 0;
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
