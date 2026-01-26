import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * LATENT SPACE AURORA
 * 
 * PHILOSOPHY:
 * Imagine a vast, continuous space of colors - a latent space where every
 * point represents a unique gradient. Our animation is a journey through
 * this space, smoothly transitioning between infinite color combinations.
 * 
 * THE LUME PULSE:
 * A wave of luminance that accelerates our journey through the color space.
 * When it passes, colors shift faster, then gracefully return to normal flow.
 * 
 * STRUCTURE:
 * 1. Color Field Layers - Overlapping gradient fields that shift through hue space
 * 2. Flow Vectors - Direction of travel through the latent space
 * 3. Lume Wave - Traveling brightness that accelerates color transitions
 * 4. Depth Harmonics - Layers at different speeds for organic parallax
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
        {/* The Aurora Stage */}
        <div className={cn(
          "latent-aurora",
          isResearch ? "latent-aurora--research" : "latent-aurora--chat"
        )}>
          {/* Primary color field - slowest, base layer */}
          <div className="color-field field-primary" />
          
          {/* Secondary color field - medium speed, complementary hues */}
          <div className="color-field field-secondary" />
          
          {/* Tertiary color field - faster, accent colors */}
          <div className="color-field field-tertiary" />
          
          {/* Quaternary field - creates depth */}
          <div className="color-field field-quaternary" />
          
          {/* The Lume Wave - traveling luminance pulse */}
          <div className="lume-wave" />
          
          {/* Ambient glow - soft central presence */}
          <div className="ambient-glow" />
        </div>

        <style>{`
          /* ================================================
             LATENT AURORA - Base Container
             ================================================ */
          
          .latent-aurora {
            position: absolute;
            inset: -50%;
            width: 200%;
            height: 200%;
          }
          
          .color-field {
            position: absolute;
            inset: 0;
            mix-blend-mode: screen;
            will-change: transform, filter;
          }
          
          .lume-wave {
            position: absolute;
            inset: 0;
            mix-blend-mode: overlay;
            will-change: transform, opacity;
          }
          
          .ambient-glow {
            position: absolute;
            inset: 0;
            will-change: transform, opacity;
          }

          /* ================================================
             RESEARCH MODE - Rich Multi-Hue Journey
             Traveling through: Teal → Cyan → Blue → Violet → 
             Purple → Magenta → Rose → Coral → Amber → Emerald
             ================================================ */
          
          /* Primary Field: Teal-Cyan-Blue spectrum */
          .latent-aurora--research .field-primary {
            background: 
              radial-gradient(
                ellipse 80% 60% at 20% 30%,
                hsla(175, 70%, 45%, 0.35) 0%,
                hsla(185, 75%, 50%, 0.25) 25%,
                hsla(195, 70%, 48%, 0.20) 45%,
                hsla(210, 65%, 52%, 0.15) 65%,
                transparent 85%
              ),
              radial-gradient(
                ellipse 70% 80% at 80% 70%,
                hsla(220, 68%, 55%, 0.30) 0%,
                hsla(230, 62%, 52%, 0.22) 30%,
                hsla(200, 58%, 48%, 0.15) 55%,
                transparent 80%
              );
            filter: blur(40px);
            animation: field-drift-1 12s ease-in-out infinite;
          }
          
          /* Secondary Field: Violet-Purple-Magenta spectrum */
          .latent-aurora--research .field-secondary {
            background: 
              radial-gradient(
                ellipse 75% 70% at 70% 25%,
                hsla(260, 65%, 55%, 0.32) 0%,
                hsla(275, 70%, 52%, 0.24) 30%,
                hsla(290, 65%, 50%, 0.18) 50%,
                hsla(310, 60%, 48%, 0.12) 70%,
                transparent 88%
              ),
              radial-gradient(
                ellipse 65% 75% at 25% 75%,
                hsla(280, 62%, 50%, 0.28) 0%,
                hsla(300, 58%, 48%, 0.20) 35%,
                hsla(320, 55%, 52%, 0.14) 60%,
                transparent 85%
              );
            filter: blur(45px);
            animation: field-drift-2 10s ease-in-out infinite;
          }
          
          /* Tertiary Field: Rose-Coral-Amber warm accents */
          .latent-aurora--research .field-tertiary {
            background: 
              radial-gradient(
                ellipse 60% 65% at 85% 50%,
                hsla(340, 65%, 52%, 0.28) 0%,
                hsla(15, 70%, 55%, 0.22) 25%,
                hsla(35, 75%, 52%, 0.16) 50%,
                hsla(45, 70%, 50%, 0.10) 70%,
                transparent 90%
              ),
              radial-gradient(
                ellipse 55% 60% at 15% 45%,
                hsla(350, 60%, 50%, 0.25) 0%,
                hsla(10, 65%, 52%, 0.18) 30%,
                hsla(25, 68%, 50%, 0.12) 55%,
                transparent 82%
              );
            filter: blur(38px);
            animation: field-drift-3 8s ease-in-out infinite;
          }
          
          /* Quaternary Field: Emerald-Teal completing the loop */
          .latent-aurora--research .field-quaternary {
            background: 
              radial-gradient(
                ellipse 70% 55% at 40% 80%,
                hsla(155, 65%, 45%, 0.30) 0%,
                hsla(165, 70%, 48%, 0.22) 30%,
                hsla(175, 65%, 50%, 0.16) 55%,
                hsla(185, 60%, 48%, 0.10) 75%,
                transparent 92%
              ),
              radial-gradient(
                ellipse 50% 65% at 60% 15%,
                hsla(150, 62%, 48%, 0.26) 0%,
                hsla(160, 68%, 45%, 0.18) 35%,
                hsla(170, 64%, 50%, 0.12) 60%,
                transparent 85%
              );
            filter: blur(42px);
            animation: field-drift-4 14s ease-in-out infinite;
          }
          
          /* Lume Wave - Luminance pulse that accelerates color journey */
          .latent-aurora--research .lume-wave {
            background: 
              linear-gradient(
                105deg,
                transparent 0%,
                transparent 30%,
                hsla(180, 50%, 80%, 0.08) 38%,
                hsla(200, 60%, 85%, 0.18) 44%,
                hsla(220, 70%, 90%, 0.28) 48%,
                hsla(240, 65%, 88%, 0.22) 52%,
                hsla(260, 55%, 82%, 0.15) 58%,
                hsla(280, 45%, 78%, 0.08) 65%,
                transparent 75%,
                transparent 100%
              );
            filter: blur(30px);
            animation: lume-pulse 6s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }
          
          /* Ambient Glow - Soft breathing presence */
          .latent-aurora--research .ambient-glow {
            background: radial-gradient(
              ellipse 100% 80% at 50% 50%,
              hsla(195, 55%, 60%, 0.12) 0%,
              hsla(210, 50%, 55%, 0.08) 30%,
              hsla(225, 45%, 50%, 0.04) 55%,
              transparent 75%
            );
            filter: blur(50px);
            animation: ambient-breathe 4s ease-in-out infinite;
          }

          /* ================================================
             CHAT MODE - Elegant Silver-Blue Journey
             Subtle but still alive with color movement
             ================================================ */
          
          .latent-aurora--chat .field-primary {
            background: 
              radial-gradient(
                ellipse 80% 65% at 25% 35%,
                hsla(210, 30%, 60%, 0.22) 0%,
                hsla(220, 35%, 58%, 0.16) 30%,
                hsla(230, 28%, 55%, 0.11) 55%,
                transparent 80%
              ),
              radial-gradient(
                ellipse 70% 75% at 75% 65%,
                hsla(200, 32%, 58%, 0.20) 0%,
                hsla(215, 28%, 55%, 0.14) 35%,
                hsla(225, 25%, 52%, 0.09) 60%,
                transparent 85%
              );
            filter: blur(40px);
            animation: field-drift-1 15s ease-in-out infinite;
          }
          
          .latent-aurora--chat .field-secondary {
            background: 
              radial-gradient(
                ellipse 72% 68% at 65% 30%,
                hsla(235, 28%, 58%, 0.18) 0%,
                hsla(245, 32%, 55%, 0.13) 35%,
                hsla(255, 26%, 52%, 0.08) 60%,
                transparent 85%
              ),
              radial-gradient(
                ellipse 60% 70% at 30% 70%,
                hsla(225, 30%, 56%, 0.16) 0%,
                hsla(240, 25%, 53%, 0.11) 40%,
                transparent 80%
              );
            filter: blur(45px);
            animation: field-drift-2 12s ease-in-out infinite;
          }
          
          .latent-aurora--chat .field-tertiary {
            background: 
              radial-gradient(
                ellipse 65% 60% at 80% 50%,
                hsla(195, 35%, 60%, 0.16) 0%,
                hsla(205, 30%, 57%, 0.11) 35%,
                hsla(215, 26%, 54%, 0.07) 60%,
                transparent 85%
              ),
              radial-gradient(
                ellipse 55% 65% at 20% 45%,
                hsla(190, 32%, 58%, 0.14) 0%,
                hsla(200, 28%, 55%, 0.09) 40%,
                transparent 78%
              );
            filter: blur(38px);
            animation: field-drift-3 10s ease-in-out infinite;
          }
          
          .latent-aurora--chat .field-quaternary {
            background: 
              radial-gradient(
                ellipse 68% 55% at 45% 75%,
                hsla(180, 28%, 56%, 0.15) 0%,
                hsla(190, 32%, 54%, 0.10) 35%,
                hsla(200, 26%, 52%, 0.06) 60%,
                transparent 85%
              ),
              radial-gradient(
                ellipse 52% 62% at 55% 20%,
                hsla(175, 30%, 55%, 0.13) 0%,
                hsla(185, 26%, 52%, 0.08) 40%,
                transparent 80%
              );
            filter: blur(42px);
            animation: field-drift-4 18s ease-in-out infinite;
          }
          
          .latent-aurora--chat .lume-wave {
            background: 
              linear-gradient(
                100deg,
                transparent 0%,
                transparent 32%,
                hsla(210, 35%, 75%, 0.06) 40%,
                hsla(220, 40%, 80%, 0.14) 46%,
                hsla(230, 45%, 85%, 0.18) 50%,
                hsla(220, 40%, 80%, 0.14) 54%,
                hsla(210, 35%, 75%, 0.06) 62%,
                transparent 72%,
                transparent 100%
              );
            filter: blur(35px);
            animation: lume-pulse 8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }
          
          .latent-aurora--chat .ambient-glow {
            background: radial-gradient(
              ellipse 100% 80% at 50% 50%,
              hsla(215, 30%, 62%, 0.10) 0%,
              hsla(225, 26%, 58%, 0.06) 35%,
              hsla(235, 22%, 54%, 0.03) 60%,
              transparent 80%
            );
            filter: blur(50px);
            animation: ambient-breathe 5s ease-in-out infinite;
          }

          /* ================================================
             KEYFRAME ANIMATIONS - The Journey Through Latent Space
             ================================================ */
          
          /* Field Drift 1 - Slow, sweeping primary motion */
          @keyframes field-drift-1 {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg) scale(1);
            }
            25% {
              transform: translate(8%, -5%) rotate(2deg) scale(1.05);
            }
            50% {
              transform: translate(15%, 3%) rotate(-1deg) scale(0.98);
            }
            75% {
              transform: translate(5%, 8%) rotate(1.5deg) scale(1.03);
            }
          }
          
          /* Field Drift 2 - Counter-rotation for depth */
          @keyframes field-drift-2 {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg) scale(1);
            }
            20% {
              transform: translate(-6%, 7%) rotate(-2.5deg) scale(1.04);
            }
            45% {
              transform: translate(-12%, -4%) rotate(1deg) scale(0.97);
            }
            70% {
              transform: translate(-3%, -8%) rotate(-1.5deg) scale(1.02);
            }
            90% {
              transform: translate(4%, 3%) rotate(0.5deg) scale(1.01);
            }
          }
          
          /* Field Drift 3 - Faster accent movement */
          @keyframes field-drift-3 {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg) scale(1);
            }
            15% {
              transform: translate(10%, 5%) rotate(3deg) scale(1.06);
            }
            35% {
              transform: translate(5%, -10%) rotate(-2deg) scale(0.96);
            }
            55% {
              transform: translate(-8%, -3%) rotate(1.5deg) scale(1.04);
            }
            75% {
              transform: translate(-4%, 8%) rotate(-1deg) scale(0.99);
            }
            90% {
              transform: translate(3%, 2%) rotate(0.5deg) scale(1.02);
            }
          }
          
          /* Field Drift 4 - Slow, grounding motion */
          @keyframes field-drift-4 {
            0%, 100% {
              transform: translate(0%, 0%) rotate(0deg) scale(1);
            }
            30% {
              transform: translate(-5%, 6%) rotate(-1.5deg) scale(1.03);
            }
            60% {
              transform: translate(7%, -4%) rotate(2deg) scale(0.98);
            }
            85% {
              transform: translate(2%, 3%) rotate(-0.5deg) scale(1.01);
            }
          }
          
          /* Lume Pulse - The luminance wave that accelerates the journey */
          @keyframes lume-pulse {
            0% {
              transform: translateX(-120%) scaleX(0.8) scaleY(1);
              opacity: 0;
            }
            10% {
              transform: translateX(-80%) scaleX(1) scaleY(1.05);
              opacity: 0.6;
            }
            30% {
              transform: translateX(-30%) scaleX(1.2) scaleY(1.1);
              opacity: 1;
            }
            50% {
              transform: translateX(10%) scaleX(1.3) scaleY(1.15);
              opacity: 1;
            }
            70% {
              transform: translateX(50%) scaleX(1.2) scaleY(1.1);
              opacity: 0.9;
            }
            90% {
              transform: translateX(100%) scaleX(1) scaleY(1.05);
              opacity: 0.5;
            }
            100% {
              transform: translateX(140%) scaleX(0.8) scaleY(1);
              opacity: 0;
            }
          }
          
          /* Ambient Breathe - Soft, ever-present life */
          @keyframes ambient-breathe {
            0%, 100% {
              transform: scale(0.95);
              opacity: 0.7;
            }
            50% {
              transform: scale(1.08);
              opacity: 1;
            }
          }

          /* ================================================
             COLOR MORPHING - Hue shifting for latent space feel
             Applied via filter for smooth transitions
             ================================================ */
          
          .latent-aurora--research .field-primary {
            animation: field-drift-1 12s ease-in-out infinite,
                       hue-journey-1 20s linear infinite;
          }
          
          .latent-aurora--research .field-secondary {
            animation: field-drift-2 10s ease-in-out infinite,
                       hue-journey-2 16s linear infinite;
          }
          
          .latent-aurora--research .field-tertiary {
            animation: field-drift-3 8s ease-in-out infinite,
                       hue-journey-3 12s linear infinite;
          }
          
          .latent-aurora--research .field-quaternary {
            animation: field-drift-4 14s ease-in-out infinite,
                       hue-journey-4 24s linear infinite;
          }
          
          /* Hue journeys - traveling through color space */
          @keyframes hue-journey-1 {
            0% { filter: blur(40px) hue-rotate(0deg); }
            25% { filter: blur(42px) hue-rotate(25deg); }
            50% { filter: blur(38px) hue-rotate(50deg); }
            75% { filter: blur(41px) hue-rotate(25deg); }
            100% { filter: blur(40px) hue-rotate(0deg); }
          }
          
          @keyframes hue-journey-2 {
            0% { filter: blur(45px) hue-rotate(0deg); }
            33% { filter: blur(43px) hue-rotate(-30deg); }
            66% { filter: blur(47px) hue-rotate(-60deg); }
            100% { filter: blur(45px) hue-rotate(0deg); }
          }
          
          @keyframes hue-journey-3 {
            0% { filter: blur(38px) hue-rotate(0deg); }
            20% { filter: blur(40px) hue-rotate(40deg); }
            40% { filter: blur(36px) hue-rotate(80deg); }
            60% { filter: blur(39px) hue-rotate(40deg); }
            80% { filter: blur(37px) hue-rotate(20deg); }
            100% { filter: blur(38px) hue-rotate(0deg); }
          }
          
          @keyframes hue-journey-4 {
            0% { filter: blur(42px) hue-rotate(0deg); }
            50% { filter: blur(40px) hue-rotate(-45deg); }
            100% { filter: blur(42px) hue-rotate(0deg); }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
