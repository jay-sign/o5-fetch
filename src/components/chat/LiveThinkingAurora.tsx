 import { forwardRef, memo } from 'react';
 import { cn } from '@/lib/utils';
 import type { ResponseMode } from '@/types/conversation';
 
 interface LiveThinkingAuroraProps {
   mode: ResponseMode;
   isActive?: boolean;
   className?: string;
 }
 
 /**
  * Flowing aurora with organic wave patterns and sophisticated luminance.
  * 
  * DESIGN PHILOSOPHY:
  * - Diagonal/curved flow (not straight horizontal)
  * - Radial + wave luminance patterns (not simple lines)
  * - Smooth color morphing (no flickering)
  * - Low opacity for text readability
  * 
  * STRUCTURE:
  * 1. Color layers with curved, diagonal flow
  * 2. Radial luminance pulses (expanding waves)
  * 3. Diagonal luminance sweeps (aurora curtains)
  * 4. Smooth breathing with long easing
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
         <div className={cn(
           "aurora-field",
           isResearch ? "aurora-field--research" : "aurora-field--chat"
         )}>
           {/* Color layers - curved diagonal flow */}
           <div className="aurora-layer aurora-layer-1" />
           <div className="aurora-layer aurora-layer-2" />
           <div className="aurora-layer aurora-layer-3" />
           <div className="aurora-layer aurora-layer-4" />
           
           {/* Radial luminance - expanding wave pulses */}
           <div className="aurora-radial aurora-radial-1" />
           <div className="aurora-radial aurora-radial-2" />
           
           {/* Diagonal curtains - aurora sweep effect */}
           <div className="aurora-curtain aurora-curtain-1" />
           <div className="aurora-curtain aurora-curtain-2" />
           
           {/* Ambient glow - soft breathing */}
           <div className="aurora-ambient" />
         </div>
 
         <style>{`
           .aurora-field {
             position: absolute;
             inset: -40%;
             overflow: hidden;
             opacity: 0.85;
           }
 
           .aurora-layer,
           .aurora-radial,
           .aurora-curtain,
           .aurora-ambient {
             position: absolute;
             will-change: transform, opacity;
           }
 
           /* CHAT MODE - Subtle silver/slate aurora */
           .aurora-field--chat .aurora-layer-1 {
             width: 140%;
             height: 140%;
             top: -20%;
             left: -30%;
             background: radial-gradient(
               ellipse 100% 80% at 30% 40%,
               hsla(210, 18%, 58%, 0.08) 0%,
               hsla(220, 15%, 52%, 0.12) 25%,
               hsla(230, 18%, 55%, 0.09) 45%,
               hsla(215, 14%, 50%, 0.06) 65%,
               transparent 85%
             );
             filter: blur(50px);
             animation: layer-drift-1 14s cubic-bezier(0.4, 0, 0.2, 1) infinite;
           }
 
           .aurora-field--chat .aurora-layer-2 {
             width: 130%;
             height: 130%;
             bottom: -25%;
             right: -20%;
             background: radial-gradient(
               ellipse 90% 85% at 65% 60%,
               hsla(200, 20%, 56%, 0.07) 0%,
               hsla(190, 18%, 52%, 0.11) 30%,
               hsla(205, 16%, 54%, 0.08) 50%,
               hsla(195, 14%, 48%, 0.05) 70%,
               transparent 88%
             );
             filter: blur(55px);
             animation: layer-drift-2 16s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -3s;
           }
 
           .aurora-field--chat .aurora-layer-3 {
             width: 120%;
             height: 125%;
             top: 15%;
             right: -15%;
             background: radial-gradient(
               ellipse 85% 75% at 55% 50%,
               hsla(225, 16%, 54%, 0.06) 0%,
               hsla(235, 18%, 58%, 0.10) 28%,
               hsla(220, 15%, 52%, 0.07) 48%,
               hsla(230, 12%, 50%, 0.04) 70%,
               transparent 90%
             );
             filter: blur(48px);
             animation: layer-drift-3 18s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -6s;
           }
 
           .aurora-field--chat .aurora-layer-4 {
             width: 125%;
             height: 135%;
             bottom: 10%;
             left: -10%;
             background: radial-gradient(
               ellipse 95% 80% at 40% 55%,
               hsla(195, 17%, 55%, 0.05) 0%,
               hsla(185, 19%, 53%, 0.09) 32%,
               hsla(200, 16%, 51%, 0.06) 55%,
               hsla(190, 13%, 48%, 0.03) 75%,
               transparent 92%
             );
             filter: blur(52px);
             animation: layer-drift-4 15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -9s;
           }
 
           .aurora-field--chat .aurora-radial-1 {
             width: 80%;
             height: 80%;
             top: 50%;
             left: 50%;
             transform: translate(-50%, -50%);
             background: radial-gradient(
               circle at center,
               hsla(210, 22%, 68%, 0.10) 0%,
               hsla(220, 18%, 60%, 0.06) 35%,
               transparent 65%
             );
             filter: blur(60px);
             animation: radial-pulse-1 8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
           }
 
           .aurora-field--chat .aurora-radial-2 {
             width: 70%;
             height: 70%;
             top: 50%;
             left: 50%;
             transform: translate(-50%, -50%);
             background: radial-gradient(
               circle at center,
               hsla(200, 20%, 65%, 0.08) 0%,
               hsla(210, 16%, 58%, 0.04) 40%,
               transparent 70%
             );
             filter: blur(65px);
             animation: radial-pulse-2 10s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -4s;
           }
 
           .aurora-field--chat .aurora-curtain-1 {
             width: 200%;
             height: 200%;
             top: -50%;
             left: -50%;
             background: linear-gradient(
               125deg,
               transparent 0%,
               transparent 35%,
               hsla(215, 20%, 72%, 0.06) 47%,
               hsla(210, 24%, 75%, 0.09) 50%,
               hsla(220, 20%, 72%, 0.06) 53%,
               transparent 65%,
               transparent 100%
             );
             filter: blur(40px);
             animation: curtain-sweep-1 12s cubic-bezier(0.4, 0, 0.2, 1) infinite;
           }
 
           .aurora-field--chat .aurora-curtain-2 {
             width: 200%;
             height: 200%;
             top: -50%;
             left: -50%;
             background: linear-gradient(
               135deg,
               transparent 0%,
               transparent 38%,
               hsla(205, 18%, 70%, 0.05) 48%,
               hsla(200, 22%, 73%, 0.08) 50%,
               hsla(210, 18%, 70%, 0.05) 52%,
               transparent 62%,
               transparent 100%
             );
             filter: blur(45px);
             animation: curtain-sweep-2 14s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -6s;
           }
 
           .aurora-field--chat .aurora-ambient {
             width: 100%;
             height: 100%;
             top: 50%;
             left: 50%;
             transform: translate(-50%, -50%);
             background: radial-gradient(
               ellipse 90% 70% at 50% 50%,
               hsla(210, 15%, 60%, 0.04) 0%,
               hsla(220, 12%, 52%, 0.02) 50%,
               transparent 80%
             );
             filter: blur(70px);
             animation: ambient-breathe 6s cubic-bezier(0.4, 0, 0.2, 1) infinite;
           }
 
           /* RESEARCH MODE - Rich multi-color aurora */
           .aurora-field--research .aurora-layer-1 {
             width: 145%;
             height: 145%;
             top: -22%;
             left: -32%;
             background: radial-gradient(
               ellipse 105% 85% at 28% 38%,
               hsla(170, 48%, 48%, 0.12) 0%,
               hsla(175, 52%, 52%, 0.18) 22%,
               hsla(180, 50%, 50%, 0.15) 38%,
               hsla(185, 48%, 48%, 0.11) 55%,
               hsla(175, 45%, 45%, 0.07) 72%,
               transparent 88%
             );
             filter: blur(48px);
             animation: layer-drift-1 13s cubic-bezier(0.4, 0, 0.2, 1) infinite;
           }
 
           .aurora-field--research .aurora-layer-2 {
             width: 135%;
             height: 135%;
             bottom: -28%;
             right: -22%;
             background: radial-gradient(
               ellipse 95% 88% at 68% 58%,
               hsla(195, 52%, 50%, 0.11) 0%,
               hsla(200, 56%, 54%, 0.17) 25%,
               hsla(205, 54%, 52%, 0.14) 42%,
               hsla(210, 52%, 50%, 0.10) 60%,
               hsla(200, 48%, 46%, 0.06) 78%,
               transparent 90%
             );
             filter: blur(52px);
             animation: layer-drift-2 15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -3s;
           }
 
           .aurora-field--research .aurora-layer-3 {
             width: 128%;
             height: 130%;
             top: 12%;
             right: -18%;
             background: radial-gradient(
               ellipse 88% 78% at 58% 48%,
               hsla(255, 42%, 52%, 0.10) 0%,
               hsla(260, 48%, 56%, 0.16) 26%,
               hsla(265, 45%, 54%, 0.13) 44%,
               hsla(270, 42%, 50%, 0.09) 62%,
               hsla(260, 38%, 48%, 0.05) 80%,
               transparent 92%
             );
             filter: blur(50px);
             animation: layer-drift-3 17s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -5s;
           }
 
           .aurora-field--research .aurora-layer-4 {
             width: 132%;
             height: 138%;
             bottom: 8%;
             left: -12%;
             background: radial-gradient(
               ellipse 98% 82% at 38% 52%,
               hsla(160, 45%, 50%, 0.09) 0%,
               hsla(165, 50%, 53%, 0.15) 28%,
               hsla(170, 48%, 51%, 0.12) 48%,
               hsla(175, 45%, 48%, 0.08) 68%,
               hsla(165, 40%, 45%, 0.04) 85%,
               transparent 94%
             );
             filter: blur(54px);
             animation: layer-drift-4 14s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -8s;
           }
 
           .aurora-field--research .aurora-radial-1 {
             width: 85%;
             height: 85%;
             top: 50%;
             left: 50%;
             transform: translate(-50%, -50%);
             background: radial-gradient(
               circle at center,
               hsla(185, 50%, 62%, 0.14) 0%,
               hsla(190, 48%, 58%, 0.10) 28%,
               hsla(195, 45%, 54%, 0.06) 50%,
               transparent 70%
             );
             filter: blur(58px);
             animation: radial-pulse-1 7s cubic-bezier(0.4, 0, 0.2, 1) infinite;
           }
 
           .aurora-field--research .aurora-radial-2 {
             width: 75%;
             height: 75%;
             top: 50%;
             left: 50%;
             transform: translate(-50%, -50%);
             background: radial-gradient(
               circle at center,
               hsla(265, 48%, 60%, 0.12) 0%,
               hsla(270, 45%, 56%, 0.08) 32%,
               hsla(275, 42%, 52%, 0.04) 58%,
               transparent 75%
             );
             filter: blur(62px);
             animation: radial-pulse-2 9s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -3.5s;
           }
 
           .aurora-field--research .aurora-curtain-1 {
             width: 210%;
             height: 210%;
             top: -55%;
             left: -55%;
             background: linear-gradient(
               128deg,
               transparent 0%,
               transparent 32%,
               hsla(180, 52%, 68%, 0.08) 45%,
               hsla(185, 58%, 72%, 0.14) 49%,
               hsla(190, 55%, 70%, 0.11) 51%,
               hsla(185, 52%, 68%, 0.08) 55%,
               transparent 68%,
               transparent 100%
             );
             filter: blur(42px);
             animation: curtain-sweep-1 11s cubic-bezier(0.4, 0, 0.2, 1) infinite;
           }
 
           .aurora-field--research .aurora-curtain-2 {
             width: 210%;
             height: 210%;
             top: -55%;
             left: -55%;
             background: linear-gradient(
               138deg,
               transparent 0%,
               transparent 36%,
               hsla(260, 48%, 65%, 0.07) 46%,
               hsla(265, 54%, 70%, 0.12) 49%,
               hsla(270, 50%, 68%, 0.09) 52%,
               hsla(265, 48%, 65%, 0.07) 54%,
               transparent 64%,
               transparent 100%
             );
             filter: blur(46px);
             animation: curtain-sweep-2 13s cubic-bezier(0.4, 0, 0.2, 1) infinite;
             animation-delay: -5.5s;
           }
 
           .aurora-field--research .aurora-ambient {
             width: 100%;
             height: 100%;
             top: 50%;
             left: 50%;
             transform: translate(-50%, -50%);
             background: radial-gradient(
               ellipse 95% 75% at 50% 50%,
               hsla(180, 45%, 58%, 0.06) 0%,
               hsla(190, 42%, 52%, 0.03) 45%,
               transparent 78%
             );
             filter: blur(68px);
             animation: ambient-breathe 5.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
           }
 
           /* Layer drift - curved diagonal movement */
           @keyframes layer-drift-1 {
             0%, 100% {
               transform: translate(0%, 0%) rotate(0deg) scale(1);
               opacity: 0.7;
             }
             33% {
               transform: translate(8%, -12%) rotate(2deg) scale(1.08);
               opacity: 0.9;
             }
             66% {
               transform: translate(-6%, 8%) rotate(-3deg) scale(0.95);
               opacity: 0.75;
             }
           }
 
           @keyframes layer-drift-2 {
             0%, 100% {
               transform: translate(0%, 0%) rotate(0deg) scale(1);
               opacity: 0.65;
             }
             30% {
               transform: translate(-10%, 14%) rotate(-2deg) scale(1.06);
               opacity: 0.85;
             }
             70% {
               transform: translate(7%, -10%) rotate(3deg) scale(0.97);
               opacity: 0.7;
             }
           }
 
           @keyframes layer-drift-3 {
             0%, 100% {
               transform: translate(0%, 0%) rotate(0deg) scale(1);
               opacity: 0.6;
             }
             40% {
               transform: translate(12%, 8%) rotate(3deg) scale(1.1);
               opacity: 0.8;
             }
             75% {
               transform: translate(-8%, -12%) rotate(-2deg) scale(0.93);
               opacity: 0.65;
             }
           }
 
           @keyframes layer-drift-4 {
             0%, 100% {
               transform: translate(0%, 0%) rotate(0deg) scale(1);
               opacity: 0.55;
             }
             35% {
               transform: translate(-14%, -6%) rotate(-3deg) scale(1.05);
               opacity: 0.75;
             }
             68% {
               transform: translate(9%, 11%) rotate(2deg) scale(0.96);
               opacity: 0.6;
             }
           }
 
           /* Radial pulse - expanding waves */
           @keyframes radial-pulse-1 {
             0%, 100% {
               transform: translate(-50%, -50%) scale(0.85);
               opacity: 0.5;
             }
             50% {
               transform: translate(-50%, -50%) scale(1.15);
               opacity: 1;
             }
           }
 
           @keyframes radial-pulse-2 {
             0%, 100% {
               transform: translate(-50%, -50%) scale(0.9);
               opacity: 0.4;
             }
             50% {
               transform: translate(-50%, -50%) scale(1.2);
               opacity: 0.9;
             }
           }
 
           /* Curtain sweep - diagonal aurora curtain */
           @keyframes curtain-sweep-1 {
             0% {
               transform: translate(-30%, -30%) rotate(-5deg);
               opacity: 0;
             }
             30% {
               transform: translate(0%, 0%) rotate(0deg);
               opacity: 0.8;
             }
             70% {
               transform: translate(0%, 0%) rotate(0deg);
               opacity: 0.8;
             }
             100% {
               transform: translate(30%, 30%) rotate(5deg);
               opacity: 0;
             }
           }
 
           @keyframes curtain-sweep-2 {
             0% {
               transform: translate(-35%, -28%) rotate(-6deg);
               opacity: 0;
             }
             35% {
               transform: translate(0%, 0%) rotate(0deg);
               opacity: 0.7;
             }
             65% {
               transform: translate(0%, 0%) rotate(0deg);
               opacity: 0.7;
             }
             100% {
               transform: translate(35%, 28%) rotate(6deg);
               opacity: 0;
             }
           }
 
           /* Ambient breathe - soft central glow */
           @keyframes ambient-breathe {
             0%, 100% {
               transform: translate(-50%, -50%) scale(0.92);
               opacity: 0.5;
             }
             50% {
               transform: translate(-50%, -50%) scale(1.08);
               opacity: 0.8;
             }
           }
         `}</style>
       </div>
     );
   }
 ));
 
 LiveThinkingAurora.displayName = 'LiveThinkingAurora';