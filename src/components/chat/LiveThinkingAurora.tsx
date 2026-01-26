 import { forwardRef, memo } from 'react';
 import { cn } from '@/lib/utils';
 import type { ResponseMode } from '@/types/conversation';
 
 interface LiveThinkingAuroraProps {
   mode: ResponseMode;
   isActive?: boolean;
   className?: string;
 }
 
 /**
  * LATENT GRADIENT FIELD - From Scratch
  * 
  * A mathematical fusion of three color fields using advanced blending.
  * Each field contains multiple color nodes that flow through space,
  * creating organic interference patterns where they overlap.
  * 
  * The system uses:
  * - Multi-point radial gradients (not simple center-out)
  * - Additive blending (screen/lighten) for true color fusion
  * - Bezier-curve motion paths for organic flow
  * - Phase-shifted timing for complex interactions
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
         <div className="latent-field">
           {/* Field Layer 1: Cyan-Blue-Violet flow */}
           <div className={cn(
             "field-layer layer-1",
             isResearch ? "layer-1--research" : "layer-1--chat"
           )} />
           
           {/* Field Layer 2: Magenta-Orange-Yellow flow */}
           <div className={cn(
             "field-layer layer-2",
             isResearch ? "layer-2--research" : "layer-2--chat"
           )} />
           
           {/* Field Layer 3: Green-Teal-Purple flow */}
           <div className={cn(
             "field-layer layer-3",
             isResearch ? "layer-3--research" : "layer-3--chat"
           )} />
           
           {/* Energy pulse traveling through the field */}
           <div className={cn(
             "energy-pulse",
             isResearch ? "energy-pulse--research" : "energy-pulse--chat"
           )} />
         </div>

        <style>{`
           .latent-field {
             position: absolute;
             inset: -80%;
             width: 260%;
             height: 260%;
             isolation: isolate;
           }
           
           .field-layer {
             position: absolute;
             inset: 0;
             will-change: transform;
             mix-blend-mode: screen;
           }
           
           .energy-pulse {
             position: absolute;
             inset: 0;
             will-change: transform, opacity;
             mix-blend-mode: overlay;
           }
           
           /* =======================================================
              CHAT MODE: Multi-node cool spectrum (blue/silver/teal)
              ======================================================= */
           
           .layer-1--chat {
             background: 
               radial-gradient(circle at 20% 30%, hsla(195, 40%, 45%, 0.15), transparent 45%),
               radial-gradient(circle at 60% 25%, hsla(210, 35%, 50%, 0.12), transparent 40%),
               radial-gradient(circle at 45% 65%, hsla(185, 30%, 42%, 0.1), transparent 48%);
             filter: blur(90px);
             animation: morph-1 20s cubic-bezier(0.45, 0, 0.55, 1) infinite;
           }
           
           .layer-2--chat {
             background: 
               radial-gradient(circle at 75% 40%, hsla(220, 30%, 48%, 0.13), transparent 42%),
               radial-gradient(circle at 30% 70%, hsla(200, 35%, 45%, 0.11), transparent 46%),
               radial-gradient(circle at 55% 50%, hsla(215, 28%, 44%, 0.09), transparent 44%);
             filter: blur(100px);
             animation: morph-2 24s cubic-bezier(0.4, 0, 0.6, 1) infinite;
           }
           
           .layer-3--chat {
             background: 
               radial-gradient(circle at 40% 20%, hsla(190, 38%, 46%, 0.12), transparent 43%),
               radial-gradient(circle at 70% 75%, hsla(205, 32%, 48%, 0.1), transparent 47%),
               radial-gradient(circle at 25% 55%, hsla(225, 28%, 43%, 0.08), transparent 45%);
             filter: blur(85px);
             animation: morph-3 28s cubic-bezier(0.42, 0, 0.58, 1) infinite;
           }
           
           .energy-pulse--chat {
             background: radial-gradient(
               ellipse 35% 40% at 50% 50%,
               hsla(210, 35%, 55%, 0.05),
               transparent 70%
             );
             filter: blur(70px);
             opacity: 0.6;
             animation: pulse-wave 12s ease-in-out infinite;
           }
           
           /* =======================================================
              RESEARCH MODE: Full chromatic spectrum fusion
              ======================================================= */
           
           .layer-1--research {
             background: 
               radial-gradient(circle at 25% 35%, hsla(180, 60%, 50%, 0.18), transparent 45%),
               radial-gradient(circle at 55% 20%, hsla(210, 55%, 52%, 0.15), transparent 42%),
               radial-gradient(circle at 40% 70%, hsla(270, 50%, 48%, 0.13), transparent 48%);
             filter: blur(85px);
             animation: morph-1 18s cubic-bezier(0.45, 0, 0.55, 1) infinite;
           }
           
           .layer-2--research {
             background: 
               radial-gradient(circle at 70% 45%, hsla(320, 55%, 50%, 0.16), transparent 44%),
               radial-gradient(circle at 30% 65%, hsla(30, 60%, 52%, 0.14), transparent 46%),
               radial-gradient(circle at 60% 55%, hsla(50, 58%, 50%, 0.12), transparent 43%);
             filter: blur(95px);
             animation: morph-2 22s cubic-bezier(0.4, 0, 0.6, 1) infinite;
           }
           
           .layer-3--research {
             background: 
               radial-gradient(circle at 45% 25%, hsla(150, 52%, 48%, 0.15), transparent 45%),
               radial-gradient(circle at 75% 70%, hsla(160, 58%, 50%, 0.13), transparent 47%),
               radial-gradient(circle at 20% 50%, hsla(290, 50%, 49%, 0.11), transparent 44%);
             filter: blur(80px);
             animation: morph-3 26s cubic-bezier(0.42, 0, 0.58, 1) infinite;
           }
           
           .energy-pulse--research {
             background: radial-gradient(
               ellipse 38% 42% at 50% 50%,
               hsla(190, 50%, 60%, 0.06),
               transparent 70%
             );
             filter: blur(65px);
             opacity: 0.5;
             animation: pulse-wave 9s ease-in-out infinite;
           }
           
           /* =======================================================
              MORPHING ANIMATIONS: Organic figure-8 paths
              ======================================================= */
           
           @keyframes morph-1 {
             0%, 100% {
               transform: translate(0%, 0%) scale(1) skewX(0deg);
             }
             16% {
               transform: translate(12%, -8%) scale(1.08) skewX(2deg);
             }
             33% {
               transform: translate(18%, 6%) scale(1.15) skewX(-3deg);
             }
             50% {
               transform: translate(8%, 14%) scale(1.12) skewX(1deg);
             }
             66% {
               transform: translate(-6%, 10%) scale(1.05) skewX(-2deg);
             }
             83% {
               transform: translate(-12%, -4%) scale(1.08) skewX(3deg);
             }
           }
           
           @keyframes morph-2 {
             0%, 100% {
               transform: translate(0%, 0%) scale(1) skewY(0deg);
             }
             20% {
               transform: translate(-15%, 10%) scale(1.1) skewY(-2deg);
             }
             40% {
               transform: translate(-8%, -12%) scale(1.14) skewY(3deg);
             }
             60% {
               transform: translate(10%, -16%) scale(1.08) skewY(-1deg);
             }
             80% {
               transform: translate(14%, 8%) scale(1.06) skewY(2deg);
             }
           }
           
           @keyframes morph-3 {
             0%, 100% {
               transform: translate(0%, 0%) scale(1) rotate(0deg);
             }
             14% {
               transform: translate(8%, 14%) scale(1.06) rotate(3deg);
             }
             28% {
               transform: translate(-10%, 16%) scale(1.12) rotate(-4deg);
             }
             42% {
               transform: translate(-16%, -6%) scale(1.1) rotate(2deg);
             }
             57% {
               transform: translate(-8%, -14%) scale(1.04) rotate(-3deg);
             }
             71% {
               transform: translate(12%, -10%) scale(1.08) rotate(4deg);
             }
             85% {
               transform: translate(16%, 4%) scale(1.06) rotate(-2deg);
             }
           }
           
           /* Energy pulse with smooth easing */
           @keyframes pulse-wave {
             0%, 100% {
               transform: translate(-70%, -50%) scale(0.7);
               opacity: 0;
             }
             12% {
               opacity: 0.3;
             }
             25% {
               transform: translate(-35%, -25%) scale(0.9);
               opacity: 0.5;
             }
             50% {
               transform: translate(0%, 0%) scale(1.3);
               opacity: 0.6;
             }
             75% {
               transform: translate(35%, 25%) scale(0.9);
               opacity: 0.4;
             }
             88% {
               opacity: 0.2;
             }
           }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
