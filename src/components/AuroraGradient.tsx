import React, { forwardRef } from 'react';
import { cn } from '@/lib/utils';

type GradientState = 'idle' | 'thinking' | 'synthesizing' | 'writing';

interface AuroraGradientProps {
  state: GradientState;
  className?: string;
}

/**
 * Premium Aurora Gradient Effect
 * 
 * Design:
 * - Smooth horizontal wave that sweeps color across the element
 * - Synchronized luminosity pulse that breathes with the color wave
 * - State-specific color palettes (teal/cyan for thinking, indigo/violet for writing)
 * - GPU-optimized using background-position for 60fps
 */
export const AuroraGradient = forwardRef<HTMLDivElement, AuroraGradientProps>(
  function AuroraGradient({ state, className }, ref) {
    const isActive = state !== 'idle';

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
        {/* Thinking/Research - Teal/Cyan flowing aurora */}
        {state === 'thinking' && (
          <div className="aurora-container">
            <div className="aurora-wave-think" />
            <div className="aurora-lumen" />
          </div>
        )}
        
        {/* Writing - Indigo/Violet creative flow */}
        {state === 'writing' && (
          <div className="aurora-container">
            <div className="aurora-wave-write" />
            <div className="aurora-lumen" />
          </div>
        )}
        
        {/* Synthesizing - Cyan/Blue crystallization */}
        {state === 'synthesizing' && (
          <div className="aurora-container">
            <div className="aurora-wave-synth" />
            <div className="aurora-lumen" />
          </div>
        )}

        <style>{`
          .aurora-container {
            position: absolute;
            inset: 0;
            overflow: hidden;
          }

          /* ============================================
             COLOR WAVE - Sweeping gradient animation
             ============================================ */
          .aurora-wave-think,
          .aurora-wave-write,
          .aurora-wave-synth {
            position: absolute;
            inset: 0;
            background-size: 300% 100%;
            animation: aurora-wave-sweep 4s ease-in-out infinite;
          }

          .aurora-wave-think {
            background: linear-gradient(
              90deg,
              rgba(20, 184, 166, 0.08) 0%,
              rgba(45, 212, 191, 0.25) 15%,
              rgba(94, 234, 212, 0.35) 30%,
              rgba(45, 212, 191, 0.25) 45%,
              rgba(20, 184, 166, 0.15) 60%,
              rgba(13, 148, 136, 0.08) 75%,
              rgba(20, 184, 166, 0.08) 100%
            );
          }

          .aurora-wave-write {
            background: linear-gradient(
              90deg,
              rgba(79, 70, 229, 0.08) 0%,
              rgba(99, 102, 241, 0.28) 15%,
              rgba(139, 92, 246, 0.38) 30%,
              rgba(99, 102, 241, 0.28) 45%,
              rgba(79, 70, 229, 0.18) 60%,
              rgba(67, 56, 202, 0.08) 75%,
              rgba(79, 70, 229, 0.08) 100%
            );
          }

          .aurora-wave-synth {
            background: linear-gradient(
              90deg,
              rgba(6, 182, 212, 0.08) 0%,
              rgba(34, 211, 238, 0.28) 15%,
              rgba(56, 189, 248, 0.38) 30%,
              rgba(34, 211, 238, 0.28) 45%,
              rgba(6, 182, 212, 0.18) 60%,
              rgba(8, 145, 178, 0.08) 75%,
              rgba(6, 182, 212, 0.08) 100%
            );
          }

          @keyframes aurora-wave-sweep {
            0% {
              background-position: 0% 50%;
            }
            50% {
              background-position: 100% 50%;
            }
            100% {
              background-position: 0% 50%;
            }
          }

          /* ============================================
             LUMINOSITY WAVE - Synchronized brightness pulse
             ============================================ */
          .aurora-lumen {
            position: absolute;
            inset: 0;
            background: linear-gradient(
              90deg,
              transparent 0%,
              rgba(255, 255, 255, 0.04) 20%,
              rgba(255, 255, 255, 0.08) 40%,
              rgba(255, 255, 255, 0.12) 50%,
              rgba(255, 255, 255, 0.08) 60%,
              rgba(255, 255, 255, 0.04) 80%,
              transparent 100%
            );
            background-size: 200% 100%;
            animation: aurora-lumen-sweep 4s ease-in-out infinite;
            mix-blend-mode: overlay;
          }

          @keyframes aurora-lumen-sweep {
            0% {
              background-position: -100% 50%;
              opacity: 0.6;
            }
            50% {
              background-position: 100% 50%;
              opacity: 1;
            }
            100% {
              background-position: 300% 50%;
              opacity: 0.6;
            }
          }
        `}</style>
      </div>
    );
  }
);
