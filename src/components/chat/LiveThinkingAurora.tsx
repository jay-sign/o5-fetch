import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * Living Gradient Space
 * 
 * Philosophy: "Thinking" happens inside a continuous, latent space of gradients.
 * The interface travels through a smooth, multi-dimensional color field where
 * colors blend seamlessly, transitions are fluid, and motion feels like
 * drifting through a living gradient space.
 * 
 * A soft luminance pulse periodically passes through, temporarily accelerating
 * the gradient flow, creating forward movement, then gently fading back.
 * 
 * Design principles:
 * - Colors blend seamlessly into each other
 * - No visible boundaries or hard stops
 * - Motion feels like drifting through living space
 * - Aesthetic, harmonious, refined color choices
 * - Text readability is non-negotiable
 */
export const LiveThinkingAurora = memo(forwardRef<HTMLDivElement, LiveThinkingAuroraProps>(
  function LiveThinkingAurora({ mode, isActive = true, className }, ref) {
    const isResearch = mode === 'research';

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
        {/* The gradient space - a living color field */}
        <div className={cn(
          "gradient-space",
          isResearch ? "gradient-space--research" : "gradient-space--chat"
        )}>
          {/* Base gradient field - the continuous color foundation */}
          <div className="gradient-field" />
          
          {/* Traveling color layers - seamless blending */}
          <div className="color-layer color-layer-1" />
          <div className="color-layer color-layer-2" />
          <div className="color-layer color-layer-3" />
          
          {/* The luminance pulse - accelerates flow periodically */}
          <div className="lume-pulse" />
        </div>

        <style>{`
          /* ============================================
             GRADIENT SPACE - The Living Color Field
             A continuous, latent space of gradients
             ============================================ */
          
          .gradient-space {
            position: absolute;
            inset: 0;
            --cycle: ${isResearch ? '14s' : '18s'};
            --pulse-cycle: ${isResearch ? '5s' : '6s'};
          }
          
          /* ============================================
             RESEARCH MODE - Rich harmonic spectrum
             Teal → Cyan → Azure → Indigo → Violet → 
             Magenta → Rose → back to Teal (full hue journey)
             ============================================ */
          .gradient-space--research {
            /* Base colors - carefully balanced saturation/brightness */
            --c1: hsla(168, 55%, 42%, 0.35);   /* Deep teal */
            --c2: hsla(178, 60%, 48%, 0.32);   /* Rich cyan */
            --c3: hsla(192, 58%, 52%, 0.30);   /* Ocean azure */
            --c4: hsla(210, 55%, 50%, 0.32);   /* Sky blue */
            --c5: hsla(235, 50%, 52%, 0.28);   /* Soft indigo */
            --c6: hsla(265, 48%, 50%, 0.30);   /* Gentle violet */
            --c7: hsla(290, 42%, 48%, 0.26);   /* Muted magenta */
            --c8: hsla(155, 50%, 40%, 0.32);   /* Forest emerald */
            
            /* Luminance pulse colors */
            --lume-soft: hsla(185, 70%, 65%, 0.12);
            --lume-peak: hsla(185, 80%, 75%, 0.22);
          }
          
          /* ============================================
             CHAT MODE - Sophisticated neutral spectrum
             Subtle warmth and cool undertones blended
             ============================================ */
          .gradient-space--chat {
            --c1: hsla(215, 18%, 48%, 0.22);   /* Cool slate */
            --c2: hsla(200, 20%, 52%, 0.20);   /* Soft steel */
            --c3: hsla(185, 16%, 50%, 0.18);   /* Hint of teal */
            --c4: hsla(230, 15%, 52%, 0.20);   /* Subtle lavender */
            --c5: hsla(205, 18%, 50%, 0.19);   /* Blue-gray */
            --c6: hsla(190, 14%, 48%, 0.17);   /* Muted cyan */
            --c7: hsla(240, 12%, 50%, 0.18);   /* Dusty violet */
            --c8: hsla(220, 16%, 46%, 0.20);   /* Deep slate */
            
            /* Luminance pulse colors */
            --lume-soft: hsla(210, 25%, 62%, 0.08);
            --lume-peak: hsla(210, 35%, 72%, 0.15);
          }
          
          /* ============================================
             GRADIENT FIELD
             The continuous color space foundation
             Multiple ellipses that drift and blend
             ============================================ */
          .gradient-field {
            position: absolute;
            inset: -60%;
            width: 220%;
            height: 220%;
            background: 
              radial-gradient(ellipse 70% 50% at 15% 25%, var(--c1) 0%, transparent 55%),
              radial-gradient(ellipse 55% 65% at 85% 20%, var(--c2) 0%, transparent 50%),
              radial-gradient(ellipse 60% 55% at 75% 75%, var(--c3) 0%, transparent 52%),
              radial-gradient(ellipse 65% 45% at 25% 80%, var(--c4) 0%, transparent 48%),
              radial-gradient(ellipse 50% 60% at 50% 50%, var(--c5) 0%, transparent 45%),
              radial-gradient(ellipse 70% 40% at 10% 55%, var(--c6) 0%, transparent 50%),
              radial-gradient(ellipse 45% 70% at 90% 50%, var(--c7) 0%, transparent 48%),
              radial-gradient(ellipse 55% 50% at 40% 15%, var(--c8) 0%, transparent 52%);
            filter: blur(45px);
            animation: field-journey var(--cycle) ease-in-out infinite;
            will-change: transform;
          }
          
          /* ============================================
             COLOR LAYERS
             Additional traveling layers that weave
             through the base field for depth
             ============================================ */
          .color-layer {
            position: absolute;
            inset: -40%;
            width: 180%;
            height: 180%;
            filter: blur(55px);
            mix-blend-mode: screen;
            will-change: transform, opacity;
          }
          
          .color-layer-1 {
            background: 
              radial-gradient(ellipse 80% 60% at 20% 40%, var(--c1) 0%, transparent 55%),
              radial-gradient(ellipse 60% 80% at 80% 60%, var(--c3) 0%, transparent 50%);
            animation: 
              layer-drift-1 var(--cycle) ease-in-out infinite,
              layer-opacity calc(var(--cycle) * 0.5) ease-in-out infinite;
          }
          
          .color-layer-2 {
            background: 
              radial-gradient(ellipse 70% 70% at 70% 30%, var(--c5) 0%, transparent 52%),
              radial-gradient(ellipse 50% 60% at 30% 70%, var(--c7) 0%, transparent 48%);
            animation: 
              layer-drift-2 calc(var(--cycle) * 1.2) ease-in-out infinite,
              layer-opacity calc(var(--cycle) * 0.6) ease-in-out infinite;
            animation-delay: calc(var(--cycle) * -0.33);
          }
          
          .color-layer-3 {
            background: 
              radial-gradient(ellipse 60% 50% at 50% 80%, var(--c2) 0%, transparent 50%),
              radial-gradient(ellipse 55% 65% at 60% 20%, var(--c6) 0%, transparent 52%);
            animation: 
              layer-drift-3 calc(var(--cycle) * 0.85) ease-in-out infinite,
              layer-opacity calc(var(--cycle) * 0.4) ease-in-out infinite;
            animation-delay: calc(var(--cycle) * -0.66);
          }
          
          /* ============================================
             LUMINANCE PULSE
             A soft wave that periodically passes through
             accelerating the visual flow, then calms
             ============================================ */
          .lume-pulse {
            position: absolute;
            inset: -120%;
            width: 340%;
            height: 340%;
            background: 
              conic-gradient(
                from 0deg at 50% 50%,
                transparent 0deg,
                var(--lume-soft) 20deg,
                var(--lume-peak) 45deg,
                var(--lume-soft) 70deg,
                transparent 90deg,
                transparent 180deg,
                var(--lume-soft) 200deg,
                var(--lume-peak) 225deg,
                var(--lume-soft) 250deg,
                transparent 270deg,
                transparent 360deg
              );
            filter: blur(70px);
            opacity: 0.65;
            animation: 
              pulse-rotate var(--pulse-cycle) linear infinite,
              pulse-breathe calc(var(--pulse-cycle) * 1.5) ease-in-out infinite;
            will-change: transform, opacity;
          }
          
          /* ============================================
             KEYFRAME ANIMATIONS
             Smooth, continuous, organic motion
             ============================================ */
          
          /* The field drifts through color space */
          @keyframes field-journey {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg) scale(1);
            }
            20% {
              transform: translate(6%, 4%) rotate(3deg) scale(1.02);
            }
            40% {
              transform: translate(3%, 8%) rotate(-2deg) scale(1.01);
            }
            60% {
              transform: translate(-4%, 5%) rotate(2deg) scale(1.03);
            }
            80% {
              transform: translate(-2%, -3%) rotate(-1deg) scale(1.01);
            }
          }
          
          /* Layer 1 - diagonal flow */
          @keyframes layer-drift-1 {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg);
            }
            33% {
              transform: translate(12%, -8%) rotate(4deg);
            }
            66% {
              transform: translate(-6%, 10%) rotate(-3deg);
            }
          }
          
          /* Layer 2 - counter flow */
          @keyframes layer-drift-2 {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg);
            }
            50% {
              transform: translate(-10%, -6%) rotate(-5deg);
            }
          }
          
          /* Layer 3 - circular drift */
          @keyframes layer-drift-3 {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg);
            }
            25% {
              transform: translate(7%, 7%) rotate(2deg);
            }
            50% {
              transform: translate(0%, 12%) rotate(0deg);
            }
            75% {
              transform: translate(-7%, 5%) rotate(-2deg);
            }
          }
          
          /* Layer breathing opacity */
          @keyframes layer-opacity {
            0%, 100% {
              opacity: 0.75;
            }
            50% {
              opacity: 1;
            }
          }
          
          /* Pulse rotation - the wave traveling through space */
          @keyframes pulse-rotate {
            from {
              transform: rotate(0deg);
            }
            to {
              transform: rotate(360deg);
            }
          }
          
          /* Pulse breathing - intensity variation */
          @keyframes pulse-breathe {
            0%, 100% {
              opacity: 0.45;
              filter: blur(70px);
            }
            50% {
              opacity: 0.85;
              filter: blur(55px);
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
