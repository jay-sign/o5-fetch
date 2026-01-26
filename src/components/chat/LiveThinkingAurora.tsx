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
  * A complex, multi-layered gradient system with 50+ color stops
  * creating a truly continuous flow of colors. Luminance pulse
  * travels through with minimal opacity for text readability.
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
           <div className={cn(
             "gradient-spectrum",
             isResearch ? "gradient-spectrum--research" : "gradient-spectrum--chat"
           )} />
           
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
           
           /* CHAT MODE: Complex cool spectrum with 50+ color variations */
           .gradient-spectrum--chat {
             background: 
               linear-gradient(135deg,
                 hsla(190, 25%, 28%, 0.28) 0%, hsla(195, 28%, 30%, 0.3) 2%, hsla(200, 30%, 32%, 0.32) 4%,
                 hsla(205, 28%, 31%, 0.31) 6%, hsla(210, 26%, 29%, 0.29) 8%, hsla(215, 29%, 33%, 0.33) 10%,
                 hsla(220, 27%, 30%, 0.3) 12%, hsla(225, 25%, 28%, 0.28) 14%, hsla(220, 28%, 31%, 0.31) 16%,
                 hsla(215, 30%, 34%, 0.34) 18%, hsla(210, 28%, 32%, 0.32) 20%, hsla(205, 26%, 29%, 0.29) 22%,
                 hsla(200, 29%, 33%, 0.33) 24%, hsla(195, 27%, 31%, 0.31) 26%, hsla(190, 25%, 28%, 0.28) 28%,
                 hsla(195, 28%, 32%, 0.32) 30%, hsla(200, 30%, 35%, 0.35) 32%, hsla(205, 28%, 33%, 0.33) 34%,
                 hsla(210, 26%, 30%, 0.3) 36%, hsla(215, 29%, 34%, 0.34) 38%, hsla(220, 27%, 31%, 0.31) 40%,
                 hsla(225, 25%, 29%, 0.29) 42%, hsla(230, 28%, 32%, 0.32) 44%, hsla(225, 30%, 35%, 0.35) 46%,
                 hsla(220, 28%, 33%, 0.33) 48%, hsla(215, 26%, 30%, 0.3) 50%, hsla(210, 29%, 34%, 0.34) 52%,
                 hsla(205, 27%, 31%, 0.31) 54%, hsla(200, 25%, 29%, 0.29) 56%, hsla(195, 28%, 32%, 0.32) 58%,
                 hsla(190, 30%, 35%, 0.35) 60%, hsla(195, 28%, 33%, 0.33) 62%, hsla(200, 26%, 30%, 0.3) 64%,
                 hsla(205, 29%, 34%, 0.34) 66%, hsla(210, 27%, 31%, 0.31) 68%, hsla(215, 25%, 28%, 0.28) 70%,
                 hsla(220, 28%, 32%, 0.32) 72%, hsla(225, 30%, 35%, 0.35) 74%, hsla(230, 28%, 33%, 0.33) 76%,
                 hsla(225, 26%, 30%, 0.3) 78%, hsla(220, 29%, 34%, 0.34) 80%, hsla(215, 27%, 31%, 0.31) 82%,
                 hsla(210, 25%, 29%, 0.29) 84%, hsla(205, 28%, 32%, 0.32) 86%, hsla(200, 30%, 35%, 0.35) 88%,
                 hsla(195, 28%, 33%, 0.33) 90%, hsla(190, 26%, 30%, 0.3) 92%, hsla(195, 29%, 34%, 0.34) 94%,
                 hsla(200, 27%, 31%, 0.31) 96%, hsla(195, 25%, 29%, 0.29) 98%, hsla(190, 25%, 28%, 0.28) 100%
               ),
               radial-gradient(ellipse at 30% 30%, hsla(200, 30%, 32%, 0.25) 0%, transparent 60%),
               radial-gradient(ellipse at 70% 70%, hsla(220, 28%, 30%, 0.25) 0%, transparent 60%);
             background-size: 300% 300%, 100% 100%, 100% 100%;
             filter: blur(70px);
             animation: spectrum-flow 25s ease-in-out infinite;
           }
           
           .lume-pulse--chat {
             background: radial-gradient(
               ellipse 35% 45% at 50% 50%,
               hsla(210, 25%, 45%, 0.12) 0%,
               hsla(205, 20%, 35%, 0.06) 40%,
               transparent 70%
             );
             filter: blur(50px);
             mix-blend-mode: screen;
             opacity: 0.5;
             animation: pulse-travel 8s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
           }
           
           /* RESEARCH MODE: Rich chromatic spectrum with full color range */
           .gradient-spectrum--research {
             background: 
               linear-gradient(124deg,
                 hsla(160, 50%, 32%, 0.35) 0%, hsla(165, 52%, 34%, 0.36) 2%, hsla(170, 54%, 36%, 0.37) 4%,
                 hsla(175, 56%, 38%, 0.38) 6%, hsla(180, 58%, 40%, 0.4) 8%, hsla(185, 56%, 38%, 0.38) 10%,
                 hsla(190, 54%, 36%, 0.37) 12%, hsla(195, 56%, 38%, 0.38) 14%, hsla(200, 58%, 40%, 0.4) 16%,
                 hsla(205, 56%, 39%, 0.39) 18%, hsla(210, 54%, 37%, 0.37) 20%, hsla(215, 56%, 39%, 0.39) 22%,
                 hsla(220, 54%, 38%, 0.38) 24%, hsla(225, 52%, 36%, 0.36) 26%, hsla(230, 54%, 38%, 0.38) 28%,
                 hsla(235, 56%, 40%, 0.4) 30%, hsla(240, 54%, 39%, 0.39) 32%, hsla(245, 52%, 37%, 0.37) 34%,
                 hsla(250, 54%, 39%, 0.39) 36%, hsla(255, 56%, 41%, 0.41) 38%, hsla(260, 58%, 42%, 0.42) 40%,
                 hsla(265, 56%, 40%, 0.4) 42%, hsla(270, 54%, 38%, 0.38) 44%, hsla(275, 52%, 37%, 0.37) 46%,
                 hsla(280, 54%, 39%, 0.39) 48%, hsla(285, 56%, 40%, 0.4) 50%, hsla(290, 54%, 39%, 0.39) 52%,
                 hsla(295, 52%, 37%, 0.37) 54%, hsla(300, 54%, 39%, 0.39) 56%, hsla(305, 56%, 41%, 0.41) 58%,
                 hsla(310, 58%, 42%, 0.42) 60%, hsla(315, 56%, 40%, 0.4) 62%, hsla(320, 54%, 38%, 0.38) 64%,
                 hsla(325, 56%, 40%, 0.4) 66%, hsla(330, 58%, 42%, 0.42) 68%, hsla(335, 56%, 40%, 0.4) 70%,
                 hsla(340, 54%, 38%, 0.38) 72%, hsla(345, 52%, 36%, 0.36) 74%, hsla(350, 54%, 38%, 0.38) 76%,
                 hsla(355, 56%, 40%, 0.4) 78%, hsla(0, 58%, 42%, 0.42) 80%, hsla(10, 56%, 40%, 0.4) 82%,
                 hsla(20, 54%, 38%, 0.38) 84%, hsla(30, 56%, 40%, 0.4) 86%, hsla(40, 58%, 42%, 0.42) 88%,
                 hsla(50, 56%, 40%, 0.4) 90%, hsla(60, 54%, 38%, 0.38) 92%, hsla(80, 56%, 40%, 0.4) 94%,
                 hsla(100, 58%, 42%, 0.42) 96%, hsla(120, 56%, 40%, 0.4) 98%, hsla(140, 54%, 36%, 0.36) 100%
               ),
               radial-gradient(ellipse at 25% 25%, hsla(180, 55%, 38%, 0.3) 0%, transparent 55%),
               radial-gradient(ellipse at 75% 75%, hsla(260, 50%, 36%, 0.3) 0%, transparent 55%),
               radial-gradient(ellipse at 50% 50%, hsla(20, 52%, 38%, 0.25) 0%, transparent 60%);
             background-size: 350% 350%, 100% 100%, 100% 100%, 100% 100%;
             filter: blur(65px);
             animation: spectrum-flow 20s ease-in-out infinite;
           }
           
           .lume-pulse--research {
             background: radial-gradient(
               ellipse 38% 48% at 50% 50%,
               hsla(180, 45%, 50%, 0.16) 0%,
               hsla(190, 40%, 40%, 0.08) 40%,
               transparent 70%
             );
             filter: blur(45px);
             mix-blend-mode: screen;
             opacity: 0.45;
             animation: pulse-travel 6.5s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
           }
           
           /* Complex flow with position and rotation changes */
           @keyframes spectrum-flow {
             0% {
               background-position: 0% 50%, 0% 0%, 0% 0%, 0% 0%;
               transform: scale(1) rotate(0deg);
             }
             25% {
               background-position: 50% 25%, 20% 30%, 80% 70%, 50% 50%;
               transform: scale(1.05) rotate(90deg);
             }
             50% {
               background-position: 100% 50%, 40% 60%, 60% 40%, 100% 100%;
               transform: scale(1.1) rotate(180deg);
             }
             75% {
               background-position: 50% 75%, 60% 90%, 40% 10%, 50% 50%;
               transform: scale(1.05) rotate(270deg);
             }
             100% {
               background-position: 0% 50%, 0% 0%, 0% 0%, 0% 0%;
               transform: scale(1) rotate(360deg);
             }
           }
           
           /* Reduced opacity pulse for text readability */
           @keyframes pulse-travel {
             0% {
               transform: translateX(-150%) translateY(-30%) scale(0.5);
               opacity: 0;
             }
             8% {
               transform: translateX(-100%) translateY(-20%) scale(0.7);
               opacity: 0.3;
             }
             25% {
               transform: translateX(-40%) translateY(-10%) scale(1);
               opacity: 0.7;
             }
             45% {
               transform: translateX(0%) translateY(0%) scale(1.2);
               opacity: 1;
             }
             65% {
               transform: translateX(40%) translateY(10%) scale(1);
               opacity: 0.7;
             }
             85% {
               transform: translateX(100%) translateY(20%) scale(0.7);
               opacity: 0.3;
             }
             100% {
               transform: translateX(150%) translateY(30%) scale(0.5);
               opacity: 0;
             }
           }
         `}</style>
       </div>
     );
   }
 ));
 
 LiveThinkingAurora.displayName = 'LiveThinkingAurora';