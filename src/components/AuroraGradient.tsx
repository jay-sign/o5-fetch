import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

type GradientState = 'idle' | 'thinking' | 'synthesizing' | 'writing';

interface AuroraGradientProps {
  state: GradientState;
  className?: string;
}

/**
 * Aurora Gradient Background Effect
 * 
 * Renders organic, flowing gradient animations for different AI states:
 * - thinking: Subtle neutral plasma clouds (for general processing)
 * - writing: Pink cosmic aurora (for artifact/research generation)
 * - synthesizing: Crystallizing energy (for final synthesis)
 * 
 * Pink writing aurora styles are defined in index.css under
 * "ARTIFACT WRITING AURORA" section.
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
        {/* Thinking state - subtle neutral plasma */}
        {state === 'thinking' && (
          <div className="absolute inset-0">
            <div className="aurora-think-cloud aurora-think-1" />
            <div className="aurora-think-cloud aurora-think-2" />
            <div className="aurora-think-cloud aurora-think-3" />
            <div className="aurora-think-glow" />
          </div>
        )}
        
        {/* Writing state - pink cosmic aurora (styles in index.css) */}
        {state === 'writing' && (
          <div className="absolute inset-0 aurora-write-container">
            <div className="aurora-write-layer aurora-write-1" />
            <div className="aurora-write-layer aurora-write-2" />
            <div className="aurora-write-layer aurora-write-3" />
            <div className="aurora-write-layer aurora-write-4" />
            <div className="aurora-write-lumen" />
          </div>
        )}
        
        {/* Synthesizing state - crystallizing energy */}
        {state === 'synthesizing' && (
          <div className="absolute inset-0">
            <div className="aurora-synth-wave aurora-synth-1" />
            <div className="aurora-synth-wave aurora-synth-2" />
            <div className="aurora-synth-core" />
          </div>
        )}
      </div>
    );
  }
);
