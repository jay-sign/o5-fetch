import { forwardRef, memo, useMemo } from "react";
import { cn } from "@/lib/utils";

interface VoiceWaveformProps {
  isActive: boolean;
  level?: number;
  bands?: number[];
  className?: string;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

/**
 * Premium smooth wave visualization with vibrant colors.
 * Beautiful bell curve that reacts to real voice levels.
 */
export const VoiceWaveform = memo(
  forwardRef<HTMLDivElement, VoiceWaveformProps>(function VoiceWaveform(
    { isActive, level = 0, bands, className },
    ref
  ) {
    // Generate smooth wave points with bell curve distribution
    const wavePoints = useMemo(() => {
      const pointCount = 7;
      const points: number[] = [];
      
      for (let i = 0; i < pointCount; i++) {
        // Bell curve - center points react more
        const bellFactor = Math.exp(-Math.pow((i - 3) / 1.6, 2));
        const bandValue = bands?.[i] ?? level;
        const value = clamp01(bandValue * bellFactor * 1.3);
        points.push(value);
      }
      
      return points;
    }, [bands, level]);

    if (!isActive) return null;

    const width = 52;
    const height = 26;
    const baseY = height / 2;
    const maxAmplitude = height * 0.42;
    
    // Generate smooth bezier path
    const pathPoints = wavePoints.map((v, i) => {
      const x = (i / (wavePoints.length - 1)) * width;
      const amplitude = v * maxAmplitude;
      return { x, yUp: baseY - amplitude, yDown: baseY + amplitude };
    });
    
    const generatePath = (points: { x: number; y: number }[]) => {
      if (points.length < 2) return '';
      let path = `M ${points[0].x} ${points[0].y}`;
      for (let i = 0; i < points.length - 1; i++) {
        const cpX = (points[i].x + points[i + 1].x) / 2;
        path += ` Q ${cpX} ${points[i].y} ${points[i + 1].x} ${points[i + 1].y}`;
      }
      return path;
    };
    
    const topPath = generatePath(pathPoints.map(p => ({ x: p.x, y: p.yUp })));
    const bottomPath = generatePath(pathPoints.map(p => ({ x: p.x, y: p.yDown })));
    const avgLevel = clamp01(wavePoints.reduce((a, b) => a + b, 0) / wavePoints.length);

    return (
      <div 
        ref={ref} 
        className={cn("relative flex items-center justify-center", className)}
        style={{ width: `${width}px`, height: `${height}px` }}
      >
        <svg width={width} height={height} className="overflow-visible">
          <defs>
            {/* Vibrant gradient - cyan to purple */}
            <linearGradient id="voiceWaveGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.5 + avgLevel * 0.4} />
              <stop offset="35%" stopColor="#8b5cf6" stopOpacity={0.7 + avgLevel * 0.3} />
              <stop offset="65%" stopColor="#ec4899" stopOpacity={0.7 + avgLevel * 0.3} />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.5 + avgLevel * 0.4} />
            </linearGradient>
            
            {/* Core glow gradient */}
            <linearGradient id="voiceWaveCore" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.3} />
              <stop offset="50%" stopColor="#a855f7" stopOpacity={0.6 + avgLevel * 0.4} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.3} />
            </linearGradient>
            
            {/* Glow filter */}
            <filter id="voiceGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation={1.5 + avgLevel * 2} result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          
          {/* Background glow layer */}
          <g filter="url(#voiceGlow)">
            <path
              d={topPath}
              fill="none"
              stroke="url(#voiceWaveGradient)"
              strokeWidth={3 + avgLevel * 2}
              strokeLinecap="round"
              className="transition-all duration-[60ms] ease-out"
            />
            <path
              d={bottomPath}
              fill="none"
              stroke="url(#voiceWaveGradient)"
              strokeWidth={2.5 + avgLevel * 1.5}
              strokeLinecap="round"
              className="transition-all duration-[60ms] ease-out"
            />
          </g>
          
          {/* Core sharp lines */}
          <path
            d={topPath}
            fill="none"
            stroke="url(#voiceWaveCore)"
            strokeWidth={1.5 + avgLevel}
            strokeLinecap="round"
            className="transition-all duration-[50ms] ease-out"
          />
          <path
            d={bottomPath}
            fill="none"
            stroke="url(#voiceWaveCore)"
            strokeWidth={1.2 + avgLevel * 0.8}
            strokeLinecap="round"
            className="transition-all duration-[50ms] ease-out"
          />
          
          {/* Center pulse dot */}
          <circle
            cx={width / 2}
            cy={baseY}
            r={1.5 + avgLevel * 2}
            fill="#a855f7"
            opacity={0.5 + avgLevel * 0.5}
            className="transition-all duration-75"
          />
        </svg>
      </div>
    );
  })
);

VoiceWaveform.displayName = "VoiceWaveform";

type VoiceAmbientGlowProps = {
  isActive: boolean;
  intensity?: number;
};

/**
 * Vibrant ambient glow - reacts to mic level
 */
export const VoiceAmbientGlow = memo(
  forwardRef<HTMLSpanElement, VoiceAmbientGlowProps>(function VoiceAmbientGlow(
    { isActive, intensity = 0 },
    ref
  ) {
    if (!isActive) return null;
    const t = clamp01(intensity);

    return (
      <span ref={ref} aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl">
        {/* Outer vibrant glow */}
        <span
          className="absolute -inset-4 rounded-2xl animate-pulse"
          style={{
            background: `radial-gradient(ellipse at center, 
              rgba(139, 92, 246, ${0.15 + t * 0.25}) 0%, 
              rgba(236, 72, 153, ${0.1 + t * 0.15}) 40%, 
              transparent 70%)`,
            transform: `scale(${1 + t * 0.2})`,
            transition: 'all 100ms ease-out',
          }}
        />
        
        {/* Inner reactive ring */}
        <span
          className="absolute -inset-1 rounded-xl"
          style={{
            background: `linear-gradient(135deg, 
              rgba(34, 211, 238, ${0.1 + t * 0.2}) 0%, 
              rgba(168, 85, 247, ${0.15 + t * 0.25}) 50%, 
              rgba(236, 72, 153, ${0.1 + t * 0.2}) 100%)`,
            opacity: 0.3 + t * 0.5,
            transform: `scale(${1 + t * 0.1})`,
            transition: 'all 80ms ease-out',
          }}
        />
        
        {/* Core shimmer */}
        <span
          className="absolute inset-0 rounded-xl"
          style={{
            background: `linear-gradient(90deg, 
              transparent, 
              rgba(168, 85, 247, ${0.1 + t * 0.15}), 
              transparent)`,
            opacity: 0.4 + t * 0.4,
            transition: 'opacity 60ms ease-out',
          }}
        />
      </span>
    );
  })
);

VoiceAmbientGlow.displayName = "VoiceAmbientGlow";
