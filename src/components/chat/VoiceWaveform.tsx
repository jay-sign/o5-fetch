import { forwardRef, memo, useMemo } from "react";
import { cn } from "@/lib/utils";

interface VoiceWaveformProps {
  isActive: boolean;
  /** Overall level 0..1 from mic */
  level?: number;
  /** Per-band levels for fine-grained visualization */
  bands?: number[];
  className?: string;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

/**
 * Premium smooth wave/bell curve visualization.
 * Uses SVG path for fluid organic motion instead of bars.
 */
export const VoiceWaveform = memo(
  forwardRef<HTMLDivElement, VoiceWaveformProps>(function VoiceWaveform(
    { isActive, level = 0, bands, className }: VoiceWaveformProps,
    ref
  ) {
    // Generate smooth wave points from bands or level
    const wavePoints = useMemo(() => {
      const pointCount = 7;
      const points: number[] = [];
      
      for (let i = 0; i < pointCount; i++) {
        // Bell curve distribution - center points higher
        const bellFactor = Math.exp(-Math.pow((i - (pointCount - 1) / 2) / 1.8, 2));
        const bandValue = bands?.[Math.min(i, (bands?.length || 1) - 1)] ?? level;
        const value = clamp01(bandValue * bellFactor);
        points.push(value);
      }
      
      return points;
    }, [bands, level]);

    if (!isActive) return null;

    // Generate smooth SVG wave path
    const width = 48;
    const height = 24;
    const baseY = height / 2;
    const maxAmplitude = height * 0.4;
    
    const pathPoints = wavePoints.map((v, i) => {
      const x = (i / (wavePoints.length - 1)) * width;
      const amplitude = v * maxAmplitude;
      return { x, y: baseY - amplitude };
    });
    
    // Create smooth bezier curve through points
    const generateSmoothPath = (points: { x: number; y: number }[]) => {
      if (points.length < 2) return '';
      
      let path = `M ${points[0].x} ${points[0].y}`;
      
      for (let i = 0; i < points.length - 1; i++) {
        const curr = points[i];
        const next = points[i + 1];
        const cpX = (curr.x + next.x) / 2;
        
        path += ` Q ${cpX} ${curr.y} ${next.x} ${next.y}`;
      }
      
      return path;
    };
    
    // Mirror path for bottom wave
    const topPath = generateSmoothPath(pathPoints);
    const bottomPoints = pathPoints.map(p => ({ x: p.x, y: baseY + (baseY - p.y) }));
    const bottomPath = generateSmoothPath(bottomPoints);

    const avgLevel = clamp01(wavePoints.reduce((a, b) => a + b, 0) / wavePoints.length);

    return (
      <div 
        ref={ref} 
        className={cn(
          "relative flex items-center justify-center",
          className
        )}
        style={{ width: `${width}px`, height: `${height}px` }}
      >
        <svg 
          width={width} 
          height={height} 
          className="overflow-visible"
          style={{ filter: `blur(${0.3 + avgLevel * 0.2}px)` }}
        >
          {/* Glow layer */}
          <defs>
            <linearGradient id="waveGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="hsl(var(--foreground))" stopOpacity="0.2" />
              <stop offset="50%" stopColor="hsl(var(--foreground))" stopOpacity={0.4 + avgLevel * 0.4} />
              <stop offset="100%" stopColor="hsl(var(--foreground))" stopOpacity="0.2" />
            </linearGradient>
            <linearGradient id="waveGradientCore" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="hsl(var(--foreground))" stopOpacity="0.3" />
              <stop offset="50%" stopColor="hsl(var(--foreground))" stopOpacity={0.6 + avgLevel * 0.3} />
              <stop offset="100%" stopColor="hsl(var(--foreground))" stopOpacity="0.3" />
            </linearGradient>
          </defs>
          
          {/* Top wave - main */}
          <path
            d={topPath}
            fill="none"
            stroke="url(#waveGradientCore)"
            strokeWidth={2 + avgLevel}
            strokeLinecap="round"
            className="transition-all duration-75 ease-out"
          />
          
          {/* Bottom wave - mirrored */}
          <path
            d={bottomPath}
            fill="none"
            stroke="url(#waveGradient)"
            strokeWidth={1.5 + avgLevel * 0.5}
            strokeLinecap="round"
            className="transition-all duration-75 ease-out"
          />
          
          {/* Center line - subtle */}
          <line
            x1="0"
            y1={baseY}
            x2={width}
            y2={baseY}
            stroke="hsl(var(--foreground))"
            strokeOpacity={0.1 + avgLevel * 0.1}
            strokeWidth="0.5"
          />
        </svg>
      </div>
    );
  })
);

VoiceWaveform.displayName = "VoiceWaveform";

type VoiceAmbientGlowProps = {
  isActive: boolean;
  /** 0..1 intensity (overall mic level) */
  intensity?: number;
};

/**
 * Ambient glow behind mic button - reacts to real mic level
 */
export const VoiceAmbientGlow = memo(
  forwardRef<HTMLSpanElement, VoiceAmbientGlowProps>(function VoiceAmbientGlow(
    { isActive, intensity = 0 }: VoiceAmbientGlowProps,
    ref
  ) {
    if (!isActive) return null;
    const t = clamp01(intensity);

    return (
      <span ref={ref} aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl">
        {/* Outer soft pulse */}
        <span
          className={cn(
            "absolute -inset-3 rounded-2xl",
            "bg-gradient-radial from-primary/20 via-accent/10 to-transparent",
            "animate-[voice-ambient-pulse_2s_ease-in-out_infinite]"
          )}
          style={{
            opacity: 0.2 + t * 0.5,
            transform: `scale(${1 + t * 0.15})`,
          }}
        />
        
        {/* Inner reactive ring */}
        <span
          className={cn(
            "absolute -inset-1 rounded-xl",
            "bg-gradient-to-br from-foreground/8 to-foreground/4",
            "transition-all duration-100 ease-out"
          )}
          style={{
            opacity: 0.1 + t * 0.3,
            transform: `scale(${1 + t * 0.08})`,
          }}
        />
        
        {/* Core glow */}
        <span
          className={cn(
            "absolute inset-0 rounded-xl",
            "bg-foreground/5",
            "transition-opacity duration-75"
          )}
          style={{ opacity: 0.05 + t * 0.15 }}
        />
      </span>
    );
  })
);

VoiceAmbientGlow.displayName = "VoiceAmbientGlow";
