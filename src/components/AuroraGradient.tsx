 import React, { forwardRef } from 'react';
 import { cn } from '@/lib/utils';
 
 type GradientState = 'idle' | 'thinking' | 'synthesizing' | 'writing';
 
 interface AuroraGradientProps {
   state: GradientState;
   className?: string;
 }
 
 export const AuroraGradient = forwardRef<HTMLDivElement, AuroraGradientProps>(
   function AuroraGradient({ state, className }, ref) {
     const isActive = state !== 'idle';
 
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
         {state === 'thinking' && (
           <div className="aurora-container">
             <div className="aurora-wave-1-think" />
             <div className="aurora-wave-2-think" />
             <div className="aurora-wave-3-think" />
             <div className="aurora-lumen-pulse" />
           </div>
         )}
         
         {state === 'writing' && (
           <div className="aurora-container">
             <div className="aurora-wave-1-write" />
             <div className="aurora-wave-2-write" />
             <div className="aurora-wave-3-write" />
             <div className="aurora-lumen-pulse" />
           </div>
         )}
         
         {state === 'synthesizing' && (
           <div className="aurora-container">
             <div className="aurora-wave-1-synth" />
             <div className="aurora-wave-2-synth" />
             <div className="aurora-wave-3-synth" />
             <div className="aurora-lumen-pulse" />
           </div>
         )}
 
         <style>{`
           .aurora-container { position: absolute; inset: 0; overflow: hidden; }
 
           .aurora-wave-1-think, .aurora-wave-2-think, .aurora-wave-3-think,
           .aurora-wave-1-write, .aurora-wave-2-write, .aurora-wave-3-write,
           .aurora-wave-1-synth, .aurora-wave-2-synth, .aurora-wave-3-synth {
             position: absolute; inset: 0; background-size: 400% 100%;
           }
 
           .aurora-wave-1-think {
             background: linear-gradient(90deg, rgba(13,148,136,0.15) 0%, rgba(20,184,166,0.35) 20%, rgba(45,212,191,0.45) 40%, rgba(94,234,212,0.35) 60%, rgba(20,184,166,0.25) 80%, rgba(13,148,136,0.15) 100%);
             animation: aurora-wave-flow-1 5s ease-in-out infinite;
           }
           .aurora-wave-2-think {
             background: linear-gradient(90deg, rgba(16,185,129,0.2) 0%, rgba(52,211,153,0.4) 25%, rgba(110,231,183,0.35) 50%, rgba(52,211,153,0.3) 75%, rgba(16,185,129,0.2) 100%);
             animation: aurora-wave-flow-2 6s ease-in-out infinite; animation-delay: -2s;
           }
           .aurora-wave-3-think {
             background: linear-gradient(90deg, rgba(6,182,212,0.18) 0%, rgba(34,211,238,0.38) 30%, rgba(103,232,249,0.42) 50%, rgba(34,211,238,0.32) 70%, rgba(6,182,212,0.18) 100%);
             animation: aurora-wave-flow-3 7s ease-in-out infinite; animation-delay: -4s;
           }
 
           .aurora-wave-1-write {
             background: linear-gradient(90deg, rgba(67,56,202,0.18) 0%, rgba(79,70,229,0.38) 20%, rgba(99,102,241,0.48) 40%, rgba(129,140,248,0.38) 60%, rgba(79,70,229,0.28) 80%, rgba(67,56,202,0.18) 100%);
             animation: aurora-wave-flow-1 5s ease-in-out infinite;
           }
           .aurora-wave-2-write {
             background: linear-gradient(90deg, rgba(109,40,217,0.22) 0%, rgba(124,58,237,0.42) 25%, rgba(139,92,246,0.38) 50%, rgba(124,58,237,0.32) 75%, rgba(109,40,217,0.22) 100%);
             animation: aurora-wave-flow-2 6s ease-in-out infinite; animation-delay: -2s;
           }
           .aurora-wave-3-write {
             background: linear-gradient(90deg, rgba(126,34,206,0.2) 0%, rgba(147,51,234,0.4) 30%, rgba(168,85,247,0.45) 50%, rgba(147,51,234,0.35) 70%, rgba(126,34,206,0.2) 100%);
             animation: aurora-wave-flow-3 7s ease-in-out infinite; animation-delay: -4s;
           }
 
           .aurora-wave-1-synth {
             background: linear-gradient(90deg, rgba(8,145,178,0.18) 0%, rgba(6,182,212,0.38) 20%, rgba(34,211,238,0.48) 40%, rgba(103,232,249,0.38) 60%, rgba(6,182,212,0.28) 80%, rgba(8,145,178,0.18) 100%);
             animation: aurora-wave-flow-1 5s ease-in-out infinite;
           }
           .aurora-wave-2-synth {
             background: linear-gradient(90deg, rgba(2,132,199,0.22) 0%, rgba(14,165,233,0.42) 25%, rgba(56,189,248,0.38) 50%, rgba(14,165,233,0.32) 75%, rgba(2,132,199,0.22) 100%);
             animation: aurora-wave-flow-2 6s ease-in-out infinite; animation-delay: -2s;
           }
           .aurora-wave-3-synth {
             background: linear-gradient(90deg, rgba(3,105,161,0.2) 0%, rgba(7,89,133,0.4) 30%, rgba(12,74,110,0.45) 50%, rgba(7,89,133,0.35) 70%, rgba(3,105,161,0.2) 100%);
             animation: aurora-wave-flow-3 7s ease-in-out infinite; animation-delay: -4s;
           }
 
           @keyframes aurora-wave-flow-1 {
             0%, 100% { background-position: 0% 50%; opacity: 0.8; }
             50% { background-position: 100% 50%; opacity: 1; }
           }
           @keyframes aurora-wave-flow-2 {
             0%, 100% { background-position: 100% 50%; opacity: 0.7; }
             50% { background-position: 0% 50%; opacity: 0.95; }
           }
           @keyframes aurora-wave-flow-3 {
             0%, 100% { background-position: 50% 50%; opacity: 0.6; }
             50% { background-position: 150% 50%; opacity: 0.9; }
           }
 
           .aurora-lumen-pulse {
             position: absolute; inset: 0;
             background: radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.12) 30%, rgba(255,255,255,0.06) 60%, transparent 90%);
             animation: aurora-lumen-sync 3s ease-in-out infinite;
             mix-blend-mode: soft-light; pointer-events: none;
           }
           @keyframes aurora-lumen-sync {
             0%, 100% { opacity: 0.4; transform: scale(0.95); }
             33% { opacity: 0.8; transform: scale(1.05); }
             66% { opacity: 0.6; transform: scale(1); }
           }
         `}</style>
       </div>
     );
   }
 );