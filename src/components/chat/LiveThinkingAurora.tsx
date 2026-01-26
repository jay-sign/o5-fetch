 import { forwardRef, memo } from 'react';
 import { cn } from '@/lib/utils';
 import type { ResponseMode } from '@/types/conversation';
 
 interface LiveThinkingAuroraProps {
   mode: ResponseMode;
   isActive?: boolean;
   className?: string;
 }
 
 /**
  * LATENT GRADIENT SPACE SYSTEM
  * 
  * PHILOSOPHY:
  * Thinking exists in a continuous latent space of gradient colors.
  * This space flows through our viewport at a constant base velocity.
  * A luminance wave periodically propagates through the space,
  * locally accelerating the gradient flow and intensifying colors.
  * 
  * SYSTEM ARCHITECTURE:
  * 
  * 1. GRADIENT FIELD LAYER
  *    - Continuous multi-stop gradient mesh
  *    - Base flow velocity (slow, continuous)
  *    - Color stops smoothly interpolate
  * 
  * 2. LUMINANCE WAVE LAYER
  *    - Traveling wave of brightness
  *    - Uses additive blending (screen/lighten)
  *    - Moves independently across the field
  * 
  * 3. FLOW ACCELERATION MECHANISM
  *    - When lume wave overlaps gradient field → speed multiplier
  *    - Achieved via synchronized animation timing functions
  *    - Easing curves create acceleration/deceleration
  * 
  * 4. COLOR SYSTEM
  *    - Chat: Cool silvers → slate → steel (monochromatic flow)
  *    - Research: Teal → cyan → blue → violet → emerald (chromatic journey)
  */
 export const LiveThinkingAurora = memo(forwardRef<HTMLDivElement, LiveThinkingAuroraProps>(
   function LiveThinkingAurora({ mode, isActive = true, className }, ref) {
     const isResearch = mode === 'research';
     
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
         <div className={cn(
           "latent-space",
           isResearch ? "latent-space--research" : "latent-space--chat"
         )}>
           {/* LAYER 1: Gradient field - the latent color space */}
           <div className="gradient-field" />
           
           {/* LAYER 2: Secondary field for depth/complexity */}
           <div className="gradient-field-depth" />
           
           {/* LAYER 3: Luminance wave - the traveling brightness */}
           <div className="lume-wave" />
           
           {/* LAYER 4: Reflection wave - trailing luminance */}
           <div className="lume-reflection" />
         </div>
 
         <style>{`
           /* ================================================================
              SYSTEM FOUNDATION
              ================================================================ */
           
           .latent-space {
             position: absolute;
             inset: -80%;
             width: 260%;
             height: 260%;
           }
 
           .gradient-field,
           .gradient-field-depth,
           .lume-wave,
           .lume-reflection {
             position: absolute;
             inset: 0;
             will-change: transform;
           }
 
           /* ================================================================
              CHAT MODE - Monochromatic silver flow
              ================================================================ */
           
           /* PRIMARY GRADIENT FIELD */
           .latent-space--chat .gradient-field {
             background: 
               conic-gradient(
                 from 0deg at 50% 50%,
                 hsl(210, 18%, 16%) 0deg,
                 hsl(205, 22%, 20%) 60deg,
                 hsl(215, 20%, 24%) 120deg,
                 hsl(200, 25%, 22%) 180deg,
                 hsl(220, 22%, 18%) 240deg,
                 hsl(210, 20%, 20%) 300deg,
                 hsl(210, 18%, 16%) 360deg
               );
             filter: blur(80px);
             animation: 
               field-flow-base 16s linear infinite,
               field-accelerate 8s cubic-bezier(0.65, 0, 0.35, 1) infinite;
           }
           
           /* DEPTH FIELD - adds complexity */
           .latent-space--chat .gradient-field-depth {
             background: 
               radial-gradient(
                 ellipse 120% 80% at 30% 40%,
                 hsl(215, 25%, 22%) 0%,
                 hsl(205, 20%, 18%) 40%,
                 transparent 70%
               ),
               radial-gradient(
                 ellipse 100% 90% at 70% 60%,
                 hsl(200, 22%, 20%) 0%,
                 hsl(220, 18%, 16%) 40%,
                 transparent 70%
               );
             filter: blur(60px);
             animation: 
               field-flow-base 16s linear infinite reverse,
               field-accelerate 8s cubic-bezier(0.65, 0, 0.35, 1) infinite;
             animation-delay: -8s, 0s;
           }
           
           /* LUMINANCE WAVE - traveling brightness */
           .latent-space--chat .lume-wave {
             background: 
               radial-gradient(
                 ellipse 35% 60% at 50% 50%,
                 hsla(210, 35%, 70%, 0.6) 0%,
                 hsla(205, 30%, 55%, 0.35) 40%,
                 transparent 70%
               );
             filter: blur(50px);
             mix-blend-mode: screen;
             animation: lume-travel 8s cubic-bezier(0.65, 0, 0.35, 1) infinite;
           }
           
           /* REFLECTION WAVE - trailing glow */
           .latent-space--chat .lume-reflection {
             background: 
               radial-gradient(
                 ellipse 50% 70% at 50% 50%,
                 hsla(215, 25%, 60%, 0.25) 0%,
                 hsla(210, 20%, 45%, 0.12) 50%,
                 transparent 80%
               );
             filter: blur(70px);
             mix-blend-mode: screen;
             animation: lume-travel 8s cubic-bezier(0.65, 0, 0.35, 1) infinite;
             animation-delay: -1s;
           }
 
           /* ================================================================
              RESEARCH MODE - Chromatic color journey
              ================================================================ */
           
           /* PRIMARY GRADIENT FIELD */
           .latent-space--research .gradient-field {
             background: 
               conic-gradient(
                 from 0deg at 50% 50%,
                 hsl(165, 45%, 22%) 0deg,
                 hsl(175, 50%, 26%) 45deg,
                 hsl(185, 55%, 30%) 90deg,
                 hsl(200, 50%, 32%) 135deg,
                 hsl(220, 48%, 30%) 180deg,
                 hsl(255, 45%, 28%) 225deg,
                 hsl(270, 40%, 26%) 270deg,
                 hsl(155, 48%, 24%) 315deg,
                 hsl(165, 45%, 22%) 360deg
               );
             filter: blur(75px);
             animation: 
               field-flow-base 12s linear infinite,
               field-accelerate 6s cubic-bezier(0.65, 0, 0.35, 1) infinite;
           }
           
           /* DEPTH FIELD */
           .latent-space--research .gradient-field-depth {
             background: 
               radial-gradient(
                 ellipse 130% 90% at 35% 45%,
                 hsl(180, 50%, 28%) 0%,
                 hsl(195, 45%, 24%) 35%,
                 transparent 65%
               ),
               radial-gradient(
                 ellipse 110% 95% at 65% 55%,
                 hsl(240, 48%, 30%) 0%,
                 hsl(260, 42%, 26%) 35%,
                 transparent 65%
               );
             filter: blur(55px);
             animation: 
               field-flow-base 12s linear infinite reverse,
               field-accelerate 6s cubic-bezier(0.65, 0, 0.35, 1) infinite;
             animation-delay: -6s, 0s;
           }
           
           /* LUMINANCE WAVE */
           .latent-space--research .lume-wave {
             background: 
               radial-gradient(
                 ellipse 40% 65% at 50% 50%,
                 hsla(180, 60%, 65%, 0.7) 0%,
                 hsla(195, 55%, 55%, 0.4) 35%,
                 transparent 70%
               );
             filter: blur(45px);
             mix-blend-mode: screen;
             animation: lume-travel 6s cubic-bezier(0.65, 0, 0.35, 1) infinite;
           }
           
           /* REFLECTION WAVE */
           .latent-space--research .lume-reflection {
             background: 
               radial-gradient(
                 ellipse 55% 75% at 50% 50%,
                 hsla(190, 50%, 60%, 0.3) 0%,
                 hsla(200, 45%, 50%, 0.15) 45%,
                 transparent 75%
               );
             filter: blur(65px);
             mix-blend-mode: screen;
             animation: lume-travel 6s cubic-bezier(0.65, 0, 0.35, 1) infinite;
             animation-delay: -0.8s;
           }
 
           /* ================================================================
              ANIMATION SYSTEM
              
              Key insight: field-flow-base provides constant rotation.
              field-accelerate modulates the rotation speed via scale changes.
              lume-travel creates the traveling wave effect.
              All synchronized via timing and easing curves.
              ================================================================ */
           
           /* Base continuous flow - constant rotation */
           @keyframes field-flow-base {
             from {
               transform: rotate(0deg) scale(1);
             }
             to {
               transform: rotate(360deg) scale(1);
             }
           }
           
           /* Acceleration modulation - synced with lume wave
              When lume is present (25-60%), field "speeds up" via scale */
           @keyframes field-accelerate {
             0% {
               transform: scale(1) translateZ(0);
             }
             /* Lume approaching - slight anticipation */
             20% {
               transform: scale(1.02) translateZ(0);
             }
             /* Lume peak - maximum acceleration */
             40% {
               transform: scale(1.15) translateZ(0);
             }
             /* Lume passing - deceleration */
             60% {
               transform: scale(1.05) translateZ(0);
             }
             /* Return to base */
             80% {
               transform: scale(1) translateZ(0);
             }
             100% {
               transform: scale(1) translateZ(0);
             }
           }
           
           /* Luminance wave travel - sweeps across the space */
           @keyframes lume-travel {
             0% {
               transform: translateX(-120%) translateY(20%) scale(0.7);
               opacity: 0;
             }
             /* Wave enters */
             15% {
               transform: translateX(-60%) translateY(10%) scale(0.95);
               opacity: 0.5;
             }
             /* Wave peak - center of viewport */
             40% {
               transform: translateX(0%) translateY(0%) scale(1.2);
               opacity: 1;
             }
             /* Wave exiting */
             65% {
               transform: translateX(60%) translateY(-10%) scale(0.95);
               opacity: 0.5;
             }
             /* Wave gone - rest period */
             85% {
               transform: translateX(120%) translateY(-20%) scale(0.7);
               opacity: 0;
             }
             100% {
               transform: translateX(120%) translateY(-20%) scale(0.7);
               opacity: 0;
             }
           }
         `}</style>
       </div>
     );
   }
 ));
 
 LiveThinkingAurora.displayName = 'LiveThinkingAurora';