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
           
           /* CHAT MODE: Subtle silver-blue spectrum */
           .gradient-spectrum--chat {
             background: linear-gradient(
               124deg,
               hsla(210, 15%, 12%, 0.4) 0%,
               hsla(205, 18%, 14%, 0.42) 3%,
               hsla(215, 16%, 13%, 0.41) 6%,
               hsla(200, 20%, 15%, 0.43) 9%,
               hsla(220, 17%, 14%, 0.42) 12%,
               hsla(210, 19%, 16%, 0.44) 15%,
               hsla(195, 18%, 15%, 0.43) 18%,
               hsla(225, 16%, 13%, 0.41) 21%,
               hsla(205, 20%, 17%, 0.45) 24%,
               hsla(215, 18%, 15%, 0.43) 27%,
               hsla(200, 17%, 14%, 0.42) 30%,
               hsla(230, 19%, 16%, 0.44) 33%,
               hsla(210, 16%, 13%, 0.41) 36%,
               hsla(195, 21%, 18%, 0.46) 39%,
               hsla(220, 17%, 15%, 0.43) 42%,
               hsla(205, 18%, 14%, 0.42) 45%,
               hsla(225, 19%, 16%, 0.44) 48%,
               hsla(215, 17%, 15%, 0.43) 51%,
               hsla(200, 16%, 13%, 0.41) 54%,
               hsla(210, 20%, 17%, 0.45) 57%,
               hsla(195, 18%, 15%, 0.43) 60%,
               hsla(220, 17%, 14%, 0.42) 63%,
               hsla(230, 19%, 16%, 0.44) 66%,
               hsla(205, 16%, 13%, 0.41) 69%,
               hsla(215, 21%, 18%, 0.46) 72%,
               hsla(200, 17%, 15%, 0.43) 75%,
               hsla(225, 18%, 14%, 0.42) 78%,
               hsla(210, 19%, 16%, 0.44) 81%,
               hsla(195, 17%, 15%, 0.43) 84%,
               hsla(220, 16%, 13%, 0.41) 87%,
               hsla(205, 20%, 17%, 0.45) 90%,
               hsla(215, 18%, 15%, 0.43) 93%,
               hsla(200, 17%, 14%, 0.42) 96%,
               hsla(210, 15%, 12%, 0.4) 100%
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
           
           /* RESEARCH MODE: Rich chromatic spectrum */
           .gradient-spectrum--research {
             background: linear-gradient(
               135deg,
               hsla(165, 40%, 18%, 0.45) 0%,
               hsla(170, 42%, 20%, 0.47) 2.5%,
               hsla(175, 44%, 22%, 0.48) 5%,
               hsla(180, 46%, 24%, 0.5) 7.5%,
               hsla(185, 48%, 26%, 0.52) 10%,
               hsla(190, 46%, 25%, 0.51) 12.5%,
               hsla(195, 44%, 23%, 0.49) 15%,
               hsla(200, 46%, 25%, 0.51) 17.5%,
               hsla(205, 48%, 27%, 0.53) 20%,
               hsla(210, 46%, 26%, 0.52) 22.5%,
               hsla(215, 44%, 24%, 0.5) 25%,
               hsla(220, 46%, 26%, 0.52) 27.5%,
               hsla(225, 48%, 28%, 0.54) 30%,
               hsla(230, 46%, 27%, 0.53) 32.5%,
               hsla(235, 44%, 25%, 0.51) 35%,
               hsla(240, 42%, 24%, 0.5) 37.5%,
               hsla(245, 44%, 26%, 0.52) 40%,
               hsla(250, 46%, 28%, 0.54) 42.5%,
               hsla(255, 44%, 27%, 0.53) 45%,
               hsla(260, 42%, 25%, 0.51) 47.5%,
               hsla(265, 44%, 27%, 0.53) 50%,
               hsla(270, 38%, 24%, 0.5) 52.5%,
               hsla(265, 40%, 26%, 0.52) 55%,
               hsla(260, 42%, 25%, 0.51) 57.5%,
               hsla(255, 44%, 24%, 0.5) 60%,
               hsla(250, 42%, 23%, 0.49) 62.5%,
               hsla(245, 40%, 22%, 0.48) 65%,
               hsla(240, 42%, 24%, 0.5) 67.5%,
               hsla(235, 44%, 23%, 0.49) 70%,
               hsla(170, 42%, 22%, 0.48) 72.5%,
               hsla(165, 44%, 24%, 0.5) 75%,
               hsla(160, 46%, 26%, 0.52) 77.5%,
               hsla(155, 44%, 25%, 0.51) 80%,
               hsla(160, 42%, 23%, 0.49) 82.5%,
               hsla(165, 44%, 22%, 0.48) 85%,
               hsla(170, 46%, 24%, 0.5) 87.5%,
               hsla(175, 44%, 23%, 0.49) 90%,
               hsla(180, 42%, 21%, 0.47) 92.5%,
               hsla(175, 40%, 20%, 0.46) 95%,
               hsla(170, 42%, 19%, 0.45) 97.5%,
               hsla(165, 40%, 18%, 0.45) 100%
             );
             background-size: 200% 200%;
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
           
           /* Continuous spectrum flow */
           @keyframes spectrum-flow {
             0% {
               background-position: 0% 50%;
               transform: rotate(0deg) scale(1);
             }
             50% {
               background-position: 100% 50%;
               transform: rotate(180deg) scale(1.1);
             }
             100% {
               background-position: 0% 50%;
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