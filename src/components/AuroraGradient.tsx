import React, { forwardRef } from 'react';
import { cn } from '@/lib/utils';

type GradientState = 'idle' | 'thinking' | 'synthesizing' | 'writing';

interface AuroraGradientProps {
  state: GradientState;
  className?: string;
}

/**
 * Deep plasma effect - organic, flowing gradients that breathe and morph.
 * No borders, just pure atmospheric energy.
 */
export const AuroraGradient = forwardRef<HTMLDivElement, AuroraGradientProps>(
  function AuroraGradient({ state, className }, ref) {
    const isActive = state !== 'idle';

    return (
      <div 
        ref={ref}
        className={cn(
          "absolute inset-0 overflow-hidden pointer-events-none",
          "transition-opacity duration-1000 ease-out",
          isActive ? "opacity-100" : "opacity-0",
          className
        )}
        aria-hidden="true"
      >
      {/* Deep thinking - teal/emerald plasma clouds */}
      {state === 'thinking' && (
        <div className="absolute inset-0">
          <div className="think-cloud think-cloud-1" />
          <div className="think-cloud think-cloud-2" />
          <div className="think-cloud think-cloud-3" />
          <div className="think-glow" />
        </div>
      )}
      
      {/* Writing response - indigo/blue flowing ink */}
      {state === 'writing' && (
        <div className="absolute inset-0">
          <div className="write-flow write-flow-1" />
          <div className="write-flow write-flow-2" />
          <div className="write-shimmer" />
        </div>
      )}
      
      {/* Synthesizing - crystallizing energy */}
      {state === 'synthesizing' && (
        <div className="absolute inset-0">
          <div className="synth-wave synth-wave-1" />
          <div className="synth-wave synth-wave-2" />
          <div className="synth-core" />
        </div>
      )}

      <style>{`
        /* ============================================
           THINKING STATE - Plasma aurora matching indicator
           Emerald/Teal for research, Violet/Indigo for chat
           ============================================ */
        .think-cloud {
          position: absolute;
          border-radius: 50%;
          filter: blur(60px);
          opacity: 0;
          will-change: transform, opacity;
        }

        .think-cloud-1 {
          width: 120%;
          height: 150%;
          top: -40%;
          left: -30%;
          background: radial-gradient(
            ellipse at 30% 40%,
            rgba(16, 185, 129, 0.15) 0%,
            rgba(20, 184, 166, 0.1) 30%,
            rgba(6, 182, 212, 0.05) 60%,
            transparent 80%
          );
          animation: think-breathe-1 6s ease-in-out infinite;
        }

        .think-cloud-2 {
          width: 100%;
          height: 120%;
          bottom: -30%;
          right: -20%;
          background: radial-gradient(
            ellipse at 70% 60%,
            rgba(20, 184, 166, 0.12) 0%,
            rgba(16, 185, 129, 0.08) 40%,
            rgba(34, 197, 94, 0.04) 70%,
            transparent 90%
          );
          animation: think-breathe-2 8s ease-in-out infinite;
        }

        .think-cloud-3 {
          width: 80%;
          height: 100%;
          top: 10%;
          left: 30%;
          background: radial-gradient(
            circle at center,
            rgba(6, 182, 212, 0.1) 0%,
            rgba(20, 184, 166, 0.06) 50%,
            transparent 80%
          );
          animation: think-breathe-3 5s ease-in-out infinite;
        }

        .think-glow {
          position: absolute;
          inset: 0;
          background: radial-gradient(
            ellipse at 50% 50%,
            rgba(16, 185, 129, 0.04) 0%,
            transparent 70%
          );
          animation: think-pulse 4s ease-in-out infinite;
        }

        @keyframes think-breathe-1 {
          0%, 100% {
            transform: translate(0, 0) scale(1) rotate(0deg);
            opacity: 0.4;
          }
          33% {
            transform: translate(15%, 10%) scale(1.15) rotate(5deg);
            opacity: 0.6;
          }
          66% {
            transform: translate(5%, 20%) scale(1.05) rotate(-3deg);
            opacity: 0.5;
          }
        }

        @keyframes think-breathe-2 {
          0%, 100% {
            transform: translate(0, 0) scale(1) rotate(0deg);
            opacity: 0.35;
          }
          50% {
            transform: translate(-20%, -15%) scale(1.2) rotate(-8deg);
            opacity: 0.55;
          }
        }

        @keyframes think-breathe-3 {
          0%, 100% {
            transform: translate(0, 0) scale(0.9);
            opacity: 0.25;
          }
          50% {
            transform: translate(-10%, 5%) scale(1.1);
            opacity: 0.45;
          }
        }

        @keyframes think-pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.55; }
        }

        /* ============================================
           WRITING STATE - Focused flowing energy
           ============================================ */
        .write-flow {
          position: absolute;
          border-radius: 50%;
          filter: blur(50px);
          opacity: 0;
          will-change: transform, opacity;
        }

        .write-flow-1 {
          width: 140%;
          height: 100%;
          top: -20%;
          left: -40%;
          background: radial-gradient(
            ellipse at 40% 50%,
            rgba(99, 102, 241, 0.3) 0%,
            rgba(79, 70, 229, 0.15) 40%,
            rgba(67, 56, 202, 0.08) 70%,
            transparent 90%
          );
          animation: write-drift-1 4s ease-in-out infinite;
        }

        .write-flow-2 {
          width: 100%;
          height: 120%;
          bottom: -30%;
          right: -25%;
          background: radial-gradient(
            ellipse at 60% 50%,
            rgba(139, 92, 246, 0.25) 0%,
            rgba(124, 58, 237, 0.12) 50%,
            transparent 80%
          );
          animation: write-drift-2 5s ease-in-out infinite;
        }

        .write-shimmer {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(129, 140, 248, 0.08) 50%,
            transparent 100%
          );
          animation: write-shimmer 2s ease-in-out infinite;
        }

        @keyframes write-drift-1 {
          0%, 100% {
            transform: translateX(0) scale(1);
            opacity: 0.4;
          }
          50% {
            transform: translateX(30%) scale(1.1);
            opacity: 0.6;
          }
        }

        @keyframes write-drift-2 {
          0%, 100% {
            transform: translateX(0) scale(1);
            opacity: 0.3;
          }
          50% {
            transform: translateX(-25%) scale(1.15);
            opacity: 0.5;
          }
        }

        @keyframes write-shimmer {
          0%, 100% {
            transform: translateX(-100%);
            opacity: 0;
          }
          50% {
            transform: translateX(100%);
            opacity: 1;
          }
        }

        /* ============================================
           SYNTHESIZING STATE - Crystallizing focus
           ============================================ */
        .synth-wave {
          position: absolute;
          border-radius: 50%;
          filter: blur(45px);
          opacity: 0;
          will-change: transform, opacity;
        }

        .synth-wave-1 {
          width: 150%;
          height: 150%;
          top: -25%;
          left: -25%;
          background: radial-gradient(
            ellipse at center,
            rgba(148, 163, 184, 0.25) 0%,
            rgba(100, 116, 139, 0.12) 40%,
            transparent 70%
          );
          animation: synth-expand 3s ease-in-out infinite;
        }

        .synth-wave-2 {
          width: 80%;
          height: 80%;
          top: 10%;
          left: 10%;
          background: radial-gradient(
            circle at center,
            rgba(168, 162, 158, 0.2) 0%,
            rgba(120, 113, 108, 0.08) 60%,
            transparent 80%
          );
          animation: synth-contract 2.5s ease-in-out infinite;
        }

        .synth-core {
          position: absolute;
          width: 50%;
          height: 50%;
          top: 25%;
          left: 25%;
          border-radius: 50%;
          filter: blur(30px);
          background: radial-gradient(
            circle at center,
            rgba(156, 163, 175, 0.3) 0%,
            rgba(107, 114, 128, 0.12) 50%,
            transparent 70%
          );
          animation: synth-core-pulse 2s ease-in-out infinite;
        }

        @keyframes synth-expand {
          0%, 100% {
            transform: scale(0.9);
            opacity: 0.3;
          }
          50% {
            transform: scale(1.1);
            opacity: 0.45;
          }
        }

        @keyframes synth-contract {
          0%, 100% {
            transform: scale(1.1);
            opacity: 0.25;
          }
          50% {
            transform: scale(0.85);
            opacity: 0.4;
          }
        }

        @keyframes synth-core-pulse {
          0%, 100% {
            transform: scale(1);
            opacity: 0.35;
          }
          50% {
            transform: scale(1.3);
            opacity: 0.55;
          }
        }
      `}</style>
      </div>
    );
  }
);