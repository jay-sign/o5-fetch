import { forwardRef, memo } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * Premium aurora gradient animation for live thinking states.
 * 
 * DESIGN PHILOSOPHY:
 * - Multi-color aurora (teal → cyan → violet → rose) that blends organically
 * - Synchronized wave motion - all layers breathe together
 * - Asymmetric positioning for natural, non-repetitive feel
 * - Luminance pulse that follows the wave rhythm
 * 
 * MODES:
 * - chat: Subtle cool tones (neutral → teal → subtle violet)
 * - research: Rich aurora spectrum (teal → cyan → violet → rose)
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
        {/* Aurora container with synchronized animation */}
        <div className={cn(
          "aurora-container",
          isResearch ? "aurora-container--research" : "aurora-container--chat"
        )}>
          {/* Primary wave - teal/emerald (bottom-left origin) */}
          <div className="aurora-blob aurora-blob-1" />
          
          {/* Secondary wave - cyan/sky (top-right origin) */}
          <div className="aurora-blob aurora-blob-2" />
          
          {/* Tertiary wave - violet/purple (center drift) */}
          <div className="aurora-blob aurora-blob-3" />
          
          {/* Accent wave - rose/warm (subtle warmth) */}
          <div className="aurora-blob aurora-blob-4" />
          
          {/* Luminance overlay - synchronized breathing */}
          <div className="aurora-luminance" />
        </div>

        <style>{`
          /* ============================================
             AURORA LIVE THINKING - Premium Flowing Design
             
             SYNCHRONIZED TIMING:
             All animations share a base rhythm of 8s
             - Blobs: 8s, 10s, 12s, 14s (harmonic multiples)
             - Luminance: 4s (half-beat for breathing)
             
             COLOR PALETTE:
             Chat: Neutral grays with subtle teal hints
             Research: Teal → Cyan → Violet → Rose spectrum
             ============================================ */

          .aurora-container {
            position: absolute;
            inset: -50%;
            width: 200%;
            height: 200%;
            filter: blur(60px);
            will-change: transform;
            animation: aurora-rotate 60s linear infinite;
          }

          .aurora-container--chat {
            opacity: 0.7;
          }

          .aurora-container--research {
            opacity: 0.85;
          }

          /* Base blob styling */
          .aurora-blob {
            position: absolute;
            border-radius: 50%;
            mix-blend-mode: screen;
            will-change: transform, opacity;
          }

          /* ============================================
             CHAT MODE - Subtle, professional
             ============================================ */
          .aurora-container--chat .aurora-blob-1 {
            width: 70%;
            height: 70%;
            left: -10%;
            bottom: -20%;
            background: radial-gradient(
              circle at 30% 70%,
              hsla(180, 15%, 50%, 0.25) 0%,
              hsla(180, 10%, 45%, 0.12) 40%,
              transparent 70%
            );
            animation: aurora-wave-1 8s ease-in-out infinite;
          }

          .aurora-container--chat .aurora-blob-2 {
            width: 60%;
            height: 60%;
            right: -15%;
            top: -10%;
            background: radial-gradient(
              circle at 70% 30%,
              hsla(200, 12%, 55%, 0.2) 0%,
              hsla(210, 10%, 50%, 0.08) 50%,
              transparent 75%
            );
            animation: aurora-wave-2 10s ease-in-out infinite;
          }

          .aurora-container--chat .aurora-blob-3 {
            width: 50%;
            height: 50%;
            left: 25%;
            top: 25%;
            background: radial-gradient(
              circle at center,
              hsla(240, 10%, 55%, 0.15) 0%,
              hsla(250, 8%, 50%, 0.06) 50%,
              transparent 70%
            );
            animation: aurora-wave-3 12s ease-in-out infinite;
          }

          .aurora-container--chat .aurora-blob-4 {
            width: 40%;
            height: 40%;
            right: 20%;
            bottom: 15%;
            background: radial-gradient(
              circle at center,
              hsla(0, 0%, 60%, 0.1) 0%,
              transparent 60%
            );
            animation: aurora-wave-4 14s ease-in-out infinite;
          }

          /* ============================================
             RESEARCH MODE - Rich aurora spectrum
             ============================================ */
          .aurora-container--research .aurora-blob-1 {
            width: 80%;
            height: 80%;
            left: -15%;
            bottom: -25%;
            background: radial-gradient(
              circle at 30% 70%,
              hsla(170, 65%, 45%, 0.4) 0%,
              hsla(175, 55%, 40%, 0.2) 35%,
              hsla(180, 45%, 35%, 0.08) 60%,
              transparent 80%
            );
            animation: aurora-wave-1 8s ease-in-out infinite;
          }

          .aurora-container--research .aurora-blob-2 {
            width: 70%;
            height: 70%;
            right: -20%;
            top: -15%;
            background: radial-gradient(
              circle at 70% 30%,
              hsla(195, 70%, 50%, 0.35) 0%,
              hsla(200, 60%, 45%, 0.18) 40%,
              hsla(210, 50%, 40%, 0.06) 65%,
              transparent 85%
            );
            animation: aurora-wave-2 10s ease-in-out infinite;
          }

          .aurora-container--research .aurora-blob-3 {
            width: 65%;
            height: 65%;
            left: 20%;
            top: 15%;
            background: radial-gradient(
              circle at 40% 50%,
              hsla(265, 55%, 55%, 0.3) 0%,
              hsla(275, 45%, 50%, 0.15) 40%,
              hsla(280, 35%, 45%, 0.05) 65%,
              transparent 80%
            );
            animation: aurora-wave-3 12s ease-in-out infinite;
          }

          .aurora-container--research .aurora-blob-4 {
            width: 50%;
            height: 50%;
            right: 10%;
            bottom: 5%;
            background: radial-gradient(
              circle at 60% 60%,
              hsla(330, 50%, 55%, 0.22) 0%,
              hsla(340, 40%, 50%, 0.1) 45%,
              transparent 70%
            );
            animation: aurora-wave-4 14s ease-in-out infinite;
          }

          /* Luminance breathing overlay */
          .aurora-luminance {
            position: absolute;
            inset: 0;
            background: radial-gradient(
              ellipse 100% 80% at 50% 60%,
              hsla(0, 0%, 100%, 0.03) 0%,
              transparent 60%
            );
            animation: aurora-breathe 4s ease-in-out infinite;
          }

          /* ============================================
             SYNCHRONIZED KEYFRAME ANIMATIONS
             
             Wave animations use same easing curve for sync
             Timing is harmonic: 8s base with 2s increments
             Movement is asymmetric but rhythmic
             ============================================ */

          /* Slow rotation of entire aurora field */
          @keyframes aurora-rotate {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }

          /* Wave 1 - Primary rhythm (8s base) */
          @keyframes aurora-wave-1 {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.8;
            }
            25% {
              transform: translate(8%, -5%) scale(1.08);
              opacity: 1;
            }
            50% {
              transform: translate(12%, -12%) scale(0.95);
              opacity: 0.85;
            }
            75% {
              transform: translate(5%, -8%) scale(1.05);
              opacity: 0.95;
            }
          }

          /* Wave 2 - Counter rhythm (10s, offset motion) */
          @keyframes aurora-wave-2 {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.75;
            }
            30% {
              transform: translate(-10%, 8%) scale(1.1);
              opacity: 0.95;
            }
            60% {
              transform: translate(-6%, 15%) scale(0.92);
              opacity: 0.8;
            }
            85% {
              transform: translate(-3%, 5%) scale(1.03);
              opacity: 0.88;
            }
          }

          /* Wave 3 - Tertiary rhythm (12s, circular drift) */
          @keyframes aurora-wave-3 {
            0%, 100% {
              transform: translate(0%, 0%) scale(1) rotate(0deg);
              opacity: 0.7;
            }
            33% {
              transform: translate(-8%, -6%) scale(1.12) rotate(5deg);
              opacity: 0.9;
            }
            66% {
              transform: translate(6%, -10%) scale(0.88) rotate(-3deg);
              opacity: 0.75;
            }
          }

          /* Wave 4 - Accent rhythm (14s, subtle pulse) */
          @keyframes aurora-wave-4 {
            0%, 100% {
              transform: translate(0%, 0%) scale(1);
              opacity: 0.6;
            }
            40% {
              transform: translate(5%, -8%) scale(1.15);
              opacity: 0.85;
            }
            70% {
              transform: translate(-5%, -4%) scale(0.9);
              opacity: 0.65;
            }
          }

          /* Luminance breathing - syncs with wave rhythm */
          @keyframes aurora-breathe {
            0%, 100% {
              opacity: 0.5;
              transform: scale(1);
            }
            50% {
              opacity: 1;
              transform: scale(1.05);
            }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
