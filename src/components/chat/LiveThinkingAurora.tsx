import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * TRUE FUSION GRADIENT SPACE
 * 
 * Three independent gradient fields that mathematically blend via
 * mix-blend-mode to create a single fused color space. Each field
 * moves on its own organic path, creating natural flow patterns.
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
        {/* Fusion container - blends all spaces together */}
        <div className="fusion-container">
          {/* Space A - Primary flow */}
          <div className={cn(
            "gradient-space space-a",
            isResearch ? "space-a--research" : "space-a--chat"
          )} />
          
          {/* Space B - Secondary counter-flow */}
          <div className={cn(
            "gradient-space space-b",
            isResearch ? "space-b--research" : "space-b--chat"
          )} />
          
          {/* Space C - Tertiary diagonal flow */}
          <div className={cn(
            "gradient-space space-c",
            isResearch ? "space-c--research" : "space-c--chat"
          )} />
          
          {/* Subtle pulse wave */}
          <div className={cn(
            "pulse-wave",
            isResearch ? "pulse-wave--research" : "pulse-wave--chat"
          )} />
        </div>

        <style>{`
          .fusion-container {
            position: absolute;
            inset: -50%;
            width: 200%;
            height: 200%;
            isolation: isolate;
          }
          
          .gradient-space {
            position: absolute;
            inset: 0;
            will-change: transform;
            mix-blend-mode: screen;
          }
          
          .pulse-wave {
            position: absolute;
            inset: 0;
            will-change: transform, opacity;
            pointer-events: none;
          }
          
          /* =============================================
             CHAT MODE - Subtle silver/blue/slate fusion
             ============================================= */
          
          .space-a--chat {
            background: radial-gradient(
              ellipse 80% 60% at 30% 40%,
              hsla(210, 15%, 40%, 0.18) 0%,
              hsla(200, 18%, 35%, 0.12) 30%,
              hsla(190, 12%, 30%, 0.06) 60%,
              transparent 85%
            );
            filter: blur(80px);
            animation: flow-a 18s ease-in-out infinite;
          }
          
          .space-b--chat {
            background: radial-gradient(
              ellipse 70% 80% at 70% 60%,
              hsla(220, 18%, 42%, 0.16) 0%,
              hsla(230, 15%, 38%, 0.1) 35%,
              hsla(215, 12%, 32%, 0.05) 65%,
              transparent 90%
            );
            filter: blur(90px);
            animation: flow-b 22s ease-in-out infinite;
          }
          
          .space-c--chat {
            background: radial-gradient(
              ellipse 60% 70% at 50% 50%,
              hsla(195, 20%, 45%, 0.14) 0%,
              hsla(205, 16%, 40%, 0.08) 40%,
              hsla(200, 10%, 35%, 0.04) 70%,
              transparent 95%
            );
            filter: blur(100px);
            animation: flow-c 25s ease-in-out infinite;
          }
          
          .pulse-wave--chat {
            background: radial-gradient(
              ellipse 40% 50% at 50% 50%,
              hsla(210, 20%, 50%, 0.06) 0%,
              hsla(200, 15%, 45%, 0.03) 50%,
              transparent 80%
            );
            filter: blur(60px);
            animation: pulse-flow 10s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }
          
          /* =============================================
             RESEARCH MODE - Rich chromatic fusion
             ============================================= */
          
          .space-a--research {
            background: radial-gradient(
              ellipse 85% 65% at 25% 35%,
              hsla(175, 45%, 40%, 0.22) 0%,
              hsla(190, 50%, 38%, 0.15) 25%,
              hsla(210, 45%, 35%, 0.08) 55%,
              transparent 85%
            );
            filter: blur(75px);
            animation: flow-a 15s ease-in-out infinite;
          }
          
          .space-b--research {
            background: radial-gradient(
              ellipse 75% 85% at 75% 65%,
              hsla(260, 40%, 42%, 0.2) 0%,
              hsla(280, 45%, 40%, 0.12) 30%,
              hsla(300, 35%, 38%, 0.06) 60%,
              transparent 88%
            );
            filter: blur(85px);
            animation: flow-b 19s ease-in-out infinite;
          }
          
          .space-c--research {
            background: radial-gradient(
              ellipse 65% 75% at 50% 50%,
              hsla(30, 50%, 45%, 0.18) 0%,
              hsla(45, 45%, 42%, 0.1) 35%,
              hsla(60, 40%, 40%, 0.05) 65%,
              transparent 92%
            );
            filter: blur(95px);
            animation: flow-c 23s ease-in-out infinite;
          }
          
          .pulse-wave--research {
            background: radial-gradient(
              ellipse 45% 55% at 50% 50%,
              hsla(180, 40%, 50%, 0.08) 0%,
              hsla(200, 35%, 45%, 0.04) 50%,
              transparent 80%
            );
            filter: blur(55px);
            animation: pulse-flow 8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }
          
          /* =============================================
             ORGANIC FLOW ANIMATIONS
             Smooth bezier curves, no harsh rotations
             ============================================= */
          
          @keyframes flow-a {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
            }
            20% {
              transform: translate(15%, -10%) scale(1.05);
            }
            40% {
              transform: translate(25%, 5%) scale(1.1);
            }
            60% {
              transform: translate(10%, 15%) scale(1.08);
            }
            80% {
              transform: translate(-5%, 8%) scale(1.03);
            }
          }
          
          @keyframes flow-b {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
            }
            25% {
              transform: translate(-20%, 12%) scale(1.08);
            }
            50% {
              transform: translate(-10%, -8%) scale(1.12);
            }
            75% {
              transform: translate(8%, -15%) scale(1.05);
            }
          }
          
          @keyframes flow-c {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
            }
            15% {
              transform: translate(8%, 12%) scale(1.04);
            }
            35% {
              transform: translate(-12%, 18%) scale(1.1);
            }
            55% {
              transform: translate(-18%, -5%) scale(1.08);
            }
            75% {
              transform: translate(-5%, -12%) scale(1.02);
            }
            90% {
              transform: translate(5%, -8%) scale(1.06);
            }
          }
          
          /* Subtle diagonal pulse - very low opacity */
          @keyframes pulse-flow {
            0%, 100% {
              transform: translate(-60%, -40%) scale(0.8);
              opacity: 0;
            }
            15% {
              opacity: 0.4;
            }
            50% {
              transform: translate(0%, 0%) scale(1.2);
              opacity: 0.7;
            }
            85% {
              opacity: 0.4;
            }
            100% {
              transform: translate(60%, 40%) scale(0.8);
              opacity: 0;
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
