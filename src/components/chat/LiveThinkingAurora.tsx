import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * MULTI-DIMENSIONAL GRADIENT FUSION
 * 
 * Three independent gradient layers that morph, drift and blend together.
 * Each layer moves at different speeds and directions creating depth.
 * Luminance wave flows through with minimal opacity for readability.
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
        {/* Three independent gradient spaces that fuse together */}
        <div className="aurora-container">
          {/* Primary gradient field - slowest, largest */}
          <div className={cn(
            "aurora-layer aurora-primary",
            isResearch ? "aurora-primary--research" : "aurora-primary--chat"
          )} />
          
          {/* Secondary gradient field - medium speed, offset */}
          <div className={cn(
            "aurora-layer aurora-secondary",
            isResearch ? "aurora-secondary--research" : "aurora-secondary--chat"
          )} />
          
          {/* Tertiary gradient field - fastest, smallest */}
          <div className={cn(
            "aurora-layer aurora-tertiary",
            isResearch ? "aurora-tertiary--research" : "aurora-tertiary--chat"
          )} />
          
          {/* Subtle luminance wave - very low opacity */}
          <div className={cn(
            "aurora-wave",
            isResearch ? "aurora-wave--research" : "aurora-wave--chat"
          )} />
        </div>

        <style>{`
          .aurora-container {
            position: absolute;
            inset: -50%;
            width: 200%;
            height: 200%;
          }
          
          .aurora-layer {
            position: absolute;
            inset: 0;
            will-change: transform, opacity;
            mix-blend-mode: screen;
          }
          
          .aurora-wave {
            position: absolute;
            inset: 0;
            will-change: transform, opacity;
          }
          
          /* ============================================
             CHAT MODE - Cool ethereal blues/silvers
             ============================================ */
          
          .aurora-primary--chat {
            background: radial-gradient(
              ellipse 80% 60% at 30% 40%,
              hsla(210, 35%, 45%, 0.18) 0%,
              hsla(200, 30%, 40%, 0.12) 25%,
              hsla(190, 25%, 35%, 0.08) 50%,
              hsla(180, 20%, 30%, 0.04) 75%,
              transparent 100%
            );
            filter: blur(60px);
            animation: drift-primary 18s ease-in-out infinite;
          }
          
          .aurora-secondary--chat {
            background: radial-gradient(
              ellipse 70% 80% at 70% 60%,
              hsla(220, 40%, 50%, 0.16) 0%,
              hsla(230, 35%, 45%, 0.1) 30%,
              hsla(240, 30%, 40%, 0.06) 60%,
              transparent 100%
            );
            filter: blur(50px);
            animation: drift-secondary 14s ease-in-out infinite;
          }
          
          .aurora-tertiary--chat {
            background: radial-gradient(
              ellipse 50% 50% at 50% 50%,
              hsla(195, 30%, 55%, 0.14) 0%,
              hsla(205, 25%, 45%, 0.08) 40%,
              transparent 80%
            );
            filter: blur(45px);
            animation: drift-tertiary 10s ease-in-out infinite;
          }
          
          .aurora-wave--chat {
            background: radial-gradient(
              ellipse 30% 40% at 50% 50%,
              hsla(210, 20%, 60%, 0.08) 0%,
              hsla(200, 15%, 50%, 0.04) 50%,
              transparent 80%
            );
            filter: blur(40px);
            opacity: 0.6;
            animation: wave-flow 7s cubic-bezier(0.4, 0, 0.6, 1) infinite;
          }
          
          /* ============================================
             RESEARCH MODE - Rich chromatic fusion
             ============================================ */
          
          .aurora-primary--research {
            background: 
              radial-gradient(
                ellipse 90% 70% at 25% 35%,
                hsla(175, 50%, 40%, 0.22) 0%,
                hsla(185, 45%, 38%, 0.16) 20%,
                hsla(195, 40%, 36%, 0.1) 40%,
                hsla(205, 35%, 34%, 0.06) 60%,
                transparent 100%
              ),
              radial-gradient(
                ellipse 60% 80% at 80% 70%,
                hsla(260, 45%, 42%, 0.18) 0%,
                hsla(270, 40%, 40%, 0.12) 30%,
                hsla(280, 35%, 38%, 0.06) 60%,
                transparent 100%
              );
            filter: blur(55px);
            animation: drift-primary 16s ease-in-out infinite;
          }
          
          .aurora-secondary--research {
            background: 
              radial-gradient(
                ellipse 75% 65% at 65% 40%,
                hsla(320, 45%, 45%, 0.18) 0%,
                hsla(330, 40%, 42%, 0.12) 25%,
                hsla(340, 35%, 40%, 0.06) 55%,
                transparent 100%
              ),
              radial-gradient(
                ellipse 55% 70% at 30% 65%,
                hsla(30, 50%, 45%, 0.16) 0%,
                hsla(40, 45%, 42%, 0.1) 35%,
                hsla(50, 40%, 40%, 0.05) 65%,
                transparent 100%
              );
            filter: blur(50px);
            animation: drift-secondary 12s ease-in-out infinite;
          }
          
          .aurora-tertiary--research {
            background: 
              radial-gradient(
                ellipse 60% 55% at 50% 45%,
                hsla(140, 45%, 42%, 0.16) 0%,
                hsla(150, 40%, 40%, 0.1) 30%,
                hsla(160, 35%, 38%, 0.05) 60%,
                transparent 100%
              ),
              radial-gradient(
                ellipse 45% 50% at 75% 55%,
                hsla(220, 50%, 48%, 0.14) 0%,
                hsla(230, 45%, 45%, 0.08) 40%,
                transparent 80%
              );
            filter: blur(45px);
            animation: drift-tertiary 9s ease-in-out infinite;
          }
          
          .aurora-wave--research {
            background: radial-gradient(
              ellipse 35% 45% at 50% 50%,
              hsla(180, 40%, 55%, 0.1) 0%,
              hsla(190, 35%, 48%, 0.05) 50%,
              transparent 80%
            );
            filter: blur(35px);
            opacity: 0.5;
            animation: wave-flow 6s cubic-bezier(0.4, 0, 0.6, 1) infinite;
          }
          
          /* ============================================
             MORPHING DRIFT ANIMATIONS - No rotation!
             Smooth organic movement through space
             ============================================ */
          
          @keyframes drift-primary {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.8;
            }
            20% {
              transform: translate(15%, -10%) scale(1.05);
              opacity: 0.9;
            }
            40% {
              transform: translate(5%, 15%) scale(1.1);
              opacity: 1;
            }
            60% {
              transform: translate(-10%, 5%) scale(1.08);
              opacity: 0.95;
            }
            80% {
              transform: translate(-5%, -8%) scale(1.02);
              opacity: 0.85;
            }
          }
          
          @keyframes drift-secondary {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.75;
            }
            25% {
              transform: translate(-12%, 8%) scale(1.08);
              opacity: 0.9;
            }
            50% {
              transform: translate(8%, 12%) scale(1.12);
              opacity: 1;
            }
            75% {
              transform: translate(10%, -6%) scale(1.05);
              opacity: 0.85;
            }
          }
          
          @keyframes drift-tertiary {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.7;
            }
            33% {
              transform: translate(18%, 10%) scale(1.15);
              opacity: 0.95;
            }
            66% {
              transform: translate(-8%, -12%) scale(1.08);
              opacity: 0.85;
            }
          }
          
          /* Wave flows diagonally with very subtle presence */
          @keyframes wave-flow {
            0% {
              transform: translate(-80%, -20%) scale(0.8);
              opacity: 0;
            }
            15% {
              opacity: 0.4;
            }
            50% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.6;
            }
            85% {
              opacity: 0.4;
            }
            100% {
              transform: translate(80%, 20%) scale(0.8);
              opacity: 0;
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
