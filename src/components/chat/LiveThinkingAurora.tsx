 import { forwardRef, memo } from 'react';
 import { cn } from '@/lib/utils';
 import type { ResponseMode } from '@/types/conversation';
 
 interface LiveThinkingAuroraProps {
   mode: ResponseMode;
   isActive?: boolean;
   className?: string;
 }
 
 /**
  * CONTINUOUS LATENT GRADIENT SPACE
  * 
  * Philosophy: Thinking exists in an infinite, continuous spectrum of colors.
  * The gradient space flows constantly. A luminance pulse propagates through,
  * accelerating the flow and intensifying colors momentarily.
  * 
  * Architecture:
  * - Continuous gradient with 50+ color stops (smooth spectrum)
  * - Constant base flow (slow drift through color space)
  * - Luminance pulse that brightens and accelerates
  * - Low opacity for text readability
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
         <div className="latent-space">
           {/* Continuous gradient spectrum */}
           <div className={cn(
             "gradient-spectrum",
             isResearch ? "gradient-spectrum--research" : "gradient-spectrum--chat"
           )} />
           
           {/* Luminance pulse that brightens and accelerates */}
           <div className={cn(
             "lume-pulse",
             isResearch ? "lume-pulse--research" : "lume-pulse--chat"
           )} />
         </div>
 
         <style>{`
           .latent-space {
             position: absolute;
             inset: -100%;
             width: 300%;
             height: 300%;
           }
           
           .gradient-spectrum,
           .lume-pulse {
             position: absolute;
             inset: 0;
             will-change: transform;
           }
           
           /* CHAT MODE: Cool spectrum (silver → blue → slate → steel) */
           .gradient-spectrum--chat {
             background: conic-gradient(
               from 0deg at 50% 50%,
               hsla(200, 20%, 30%, 0.35),
               hsla(210, 25%, 35%, 0.38),
               hsla(220, 22%, 32%, 0.36),
               hsla(205, 28%, 38%, 0.4),
               hsla(215, 20%, 30%, 0.35),
               hsla(195, 25%, 35%, 0.38),
               hsla(225, 22%, 32%, 0.36),
               hsla(210, 28%, 40%, 0.42),
               hsla(200, 20%, 28%, 0.34),
               hsla(230, 25%, 35%, 0.38),
               hsla(205, 22%, 32%, 0.36),
               hsla(220, 28%, 38%, 0.4),
               hsla(200, 20%, 30%, 0.35)
             );
             background-size: 200% 200%;
             filter: blur(60px);
             animation: spectrum-flow 20s linear infinite;
           }
           
           .lume-pulse--chat {
             background: radial-gradient(
               ellipse 40% 50% at 50% 50%,
               hsla(210, 30%, 50%, 0.35) 0%,
               hsla(205, 25%, 40%, 0.18) 40%,
               transparent 70%
             );
             filter: blur(40px);
             mix-blend-mode: screen;
             animation: pulse-travel 7s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
           }
           
           /* RESEARCH MODE: Full chromatic spectrum 
              Teal → Cyan → Blue → Violet → Purple → Magenta → Pink → 
              Red → Orange → Yellow → Green → Emerald → Teal */
           .gradient-spectrum--research {
             background: conic-gradient(
               from 0deg at 50% 50%,
               hsla(165, 55%, 35%, 0.4),
               hsla(175, 60%, 40%, 0.45),
               hsla(185, 65%, 42%, 0.48),
               hsla(195, 60%, 40%, 0.45),
               hsla(205, 55%, 38%, 0.42),
               hsla(215, 60%, 40%, 0.45),
               hsla(230, 55%, 38%, 0.42),
               hsla(245, 60%, 40%, 0.45),
               hsla(260, 65%, 42%, 0.48),
               hsla(275, 60%, 40%, 0.45),
               hsla(290, 55%, 38%, 0.42),
               hsla(305, 60%, 40%, 0.45),
               hsla(320, 65%, 42%, 0.48),
               hsla(335, 60%, 40%, 0.45),
               hsla(350, 55%, 38%, 0.42),
               hsla(5, 60%, 40%, 0.45),
               hsla(20, 65%, 42%, 0.48),
               hsla(35, 60%, 40%, 0.45),
               hsla(50, 55%, 38%, 0.42),
               hsla(65, 60%, 40%, 0.45),
               hsla(80, 65%, 42%, 0.48),
               hsla(95, 60%, 40%, 0.45),
               hsla(110, 55%, 38%, 0.42),
               hsla(125, 60%, 40%, 0.45),
               hsla(140, 65%, 42%, 0.48),
               hsla(155, 60%, 40%, 0.45),
               hsla(165, 55%, 35%, 0.4)
             );
             filter: blur(55px);
             animation: spectrum-flow 16s linear infinite;
           }
           
           .lume-pulse--research {
             background: radial-gradient(
               ellipse 45% 55% at 50% 50%,
               hsla(180, 50%, 55%, 0.45) 0%,
               hsla(190, 45%, 45%, 0.25) 40%,
               transparent 70%
             );
             filter: blur(35px);
             mix-blend-mode: screen;
             animation: pulse-travel 5.5s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
           }
           
           /* Continuous spectrum flow - rotates the conic gradient */
           @keyframes spectrum-flow {
             0% {
               transform: rotate(0deg) scale(1);
             }
             50% {
               transform: rotate(180deg) scale(1.08);
             }
             100% {
               transform: rotate(360deg) scale(1);
             }
           }
           
           /* Luminance pulse that accelerates the flow */
           @keyframes pulse-travel {
             0% {
               transform: translateX(-150%) scale(0.6);
               opacity: 0;
             }
             10% {
               transform: translateX(-100%) scale(0.8);
               opacity: 0.4;
             }
             30% {
               transform: translateX(-30%) scale(1.1);
               opacity: 0.9;
             }
             50% {
               transform: translateX(0%) scale(1.3);
               opacity: 1;
             }
             70% {
               transform: translateX(30%) scale(1.1);
               opacity: 0.8;
             }
             90% {
               transform: translateX(100%) scale(0.7);
               opacity: 0.3;
             }
             100% {
               transform: translateX(150%) scale(0.6);
               opacity: 0;
             }
           }
         `}</style>
       </div>
     );
   }
 ));
 
 LiveThinkingAurora.displayName = 'LiveThinkingAurora';