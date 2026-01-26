import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * Flowing aurora with synchronized luminance waves.
 * 
 * DESIGN PHILOSOPHY:
 * - Color ribbons that flow like northern lights
 * - Luminance wave travels through the aurora in sync
 * - Multiple color bands shift and blend dynamically
 * - Everything moves together in harmonic rhythm
 * 
 * STRUCTURE:
 * 1. Color ribbon layers (flow left-to-right, staggered)
 * 2. Luminance wave (travels across, synced with ribbons)
 * 3. Glow pulse (breathing central light)
 * 4. Shimmer accents (highlight peaks)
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
        <div className={cn(
          "aurora-stage",
          isResearch ? "aurora-stage--research" : "aurora-stage--chat"
        )}>
          {/* Color ribbon layers - flowing bands */}
          <div className="aurora-ribbon aurora-ribbon-1" />
          <div className="aurora-ribbon aurora-ribbon-2" />
          <div className="aurora-ribbon aurora-ribbon-3" />
          <div className="aurora-ribbon aurora-ribbon-4" />
          <div className="aurora-ribbon aurora-ribbon-5" />
          
          {/* Luminance wave - traveling brightness */}
          <div className="aurora-lume aurora-lume-1" />
          <div className="aurora-lume aurora-lume-2" />
          
          {/* Shimmer peaks - highlight accents */}
          <div className="aurora-shimmer" />
          
          {/* Central glow - breathing heart */}
          <div className="aurora-heart" />
        </div>

        <style>{`
          /* ============================================
             AURORA STAGE - Container and base setup
             ============================================ */
          
          .aurora-stage {
            position: absolute;
            inset: -30%;
            overflow: hidden;
          }

          .aurora-ribbon {
            position: absolute;
            width: 200%;
            height: 120%;
            will-change: transform, opacity;
          }

          .aurora-lume {
            position: absolute;
            inset: 0;
            will-change: transform, opacity;
          }

          .aurora-shimmer {
            position: absolute;
            inset: 0;
            will-change: transform, opacity;
          }

          .aurora-heart {
            position: absolute;
            width: 100%;
            height: 100%;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            will-change: transform, opacity;
          }

          /* ============================================
             CHAT MODE - Elegant silver/blue flow
             ============================================ */

          .aurora-stage--chat .aurora-ribbon-1 {
            top: -20%;
            left: -50%;
            background: linear-gradient(
              135deg,
              transparent 0%,
              hsla(210, 25%, 55%, 0.12) 20%,
              hsla(220, 30%, 60%, 0.18) 35%,
              hsla(230, 25%, 55%, 0.14) 50%,
              hsla(215, 20%, 50%, 0.10) 65%,
              transparent 85%
            );
            filter: blur(30px);
            animation: ribbon-flow 6s ease-in-out infinite;
          }

          .aurora-stage--chat .aurora-ribbon-2 {
            top: 10%;
            left: -60%;
            background: linear-gradient(
              125deg,
              transparent 0%,
              hsla(200, 30%, 58%, 0.10) 25%,
              hsla(190, 35%, 55%, 0.16) 40%,
              hsla(205, 28%, 52%, 0.12) 55%,
              transparent 80%
            );
            filter: blur(35px);
            animation: ribbon-flow 6s ease-in-out infinite;
            animation-delay: -1s;
          }

          .aurora-stage--chat .aurora-ribbon-3 {
            top: 30%;
            left: -55%;
            background: linear-gradient(
              145deg,
              transparent 0%,
              hsla(225, 22%, 52%, 0.08) 30%,
              hsla(235, 28%, 58%, 0.14) 45%,
              hsla(220, 25%, 54%, 0.10) 60%,
              transparent 85%
            );
            filter: blur(40px);
            animation: ribbon-flow 6s ease-in-out infinite;
            animation-delay: -2s;
          }

          .aurora-stage--chat .aurora-ribbon-4 {
            top: 50%;
            left: -50%;
            background: linear-gradient(
              130deg,
              transparent 0%,
              hsla(195, 28%, 56%, 0.09) 20%,
              hsla(185, 32%, 52%, 0.15) 40%,
              hsla(200, 26%, 50%, 0.11) 55%,
              transparent 80%
            );
            filter: blur(35px);
            animation: ribbon-flow 6s ease-in-out infinite;
            animation-delay: -3s;
          }

          .aurora-stage--chat .aurora-ribbon-5 {
            top: 70%;
            left: -55%;
            background: linear-gradient(
              140deg,
              transparent 0%,
              hsla(215, 24%, 54%, 0.07) 25%,
              hsla(210, 28%, 58%, 0.12) 42%,
              hsla(205, 22%, 52%, 0.08) 58%,
              transparent 82%
            );
            filter: blur(38px);
            animation: ribbon-flow 6s ease-in-out infinite;
            animation-delay: -4s;
          }

          .aurora-stage--chat .aurora-lume-1 {
            background: linear-gradient(
              90deg,
              transparent 0%,
              hsla(210, 20%, 70%, 0.08) 45%,
              hsla(200, 25%, 75%, 0.15) 50%,
              hsla(215, 20%, 70%, 0.08) 55%,
              transparent 100%
            );
            filter: blur(50px);
            animation: lume-wave 6s ease-in-out infinite;
          }

          .aurora-stage--chat .aurora-lume-2 {
            background: linear-gradient(
              90deg,
              transparent 0%,
              hsla(220, 22%, 65%, 0.06) 42%,
              hsla(230, 28%, 72%, 0.12) 50%,
              hsla(225, 22%, 65%, 0.06) 58%,
              transparent 100%
            );
            filter: blur(60px);
            animation: lume-wave 6s ease-in-out infinite;
            animation-delay: -3s;
          }

          .aurora-stage--chat .aurora-shimmer {
            background: linear-gradient(
              100deg,
              transparent 0%,
              transparent 40%,
              hsla(210, 30%, 80%, 0.06) 48%,
              hsla(200, 35%, 85%, 0.10) 50%,
              hsla(215, 30%, 80%, 0.06) 52%,
              transparent 60%,
              transparent 100%
            );
            filter: blur(25px);
            animation: shimmer-sweep 6s ease-in-out infinite;
            animation-delay: -0.5s;
          }

          .aurora-stage--chat .aurora-heart {
            background: radial-gradient(
              ellipse 80% 60% at 50% 50%,
              hsla(210, 25%, 65%, 0.10) 0%,
              hsla(220, 20%, 55%, 0.05) 40%,
              transparent 70%
            );
            filter: blur(45px);
            animation: heart-pulse 3s ease-in-out infinite;
          }

          /* ============================================
             RESEARCH MODE - Rich multi-color aurora
             Teal → Cyan → Blue → Violet → Emerald
             ============================================ */

          .aurora-stage--research .aurora-ribbon-1 {
            top: -25%;
            left: -50%;
            background: linear-gradient(
              135deg,
              transparent 0%,
              hsla(165, 55%, 45%, 0.18) 15%,
              hsla(175, 60%, 50%, 0.28) 28%,
              hsla(185, 58%, 48%, 0.24) 42%,
              hsla(195, 55%, 45%, 0.18) 55%,
              hsla(180, 50%, 42%, 0.12) 70%,
              transparent 88%
            );
            filter: blur(35px);
            animation: ribbon-flow 5s ease-in-out infinite;
          }

          .aurora-stage--research .aurora-ribbon-2 {
            top: 5%;
            left: -55%;
            background: linear-gradient(
              128deg,
              transparent 0%,
              hsla(190, 58%, 52%, 0.16) 18%,
              hsla(200, 62%, 55%, 0.26) 32%,
              hsla(210, 58%, 52%, 0.22) 45%,
              hsla(220, 55%, 48%, 0.16) 60%,
              hsla(205, 52%, 45%, 0.10) 75%,
              transparent 90%
            );
            filter: blur(38px);
            animation: ribbon-flow 5s ease-in-out infinite;
            animation-delay: -0.8s;
          }

          .aurora-stage--research .aurora-ribbon-3 {
            top: 25%;
            left: -52%;
            background: linear-gradient(
              142deg,
              transparent 0%,
              hsla(240, 48%, 55%, 0.14) 20%,
              hsla(260, 55%, 58%, 0.24) 35%,
              hsla(280, 50%, 55%, 0.20) 48%,
              hsla(270, 48%, 52%, 0.15) 62%,
              hsla(255, 45%, 48%, 0.10) 78%,
              transparent 92%
            );
            filter: blur(42px);
            animation: ribbon-flow 5s ease-in-out infinite;
            animation-delay: -1.6s;
          }

          .aurora-stage--research .aurora-ribbon-4 {
            top: 45%;
            left: -48%;
            background: linear-gradient(
              132deg,
              transparent 0%,
              hsla(155, 52%, 48%, 0.15) 22%,
              hsla(165, 58%, 52%, 0.25) 38%,
              hsla(175, 55%, 50%, 0.21) 52%,
              hsla(170, 50%, 46%, 0.14) 68%,
              transparent 88%
            );
            filter: blur(36px);
            animation: ribbon-flow 5s ease-in-out infinite;
            animation-delay: -2.4s;
          }

          .aurora-stage--research .aurora-ribbon-5 {
            top: 65%;
            left: -55%;
            background: linear-gradient(
              138deg,
              transparent 0%,
              hsla(185, 55%, 50%, 0.12) 18%,
              hsla(195, 60%, 55%, 0.22) 34%,
              hsla(205, 55%, 52%, 0.18) 48%,
              hsla(215, 52%, 48%, 0.13) 65%,
              hsla(200, 48%, 45%, 0.08) 80%,
              transparent 94%
            );
            filter: blur(40px);
            animation: ribbon-flow 5s ease-in-out infinite;
            animation-delay: -3.2s;
          }

          .aurora-stage--research .aurora-lume-1 {
            background: linear-gradient(
              90deg,
              transparent 0%,
              hsla(175, 50%, 65%, 0.12) 40%,
              hsla(185, 60%, 72%, 0.25) 48%,
              hsla(195, 55%, 70%, 0.20) 52%,
              hsla(180, 50%, 65%, 0.12) 60%,
              transparent 100%
            );
            filter: blur(55px);
            animation: lume-wave 5s ease-in-out infinite;
          }

          .aurora-stage--research .aurora-lume-2 {
            background: linear-gradient(
              90deg,
              transparent 0%,
              hsla(255, 45%, 65%, 0.10) 38%,
              hsla(265, 55%, 72%, 0.20) 46%,
              hsla(275, 50%, 68%, 0.16) 54%,
              hsla(260, 45%, 62%, 0.10) 62%,
              transparent 100%
            );
            filter: blur(60px);
            animation: lume-wave 5s ease-in-out infinite;
            animation-delay: -2.5s;
          }

          .aurora-stage--research .aurora-shimmer {
            background: linear-gradient(
              95deg,
              transparent 0%,
              transparent 35%,
              hsla(180, 60%, 75%, 0.08) 44%,
              hsla(190, 70%, 82%, 0.18) 49%,
              hsla(200, 65%, 78%, 0.14) 51%,
              hsla(185, 60%, 75%, 0.08) 56%,
              transparent 65%,
              transparent 100%
            );
            filter: blur(30px);
            animation: shimmer-sweep 5s ease-in-out infinite;
            animation-delay: -0.4s;
          }

          .aurora-stage--research .aurora-heart {
            background: radial-gradient(
              ellipse 90% 70% at 50% 50%,
              hsla(180, 55%, 58%, 0.16) 0%,
              hsla(190, 50%, 52%, 0.10) 30%,
              hsla(200, 45%, 48%, 0.05) 55%,
              transparent 75%
            );
            filter: blur(50px);
            animation: heart-pulse 2.5s ease-in-out infinite;
          }

          /* ============================================
             SYNCHRONIZED KEYFRAME ANIMATIONS
             All based on same period for perfect sync
             ============================================ */

          /* Ribbon flow - horizontal wave with vertical undulation */
          @keyframes ribbon-flow {
            0% {
              transform: translateX(0%) translateY(0%) scaleY(1);
              opacity: 0.7;
            }
            25% {
              transform: translateX(15%) translateY(-3%) scaleY(1.05);
              opacity: 0.9;
            }
            50% {
              transform: translateX(30%) translateY(2%) scaleY(0.95);
              opacity: 1;
            }
            75% {
              transform: translateX(45%) translateY(-2%) scaleY(1.02);
              opacity: 0.85;
            }
            100% {
              transform: translateX(60%) translateY(0%) scaleY(1);
              opacity: 0.7;
            }
          }

          /* Luminance wave - traveling brightness band */
          @keyframes lume-wave {
            0% {
              transform: translateX(-100%) scaleX(0.8);
              opacity: 0;
            }
            15% {
              transform: translateX(-60%) scaleX(1);
              opacity: 0.6;
            }
            50% {
              transform: translateX(0%) scaleX(1.1);
              opacity: 1;
            }
            85% {
              transform: translateX(60%) scaleX(1);
              opacity: 0.6;
            }
            100% {
              transform: translateX(100%) scaleX(0.8);
              opacity: 0;
            }
          }

          /* Shimmer sweep - bright accent traveling through */
          @keyframes shimmer-sweep {
            0% {
              transform: translateX(-120%) skewX(-8deg);
              opacity: 0;
            }
            20% {
              transform: translateX(-50%) skewX(-8deg);
              opacity: 0.7;
            }
            50% {
              transform: translateX(0%) skewX(-8deg);
              opacity: 1;
            }
            80% {
              transform: translateX(50%) skewX(-8deg);
              opacity: 0.7;
            }
            100% {
              transform: translateX(120%) skewX(-8deg);
              opacity: 0;
            }
          }

          /* Heart pulse - central breathing glow */
          @keyframes heart-pulse {
            0%, 100% {
              transform: translate(-50%, -50%) scale(0.9);
              opacity: 0.5;
            }
            50% {
              transform: translate(-50%, -50%) scale(1.1);
              opacity: 1;
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
