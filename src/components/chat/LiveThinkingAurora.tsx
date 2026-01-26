 import { forwardRef, memo } from 'react';
 import { cn } from '@/lib/utils';
 import type { ResponseMode } from '@/types/conversation';
 
 interface LiveThinkingAuroraProps {
   mode: ResponseMode;
   isActive?: boolean;
   className?: string;
 }
 
 /**
  * LIQUID GRADIENT FUSION - COMPLETE COVERAGE SYSTEM
  * 
  * Multiple large overlapping gradient layers that cover the entire
  * background, flowing like liquid with vibrant saturated colors.
  * Seamless blending creates a continuous color space effect.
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
         <div className="liquid-space">
           {/* Base layer - Full coverage gradient */}
           <div className={cn(
             "liquid-layer base-layer",
             isResearch ? "base-layer--research" : "base-layer--chat"
           )} />
           
           {/* Mid layer - Flowing blend */}
           <div className={cn(
             "liquid-layer mid-layer",
             isResearch ? "mid-layer--research" : "mid-layer--chat"
           )} />
           
           {/* Top layer - Dynamic flow */}
           <div className={cn(
             "liquid-layer top-layer",
             isResearch ? "top-layer--research" : "top-layer--chat"
           )} />
           
           {/* Accent layer - Color intensification */}
           <div className={cn(
             "liquid-layer accent-layer",
             isResearch ? "accent-layer--research" : "accent-layer--chat"
           )} />
         </div>
 
         <style>{`
           .liquid-space {
             position: absolute;
             inset: -80%;
             width: 260%;
             height: 260%;
           }
           
           .liquid-layer {
             position: absolute;
             inset: 0;
             will-change: transform;
             mix-blend-mode: screen;
           }
           
           /* ═══════════════════════════════════════════
              CHAT MODE - Vibrant cool liquid fusion
              ═══════════════════════════════════════════ */
           
           .base-layer--chat {
             background: 
               linear-gradient(125deg,
                 hsla(200, 65%, 35%, 0.22) 0%,
                 hsla(210, 60%, 38%, 0.2) 20%,
                 hsla(220, 70%, 32%, 0.24) 40%,
                 hsla(230, 65%, 36%, 0.21) 60%,
                 hsla(240, 60%, 33%, 0.19) 80%,
                 hsla(210, 65%, 35%, 0.22) 100%
               );
             filter: blur(70px);
             animation: liquid-flow-1 20s ease-in-out infinite;
           }
           
           .mid-layer--chat {
             background: 
               conic-gradient(from 45deg at 40% 60%,
                 hsla(185, 70%, 40%, 0.2) 0deg,
                 hsla(195, 65%, 38%, 0.18) 60deg,
                 hsla(205, 70%, 35%, 0.22) 120deg,
                 hsla(215, 65%, 37%, 0.19) 180deg,
                 hsla(225, 70%, 34%, 0.21) 240deg,
                 hsla(235, 65%, 36%, 0.18) 300deg,
                 hsla(185, 70%, 40%, 0.2) 360deg
               );
             filter: blur(65px);
             animation: liquid-flow-2 18s ease-in-out infinite reverse;
           }
           
           .top-layer--chat {
             background: 
               radial-gradient(ellipse 150% 120% at 30% 40%,
                 hsla(195, 75%, 42%, 0.18) 0%,
                 hsla(210, 70%, 38%, 0.15) 30%,
                 hsla(225, 65%, 35%, 0.12) 60%,
                 transparent 85%
               ),
               radial-gradient(ellipse 140% 130% at 70% 65%,
                 hsla(215, 70%, 40%, 0.17) 0%,
                 hsla(230, 65%, 36%, 0.14) 35%,
                 hsla(245, 60%, 33%, 0.11) 65%,
                 transparent 90%
               );
             filter: blur(60px);
             animation: liquid-flow-3 16s ease-in-out infinite;
           }
           
           .accent-layer--chat {
             background: 
               linear-gradient(220deg,
                 transparent 0%,
                 hsla(200, 75%, 45%, 0.15) 25%,
                 hsla(220, 70%, 40%, 0.18) 50%,
                 hsla(240, 65%, 38%, 0.15) 75%,
                 transparent 100%
               );
             filter: blur(55px);
             animation: liquid-pulse 14s ease-in-out infinite;
           }
           
           /* ═══════════════════════════════════════════
              RESEARCH MODE - Rich chromatic liquid fusion
              ═══════════════════════════════════════════ */
           
           .base-layer--research {
             background: 
               linear-gradient(135deg,
                 hsla(165, 70%, 38%, 0.25) 0%,
                 hsla(180, 65%, 40%, 0.23) 20%,
                 hsla(195, 70%, 38%, 0.26) 40%,
                 hsla(280, 65%, 40%, 0.24) 60%,
                 hsla(295, 70%, 38%, 0.22) 80%,
                 hsla(165, 70%, 38%, 0.25) 100%
               );
             filter: blur(65px);
             animation: liquid-flow-1 18s ease-in-out infinite;
           }
           
           .mid-layer--research {
             background: 
               conic-gradient(from 90deg at 50% 50%,
                 hsla(175, 75%, 42%, 0.22) 0deg,
                 hsla(200, 70%, 40%, 0.2) 45deg,
                 hsla(250, 75%, 42%, 0.24) 90deg,
                 hsla(280, 70%, 40%, 0.22) 135deg,
                 hsla(310, 75%, 42%, 0.2) 180deg,
                 hsla(340, 70%, 40%, 0.22) 225deg,
                 hsla(20, 75%, 42%, 0.24) 270deg,
                 hsla(140, 70%, 40%, 0.21) 315deg,
                 hsla(175, 75%, 42%, 0.22) 360deg
               );
             filter: blur(60px);
             animation: liquid-flow-2 16s ease-in-out infinite reverse;
           }
           
           .top-layer--research {
             background: 
               radial-gradient(ellipse 140% 130% at 25% 35%,
                 hsla(170, 80%, 45%, 0.2) 0%,
                 hsla(185, 75%, 42%, 0.17) 30%,
                 hsla(200, 70%, 38%, 0.13) 60%,
                 transparent 85%
               ),
               radial-gradient(ellipse 150% 125% at 75% 70%,
                 hsla(285, 75%, 42%, 0.19) 0%,
                 hsla(300, 70%, 40%, 0.16) 35%,
                 hsla(315, 65%, 36%, 0.12) 65%,
                 transparent 90%
               );
             filter: blur(55px);
             animation: liquid-flow-3 14s ease-in-out infinite;
           }
           
           .accent-layer--research {
             background: 
               linear-gradient(210deg,
                 transparent 0%,
                 hsla(180, 80%, 48%, 0.16) 20%,
                 hsla(270, 75%, 45%, 0.19) 50%,
                 hsla(30, 70%, 42%, 0.16) 80%,
                 transparent 100%
               );
             filter: blur(50px);
             animation: liquid-pulse 12s ease-in-out infinite;
           }
           
           /* ═══════════════════════════════════════════
              LIQUID FLOW ANIMATIONS - Smooth organic motion
              ═══════════════════════════════════════════ */
           
           @keyframes liquid-flow-1 {
             0%, 100% {
               transform: translate(0%, 0%) scale(1) rotate(0deg);
             }
             25% {
               transform: translate(8%, 12%) scale(1.1) rotate(5deg);
             }
             50% {
               transform: translate(15%, 5%) scale(1.15) rotate(10deg);
             }
             75% {
               transform: translate(5%, -8%) scale(1.08) rotate(5deg);
             }
           }
           
           @keyframes liquid-flow-2 {
             0%, 100% {
               transform: translate(0%, 0%) scale(1) skewX(0deg) skewY(0deg);
             }
             20% {
               transform: translate(-10%, 8%) scale(1.12) skewX(3deg) skewY(-2deg);
             }
             40% {
               transform: translate(-15%, -5%) scale(1.08) skewX(-2deg) skewY(3deg);
             }
             60% {
               transform: translate(8%, -12%) scale(1.15) skewX(4deg) skewY(-3deg);
             }
             80% {
               transform: translate(12%, 6%) scale(1.05) skewX(-3deg) skewY(2deg);
             }
           }
           
           @keyframes liquid-flow-3 {
             0%, 100% {
               transform: translate(0%, 0%) scale(1) rotate(0deg) skewX(0deg);
             }
             33% {
               transform: translate(12%, -10%) scale(1.18) rotate(-8deg) skewX(2deg);
             }
             66% {
               transform: translate(-8%, 15%) scale(1.12) rotate(8deg) skewX(-2deg);
             }
           }
           
           @keyframes liquid-pulse {
             0%, 100% {
               transform: scale(1) translateY(0%);
               opacity: 0.7;
             }
             20% {
               transform: scale(1.15) translateY(-5%);
               opacity: 1;
             }
             40% {
               transform: scale(1.08) translateY(3%);
               opacity: 0.85;
             }
             60% {
               transform: scale(1.2) translateY(-8%);
               opacity: 1;
             }
             80% {
               transform: scale(1.05) translateY(5%);
               opacity: 0.8;
             }
           }
         `}</style>
       </div>
     );
   }
 ));
 
 LiveThinkingAurora.displayName = 'LiveThinkingAurora';
