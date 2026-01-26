import { forwardRef, useState, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

type GradientState = 'idle' | 'thinking' | 'synthesizing' | 'writing';

interface AuroraGradientProps {
  state: GradientState;
  className?: string;
}

/**
 * Ambient aurora effects for different processing states.
 * - thinking: Subtle neutral plasma clouds
 * - writing: Pink/rose cosmic aurora (matches latent space design)
 * - synthesizing: Crystallizing focused energy
 * 
 * Styles defined in index.css under "AURORA GRADIENT" section.
 */
export const AuroraGradient = forwardRef<HTMLDivElement, AuroraGradientProps>(
  function AuroraGradient({ state, className }, ref) {
    const isActive = state !== 'idle';
    const [pulseActive, setPulseActive] = useState(false);
    const lastStateRef = useRef(state);
    
    // Trigger pulse on state change to writing
    useEffect(() => {
      if (state === 'writing' && lastStateRef.current !== 'writing') {
        setPulseActive(true);
        const timer = setTimeout(() => setPulseActive(false), 1200);
        lastStateRef.current = state;
        return () => clearTimeout(timer);
      }
      lastStateRef.current = state;
    }, [state]);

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
        {/* Thinking - neutral plasma clouds */}
        {state === 'thinking' && (
          <div className="absolute inset-0">
            <div className="aurora-think-cloud aurora-think-cloud-1" />
            <div className="aurora-think-cloud aurora-think-cloud-2" />
            <div className="aurora-think-cloud aurora-think-cloud-3" />
            <div className="aurora-think-glow" />
          </div>
        )}
        
        {/* Writing - Pink cosmic aurora (4-layer system like latent space) */}
        {state === 'writing' && (
          <div className={cn(
            "aurora-writing-container absolute inset-0",
            pulseActive && "aurora-writing-pulse-active"
          )}>
            <div className="aurora-writing-canvas">
              <div className="aurora-writing-layer-1" />
              <div className="aurora-writing-layer-2" />
              <div className="aurora-writing-layer-3" />
              <div className="aurora-writing-layer-4" />
              <div className="aurora-writing-lumen" />
            </div>
          </div>
        )}
        
        {/* Synthesizing - crystallizing energy */}
        {state === 'synthesizing' && (
          <div className="absolute inset-0">
            <div className="aurora-synth-wave aurora-synth-wave-1" />
            <div className="aurora-synth-wave aurora-synth-wave-2" />
            <div className="aurora-synth-core" />
          </div>
        )}
      </div>
    );
  }
);
