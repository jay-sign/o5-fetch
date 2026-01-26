import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * TRUE COMPLEX GRADIENT FUSION SYSTEM
 * 
 * Three independent gradient fields that blend and morph together,
 * creating a fusion of color spaces. Organic flow animations
 * with warp, drift, and breathe patterns instead of simple rotation.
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
        {/* Three fusing gradient fields */}
        <div className="fusion-container">
          {/* Field A - Primary color space */}
          <div className={cn(
            "fusion-field field-a",
            isResearch ? "field-a--research" : "field-a--chat"
          )} />
          
          {/* Field B - Secondary color space */}
          <div className={cn(
            "fusion-field field-b",
            isResearch ? "field-b--research" : "field-b--chat"
          )} />
          
          {/* Field C - Tertiary color space */}
          <div className={cn(
            "fusion-field field-c",
            isResearch ? "field-c--research" : "field-c--chat"
          )} />
          
          {/* Luminance flow wave */}
          <div className={cn(
            "flow-wave",
            isResearch ? "flow-wave--research" : "flow-wave--chat"
          )} />
        </div>

        <style>{`
          .fusion-container {
            position: absolute;
            inset: -50%;
            width: 200%;
            height: 200%;
          }
          
          .fusion-field {
            position: absolute;
            inset: 0;
            will-change: transform;
            mix-blend-mode: screen;
          }
          
          .flow-wave {
            position: absolute;
            inset: 0;
            will-change: transform, opacity;
            pointer-events: none;
          }
          
          /* ═══════════════════════════════════════════
             CHAT MODE - Cool ethereal fusion
             ═══════════════════════════════════════════ */
          
          /* Field A: Deep blue-violet space */
          .field-a--chat {
            background: radial-gradient(
              ellipse 80% 60% at 20% 30%,
              hsla(220, 45%, 25%, 0.35) 0%,
              hsla(235, 40%, 22%, 0.28) 25%,
              hsla(250, 35%, 20%, 0.2) 50%,
              hsla(265, 30%, 18%, 0.12) 75%,
              transparent 100%
            );
            filter: blur(60px);
            animation: drift-a 18s ease-in-out infinite;
          }
          
          /* Field B: Cyan-teal space */
          .field-b--chat {
            background: radial-gradient(
              ellipse 70% 80% at 75% 65%,
              hsla(185, 40%, 28%, 0.32) 0%,
              hsla(195, 35%, 25%, 0.25) 30%,
              hsla(205, 30%, 22%, 0.18) 60%,
              transparent 100%
            );
            filter: blur(55px);
            animation: drift-b 22s ease-in-out infinite;
          }
          
          /* Field C: Silver-slate accent */
          .field-c--chat {
            background: radial-gradient(
              ellipse 60% 70% at 50% 50%,
              hsla(210, 20%, 35%, 0.28) 0%,
              hsla(215, 18%, 30%, 0.2) 40%,
              hsla(220, 15%, 25%, 0.12) 70%,
              transparent 100%
            );
            filter: blur(50px);
            animation: drift-c 15s ease-in-out infinite;
          }
          
          .flow-wave--chat {
            background: 
              radial-gradient(
                ellipse 40% 30% at var(--wave-x, 50%) var(--wave-y, 50%),
                hsla(200, 30%, 50%, 0.08) 0%,
                hsla(210, 25%, 40%, 0.04) 50%,
                transparent 100%
              );
            filter: blur(40px);
            animation: wave-flow 12s cubic-bezier(0.4, 0, 0.6, 1) infinite;
          }
          
          /* ═══════════════════════════════════════════
             RESEARCH MODE - Rich chromatic fusion
             ═══════════════════════════════════════════ */
          
          /* Field A: Emerald-teal space */
          .field-a--research {
            background: radial-gradient(
              ellipse 85% 65% at 25% 35%,
              hsla(165, 50%, 30%, 0.4) 0%,
              hsla(175, 45%, 28%, 0.32) 20%,
              hsla(185, 40%, 25%, 0.24) 45%,
              hsla(195, 35%, 22%, 0.16) 70%,
              transparent 100%
            );
            filter: blur(55px);
            animation: drift-a 16s ease-in-out infinite;
          }
          
          /* Field B: Violet-magenta space */
          .field-b--research {
            background: radial-gradient(
              ellipse 75% 85% at 70% 60%,
              hsla(280, 45%, 32%, 0.38) 0%,
              hsla(295, 40%, 28%, 0.3) 25%,
              hsla(310, 35%, 25%, 0.22) 55%,
              hsla(325, 30%, 22%, 0.14) 80%,
              transparent 100%
            );
            filter: blur(50px);
            animation: drift-b 20s ease-in-out infinite;
          }
          
          /* Field C: Amber-coral warmth */
          .field-c--research {
            background: radial-gradient(
              ellipse 65% 75% at 45% 55%,
              hsla(25, 50%, 35%, 0.35) 0%,
              hsla(35, 45%, 30%, 0.26) 35%,
              hsla(45, 40%, 28%, 0.18) 65%,
              transparent 100%
            );
            filter: blur(45px);
            animation: drift-c 14s ease-in-out infinite;
          }
          
          .flow-wave--research {
            background: 
              radial-gradient(
                ellipse 45% 35% at var(--wave-x, 50%) var(--wave-y, 50%),
                hsla(180, 40%, 55%, 0.1) 0%,
                hsla(200, 35%, 45%, 0.05) 50%,
                transparent 100%
              );
            filter: blur(35px);
            animation: wave-flow 10s cubic-bezier(0.4, 0, 0.6, 1) infinite;
          }
          
          /* ═══════════════════════════════════════════
             ORGANIC DRIFT ANIMATIONS
             Each field moves independently with warp/morph
             ═══════════════════════════════════════════ */
          
          @keyframes drift-a {
            0%, 100% {
              transform: translate(0%, 0%) scale(1) skewX(0deg);
            }
            20% {
              transform: translate(15%, 8%) scale(1.15) skewX(2deg);
            }
            40% {
              transform: translate(8%, 18%) scale(1.08) skewX(-1deg);
            }
            60% {
              transform: translate(-10%, 12%) scale(1.2) skewX(3deg);
            }
            80% {
              transform: translate(-5%, -8%) scale(1.05) skewX(-2deg);
            }
          }
          
          @keyframes drift-b {
            0%, 100% {
              transform: translate(0%, 0%) scale(1) skewY(0deg);
            }
            25% {
              transform: translate(-12%, 10%) scale(1.12) skewY(-2deg);
            }
            50% {
              transform: translate(-18%, -5%) scale(1.18) skewY(3deg);
            }
            75% {
              transform: translate(8%, -12%) scale(1.05) skewY(-1deg);
            }
          }
          
          @keyframes drift-c {
            0%, 100% {
              transform: translate(0%, 0%) scale(1) rotate(0deg);
            }
            33% {
              transform: translate(10%, -10%) scale(1.1) rotate(5deg);
            }
            66% {
              transform: translate(-8%, 15%) scale(1.15) rotate(-3deg);
            }
          }
          
          /* ═══════════════════════════════════════════
             FLOW WAVE - Subtle traveling luminance
             ═══════════════════════════════════════════ */
          
          @keyframes wave-flow {
            0% {
              --wave-x: -20%;
              --wave-y: 30%;
              transform: scale(0.8);
              opacity: 0;
            }
            15% {
              --wave-x: 20%;
              --wave-y: 40%;
              transform: scale(1);
              opacity: 0.6;
            }
            35% {
              --wave-x: 50%;
              --wave-y: 50%;
              transform: scale(1.3);
              opacity: 1;
            }
            55% {
              --wave-x: 80%;
              --wave-y: 45%;
              transform: scale(1.1);
              opacity: 0.7;
            }
            75% {
              --wave-x: 110%;
              --wave-y: 55%;
              transform: scale(0.9);
              opacity: 0.3;
            }
            100% {
              --wave-x: 130%;
              --wave-y: 65%;
              transform: scale(0.7);
              opacity: 0;
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
