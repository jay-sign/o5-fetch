import { forwardRef, memo, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { ResponseMode } from '@/types/conversation';

interface LiveThinkingAuroraProps {
  mode: ResponseMode;
  isActive?: boolean;
  className?: string;
}

/**
 * GRADIENT FIELD SIMULATION SYSTEM
 * 
 * Uses SVG filters (feTurbulence, feDisplacementMap, feColorMatrix, feBlend)
 * to create actual procedural gradient fields that emerge from turbulent noise.
 * Colors blend and flow based on the simulation, not predefined animations.
 */
export const LiveThinkingAurora = memo(forwardRef<HTMLDivElement, LiveThinkingAuroraProps>(
  function LiveThinkingAurora({ mode, isActive = true, className }, ref) {
    const isResearch = mode === 'research';
    const [seed, setSeed] = useState(0);
    const animationRef = useRef<number>();
    const lastTimeRef = useRef<number>(0);
    
    // Animate the turbulence seed for continuous flow
    useEffect(() => {
      if (!isActive) {
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
        return;
      }
      
      const animate = (time: number) => {
        // Update seed slowly for smooth flow (every ~100ms)
        if (time - lastTimeRef.current > 100) {
          setSeed(prev => (prev + 1) % 1000);
          lastTimeRef.current = time;
        }
        animationRef.current = requestAnimationFrame(animate);
      };
      
      animationRef.current = requestAnimationFrame(animate);
      
      return () => {
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
      };
    }, [isActive]);
    
    // Color field definitions - each field has position, color, and intensity
    const chatFields = [
      { cx: '25%', cy: '30%', color: 'hsl(210, 60%, 45%)', r: '45%' },
      { cx: '70%', cy: '60%', color: 'hsl(195, 55%, 42%)', r: '50%' },
      { cx: '50%', cy: '80%', color: 'hsl(225, 50%, 40%)', r: '40%' },
    ];
    
    const researchFields = [
      { cx: '20%', cy: '25%', color: 'hsl(175, 65%, 45%)', r: '48%' },
      { cx: '75%', cy: '55%', color: 'hsl(280, 60%, 48%)', r: '45%' },
      { cx: '40%', cy: '75%', color: 'hsl(30, 55%, 45%)', r: '42%' },
      { cx: '60%', cy: '35%', color: 'hsl(320, 55%, 45%)', r: '38%' },
    ];
    
    const fields = isResearch ? researchFields : chatFields;
    const filterId = `aurora-filter-${isResearch ? 'research' : 'chat'}`;
    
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
        <svg 
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            {/* Turbulence-based displacement filter */}
            <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
              {/* Base turbulence - creates the flowing noise field */}
              <feTurbulence 
                type="fractalNoise"
                baseFrequency={isResearch ? "0.008 0.012" : "0.01 0.015"}
                numOctaves="4"
                seed={seed}
                result="turbulence"
              />
              
              {/* Displacement map - warps the color fields based on turbulence */}
              <feDisplacementMap
                in="SourceGraphic"
                in2="turbulence"
                scale={isResearch ? "25" : "20"}
                xChannelSelector="R"
                yChannelSelector="G"
                result="displaced"
              />
              
              {/* Heavy blur for smooth blending */}
              <feGaussianBlur in="displaced" stdDeviation="8" result="blurred" />
              
              {/* Color matrix to enhance saturation and adjust luminosity */}
              <feColorMatrix
                in="blurred"
                type="saturate"
                values={isResearch ? "1.4" : "1.2"}
                result="saturated"
              />
              
              {/* Reduce opacity for text readability */}
              <feColorMatrix
                in="saturated"
                type="matrix"
                values="1 0 0 0 0
                        0 1 0 0 0
                        0 0 1 0 0
                        0 0 0 0.2 0"
                result="final"
              />
            </filter>
            
            {/* Individual field filters for additional turbulence per field */}
            {fields.map((_, i) => (
              <filter key={`field-filter-${i}`} id={`field-turb-${i}`}>
                <feTurbulence
                  type="turbulence"
                  baseFrequency={`${0.005 + i * 0.002}`}
                  numOctaves="3"
                  seed={seed + i * 100}
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  scale={10 + i * 5}
                  xChannelSelector="R"
                  yChannelSelector="B"
                />
              </filter>
            ))}
          </defs>
          
          {/* Gradient field group with main filter */}
          <g filter={`url(#${filterId})`}>
            {fields.map((field, i) => (
              <g key={i}>
                {/* Each color field is a radial gradient circle */}
                <defs>
                  <radialGradient 
                    id={`field-gradient-${i}`}
                    cx="50%" cy="50%" r="50%"
                  >
                    <stop offset="0%" stopColor={field.color} stopOpacity="0.9" />
                    <stop offset="40%" stopColor={field.color} stopOpacity="0.6" />
                    <stop offset="70%" stopColor={field.color} stopOpacity="0.3" />
                    <stop offset="100%" stopColor={field.color} stopOpacity="0" />
                  </radialGradient>
                </defs>
                
                {/* Animated color field with CSS transform for base motion */}
                <circle
                  cx={field.cx}
                  cy={field.cy}
                  r={field.r}
                  fill={`url(#field-gradient-${i})`}
                  className={cn(
                    "field-orb",
                    `field-orb-${i}`
                  )}
                  style={{
                    mixBlendMode: 'screen',
                  }}
                />
              </g>
            ))}
          </g>
        </svg>
        
        {/* CSS animations for base orbital motion */}
        <style>{`
          .field-orb {
            transform-origin: center;
            transform-box: fill-box;
          }
          
          .field-orb-0 {
            animation: orbit-0 25s ease-in-out infinite;
          }
          
          .field-orb-1 {
            animation: orbit-1 30s ease-in-out infinite reverse;
          }
          
          .field-orb-2 {
            animation: orbit-2 22s ease-in-out infinite;
          }
          
          .field-orb-3 {
            animation: orbit-3 28s ease-in-out infinite reverse;
          }
          
          @keyframes orbit-0 {
            0%, 100% { transform: translate(0, 0) scale(1); }
            25% { transform: translate(15px, 10px) scale(1.1); }
            50% { transform: translate(5px, 20px) scale(1.05); }
            75% { transform: translate(-10px, 8px) scale(1.15); }
          }
          
          @keyframes orbit-1 {
            0%, 100% { transform: translate(0, 0) scale(1); }
            33% { transform: translate(-12px, -8px) scale(1.12); }
            66% { transform: translate(10px, -15px) scale(1.08); }
          }
          
          @keyframes orbit-2 {
            0%, 100% { transform: translate(0, 0) scale(1); }
            20% { transform: translate(8px, -12px) scale(1.08); }
            40% { transform: translate(18px, 5px) scale(1.15); }
            60% { transform: translate(5px, 15px) scale(1.05); }
            80% { transform: translate(-8px, 8px) scale(1.1); }
          }
          
          @keyframes orbit-3 {
            0%, 100% { transform: translate(0, 0) scale(1); }
            50% { transform: translate(-15px, 12px) scale(1.12); }
          }
        `}</style>
      </div>
    );
  }
));

LiveThinkingAurora.displayName = 'LiveThinkingAurora';
