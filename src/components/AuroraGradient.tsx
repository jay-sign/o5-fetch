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
 * Design Philosophy:
 * - Flowing wave bands that undulate like northern lights
 * - Synchronized breathing pulse across all layers
 * - State-specific color palettes with smooth transitions
 * - GPU-optimized using only transform/opacity for 60fps
 * 
 * States:
 * - thinking: Teal/emerald aurora - contemplative, deep
 * - writing: Indigo/violet flow - creative, expressive
 * - synthesizing: Cyan/blue crystallization - focused, precise
 */
export const AuroraGradient = forwardRef<HTMLDivElement, AuroraGradientProps>(
  function AuroraGradient({ state, className }, ref) {
    const isActive = state !== 'idle';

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
        {/* Thinking - Teal/Emerald Aurora Waves */}
        {state === 'thinking' && (
          <div className="aurora-container">
            {/* Base ambient glow */}
            <div className="aurora-ambient aurora-ambient-think" />
            
            {/* Primary wave band */}
            <div className="aurora-wave aurora-wave-1 aurora-think-1" />
            
            {/* Secondary wave band - offset timing */}
            <div className="aurora-wave aurora-wave-2 aurora-think-2" />
            
            {/* Tertiary wave band - creates depth */}
            <div className="aurora-wave aurora-wave-3 aurora-think-3" />
            
            {/* Synchronized pulse overlay */}
            <div className="aurora-pulse aurora-pulse-think" />
          </div>
        )}
        
        {/* Writing - Indigo/Violet Creative Flow */}
        {state === 'writing' && (
          <div className="aurora-container">
            {/* Base ambient glow */}
            <div className="aurora-ambient aurora-ambient-write" />
            
            {/* Primary flowing band */}
            <div className="aurora-wave aurora-wave-1 aurora-write-1" />
            
            {/* Secondary flowing band */}
            <div className="aurora-wave aurora-wave-2 aurora-write-2" />
            
            {/* Shimmer accent */}
            <div className="aurora-shimmer aurora-shimmer-write" />
            
            {/* Synchronized pulse */}
            <div className="aurora-pulse aurora-pulse-write" />
          </div>
        )}
        
        {/* Synthesizing - Cyan/Blue Crystallization */}
        {state === 'synthesizing' && (
          <div className="aurora-container">
            {/* Base ambient glow */}
            <div className="aurora-ambient aurora-ambient-synth" />
            
            {/* Converging wave bands */}
            <div className="aurora-wave aurora-wave-1 aurora-synth-1" />
            <div className="aurora-wave aurora-wave-2 aurora-synth-2" />
            
            {/* Core crystallization effect */}
            <div className="aurora-core aurora-core-synth" />
            
            {/* Synchronized pulse */}
            <div className="aurora-pulse aurora-pulse-synth" />
          </div>
        )}

        <style>{`
          /* ============================================
             AURORA BASE STRUCTURE
             ============================================ */
          .aurora-container {
            position: absolute;
            inset: 0;
            overflow: hidden;
          }

          /* ============================================
             AMBIENT GLOW - Soft background foundation
             ============================================ */
          .aurora-ambient {
            position: absolute;
            inset: -50%;
            border-radius: 50%;
            filter: blur(80px);
            opacity: 0;
            animation: aurora-ambient-breathe 4s ease-in-out infinite;
          }

          .aurora-ambient-think {
            background: radial-gradient(
              ellipse at 40% 50%,
              rgba(45, 212, 191, 0.15) 0%,
              rgba(20, 184, 166, 0.08) 40%,
              transparent 70%
            );
          }

          .aurora-ambient-write {
            background: radial-gradient(
              ellipse at 50% 50%,
              rgba(99, 102, 241, 0.18) 0%,
              rgba(139, 92, 246, 0.1) 40%,
              transparent 70%
            );
          }

          .aurora-ambient-synth {
            background: radial-gradient(
              ellipse at 50% 50%,
              rgba(34, 211, 238, 0.14) 0%,
              rgba(56, 189, 248, 0.08) 40%,
              transparent 70%
            );
          }

          @keyframes aurora-ambient-breathe {
            0%, 100% {
              opacity: 0.4;
              transform: scale(1);
            }
            50% {
              opacity: 0.6;
              transform: scale(1.05);
            }
          }

          /* ============================================
             WAVE BANDS - Flowing aurora ribbons
             ============================================ */
          .aurora-wave {
            position: absolute;
            border-radius: 50%;
            filter: blur(60px);
            opacity: 0;
            will-change: transform, opacity;
          }

          /* Wave timing variations for organic feel */
          .aurora-wave-1 {
            width: 160%;
            height: 120%;
            top: -30%;
            left: -40%;
            animation: aurora-wave-flow-1 8s ease-in-out infinite;
          }

          .aurora-wave-2 {
            width: 140%;
            height: 100%;
            bottom: -20%;
            right: -30%;
            animation: aurora-wave-flow-2 10s ease-in-out infinite;
            animation-delay: -2s;
          }

          .aurora-wave-3 {
            width: 100%;
            height: 80%;
            top: 10%;
            left: 20%;
            animation: aurora-wave-flow-3 7s ease-in-out infinite;
            animation-delay: -4s;
          }

          /* ============================================
             THINKING STATE COLORS
             Teal/Emerald - Deep, contemplative
             ============================================ */
          .aurora-think-1 {
            background: linear-gradient(
              135deg,
              rgba(45, 212, 191, 0.25) 0%,
              rgba(20, 184, 166, 0.15) 50%,
              rgba(13, 148, 136, 0.08) 100%
            );
          }

          .aurora-think-2 {
            background: linear-gradient(
              225deg,
              rgba(52, 211, 153, 0.2) 0%,
              rgba(16, 185, 129, 0.12) 50%,
              transparent 100%
            );
          }

          .aurora-think-3 {
            background: radial-gradient(
              ellipse at center,
              rgba(94, 234, 212, 0.18) 0%,
              rgba(45, 212, 191, 0.08) 50%,
              transparent 80%
            );
          }

          /* ============================================
             WRITING STATE COLORS
             Indigo/Violet - Creative, flowing
             ============================================ */
          .aurora-write-1 {
            background: linear-gradient(
              120deg,
              rgba(99, 102, 241, 0.28) 0%,
              rgba(79, 70, 229, 0.16) 50%,
              rgba(67, 56, 202, 0.08) 100%
            );
          }

          .aurora-write-2 {
            background: linear-gradient(
              240deg,
              rgba(139, 92, 246, 0.22) 0%,
              rgba(124, 58, 237, 0.12) 50%,
              transparent 100%
            );
          }

          /* ============================================
             SYNTHESIZING STATE COLORS
             Cyan/Blue - Focused, crystallizing
             ============================================ */
          .aurora-synth-1 {
            background: linear-gradient(
              145deg,
              rgba(34, 211, 238, 0.24) 0%,
              rgba(6, 182, 212, 0.14) 50%,
              rgba(8, 145, 178, 0.06) 100%
            );
          }

          .aurora-synth-2 {
            background: linear-gradient(
              -45deg,
              rgba(56, 189, 248, 0.2) 0%,
              rgba(14, 165, 233, 0.1) 50%,
              transparent 100%
            );
          }

          /* ============================================
             WAVE FLOW ANIMATIONS
             Organic, aurora-like movement
             ============================================ */
          @keyframes aurora-wave-flow-1 {
            0%, 100% {
              transform: translate(0, 0) scale(1) rotate(0deg);
              opacity: 0.5;
            }
            25% {
              transform: translate(8%, 5%) scale(1.08) rotate(2deg);
              opacity: 0.65;
            }
            50% {
              transform: translate(15%, 10%) scale(1.12) rotate(4deg);
              opacity: 0.55;
            }
            75% {
              transform: translate(5%, 8%) scale(1.05) rotate(1deg);
              opacity: 0.6;
            }
          }

          @keyframes aurora-wave-flow-2 {
            0%, 100% {
              transform: translate(0, 0) scale(1) rotate(0deg);
              opacity: 0.4;
            }
            33% {
              transform: translate(-10%, -8%) scale(1.1) rotate(-3deg);
              opacity: 0.55;
            }
            66% {
              transform: translate(-5%, 5%) scale(1.05) rotate(-1deg);
              opacity: 0.45;
            }
          }

          @keyframes aurora-wave-flow-3 {
            0%, 100% {
              transform: translate(0, 0) scale(0.95);
              opacity: 0.35;
            }
            50% {
              transform: translate(-8%, -5%) scale(1.08);
              opacity: 0.5;
            }
          }

          /* ============================================
             SYNCHRONIZED PULSE
             Breathing rhythm across all elements
             ============================================ */
          .aurora-pulse {
            position: absolute;
            inset: 0;
            opacity: 0;
            animation: aurora-pulse-sync 3s ease-in-out infinite;
          }

          .aurora-pulse-think {
            background: radial-gradient(
              ellipse at 50% 50%,
              rgba(45, 212, 191, 0.08) 0%,
              transparent 70%
            );
          }

          .aurora-pulse-write {
            background: radial-gradient(
              ellipse at 50% 50%,
              rgba(129, 140, 248, 0.1) 0%,
              transparent 70%
            );
          }

          .aurora-pulse-synth {
            background: radial-gradient(
              ellipse at 50% 50%,
              rgba(34, 211, 238, 0.08) 0%,
              transparent 70%
            );
          }

          @keyframes aurora-pulse-sync {
            0%, 100% {
              opacity: 0.3;
              transform: scale(1);
            }
            50% {
              opacity: 0.6;
              transform: scale(1.02);
            }
          }

          /* ============================================
             SHIMMER EFFECT - Writing state accent
             ============================================ */
          .aurora-shimmer {
            position: absolute;
            inset: 0;
            opacity: 0;
            animation: aurora-shimmer-flow 4s ease-in-out infinite;
          }

          .aurora-shimmer-write {
            background: linear-gradient(
              90deg,
              transparent 0%,
              rgba(165, 180, 252, 0.08) 25%,
              rgba(196, 181, 253, 0.12) 50%,
              rgba(165, 180, 252, 0.08) 75%,
              transparent 100%
            );
          }

          @keyframes aurora-shimmer-flow {
            0% {
              transform: translateX(-100%);
              opacity: 0;
            }
            10% {
              opacity: 1;
            }
            90% {
              opacity: 1;
            }
            100% {
              transform: translateX(100%);
              opacity: 0;
            }
          }

          /* ============================================
             CORE EFFECT - Synthesizing focus point
             ============================================ */
          .aurora-core {
            position: absolute;
            width: 60%;
            height: 60%;
            top: 20%;
            left: 20%;
            border-radius: 50%;
            filter: blur(40px);
            opacity: 0;
            animation: aurora-core-pulse 2.5s ease-in-out infinite;
          }

          .aurora-core-synth {
            background: radial-gradient(
              circle at center,
              rgba(34, 211, 238, 0.25) 0%,
              rgba(6, 182, 212, 0.12) 40%,
              transparent 70%
            );
          }

          @keyframes aurora-core-pulse {
            0%, 100% {
              opacity: 0.4;
              transform: scale(1);
            }
            50% {
              opacity: 0.7;
              transform: scale(1.15);
            }
          }
        `}</style>
      </div>
    );
  }
);
