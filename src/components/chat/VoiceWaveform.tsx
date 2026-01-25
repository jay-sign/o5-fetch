import { forwardRef, memo, useMemo } from "react";
import { cn } from "@/lib/utils";

interface VoiceWaveformProps {
  isActive: boolean;
  /** Optional per-bar levels (0..1). If omitted, waveform will stay low. */
  levels?: number[];
  className?: string;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

// Premium voice waveform that reacts to microphone bands (no random CSS-only motion)
export const VoiceWaveform = memo(
  forwardRef<HTMLDivElement, VoiceWaveformProps>(function VoiceWaveform(
    { isActive, levels, className }: VoiceWaveformProps,
    ref
  ) {
    const weights = useMemo(() => [0.8, 1.0, 1.15, 0.95, 0.75], []);

    if (!isActive) return null;

    const safeLevels = Array.from({ length: 5 }, (_, i) =>
      clamp01((levels?.[i] ?? 0) * (weights[i] ?? 1))
    );

    return (
      <div ref={ref} className={cn("flex items-center gap-[3px]", className)}>
        {safeLevels.map((v, i) => {
          const scale = 0.2 + v * 0.8;
          const opacity = 0.45 + v * 0.55;

          return (
            <span
              key={i}
              className={cn(
                "w-[3px] h-5 rounded-full",
                "bg-gradient-to-t from-foreground/40 via-foreground/70 to-foreground",
                "origin-center will-change-transform",
                "transition-[transform,opacity] duration-75 ease-out",
                "motion-reduce:transition-none"
              )}
              style={{
                transform: `scaleY(${scale})`,
                opacity,
              }}
            />
          );
        })}
      </div>
    );
  })
);

VoiceWaveform.displayName = "VoiceWaveform";

type VoiceAmbientGlowProps = {
  isActive: boolean;
  /** 0..1 intensity (typically overall mic level) */
  intensity?: number;
};

// Ambient glow behind the mic button; intensity follows real mic level.
export const VoiceAmbientGlow = memo(
  forwardRef<HTMLSpanElement, VoiceAmbientGlowProps>(function VoiceAmbientGlow(
    { isActive, intensity = 0 }: VoiceAmbientGlowProps,
    ref
  ) {
    if (!isActive) return null;
    const t = clamp01(intensity);

    return (
      <span ref={ref} aria-hidden className="absolute inset-0 pointer-events-none">
        {/* Outer soft aura */}
        <span
          className={cn(
            "absolute -inset-2 rounded-2xl",
            "bg-gradient-to-br from-primary/25 via-accent/15 to-secondary/25",
            "blur-xl"
          )}
          style={{
            opacity: 0.14 + t * 0.42,
            transform: `scale(${1 + t * 0.18})`,
          }}
        />
        {/* Inner ring */}
        <span
          className={cn(
            "absolute -inset-1 rounded-xl",
            "bg-gradient-to-br from-foreground/10 to-foreground/5"
          )}
          style={{
            opacity: 0.08 + t * 0.22,
            transform: `scale(${1 + t * 0.06})`,
          }}
        />
        {/* Core glow */}
        <span
          className={cn("absolute inset-0 rounded-xl", "bg-foreground/5")}
          style={{ opacity: 0.06 + t * 0.2 }}
        />
      </span>
    );
  })
);

VoiceAmbientGlow.displayName = "VoiceAmbientGlow";

