import { memo, useCallback, useEffect, useRef } from "react";
import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";

interface VoiceButtonProps {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

export const VoiceButton = memo(function VoiceButton({
  isListening,
  onToggle,
  className,
}: VoiceButtonProps) {
  const barsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const smoothLevelRef = useRef(0);
  const isMeterRunningRef = useRef(false);

  const stopMeter = useCallback(() => {
    isMeterRunningRef.current = false;

    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }

    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    analyserRef.current = null;
    dataRef.current = null;

    // close() can reject on some browsers if already closed
    if (ctx) ctx.close().catch(() => {});

    smoothLevelRef.current = 0;
    // Reset bars to calm state
    for (const el of barsRef.current) {
      if (!el) continue;
      el.style.height = "4px";
      el.style.opacity = "0.5";
    }
    // Reset ring
    if (ringRef.current) {
      ringRef.current.style.transform = "scale(1)";
      ringRef.current.style.opacity = "0";
    }
  }, []);

  const startMeter = useCallback(async () => {
    if (isMeterRunningRef.current) return;

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx || !navigator.mediaDevices?.getUserMedia) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const ctx: AudioContext = new AudioCtx();
      // Some browsers start suspended; try to resume (safe to ignore)
      ctx.resume?.().catch(() => {});

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.85;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      // Ensure ArrayBuffer-backed TypedArray (avoids SharedArrayBuffer typing issues)
      dataRef.current = new Uint8Array<ArrayBuffer>(new ArrayBuffer(analyser.fftSize));
      isMeterRunningRef.current = true;

      const multipliers = [0.55, 0.85, 1.15, 0.9, 0.65];
      const phases = [0, 1.3, 2.1, 0.7, 1.9];
      const minH = 4;
      const maxH = 18;

      const tick = (tMs: number) => {
        const a = analyserRef.current;
        const data = dataRef.current;
        if (!isMeterRunningRef.current || !a || !data) return;

        a.getByteTimeDomainData(data);

        // RMS level (0..~1)
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        let level = clamp01(rms * 2.8);

        // Smooth to prevent jitter (fast attack, slower release feel)
        const prev = smoothLevelRef.current;
        const lerp = level > prev ? 0.35 : 0.18;
        level = prev + (level - prev) * lerp;
        smoothLevelRef.current = level;

        const t = tMs / 180;
        const opacity = 0.35 + level * 0.65;

        for (let i = 0; i < barsRef.current.length; i++) {
          const el = barsRef.current[i];
          if (!el) continue;

          const wobble = Math.sin(t + phases[i]) * 0.18;
          const v = clamp01(level * (1 + wobble));
          const h = minH + (maxH - minH) * v * multipliers[i];

          el.style.height = `${h.toFixed(1)}px`;
          el.style.opacity = `${opacity.toFixed(3)}`;
        }

        // Update volume ring - scale from 1 to 1.5 based on level
        if (ringRef.current) {
          const ringScale = 1 + level * 0.6;
          const ringOpacity = 0.15 + level * 0.45;
          ringRef.current.style.transform = `scale(${ringScale.toFixed(3)})`;
          ringRef.current.style.opacity = `${ringOpacity.toFixed(3)}`;
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // If mic permission is denied/unavailable, keep UI calm (no fake randomness)
      stopMeter();
    }
  }, [stopMeter]);

  useEffect(() => {
    if (!isListening) stopMeter();
    return () => stopMeter();
  }, [isListening, stopMeter]);

  const handleClick = useCallback(async () => {
    // Ensure AudioContext + mic access starts from a user gesture for best compatibility
    if (!isListening) {
      await startMeter();
    } else {
      stopMeter();
    }
    onToggle();
  }, [isListening, onToggle, startMeter, stopMeter]);

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        "relative flex items-center justify-center gap-2 rounded-xl",
        "transition-all duration-300 ease-out",
        "focus:outline-none",
        isListening
          ? "h-9 px-3 bg-muted/30 text-foreground border border-border/60"
          : "w-8 h-8 bg-muted/25 border border-border/40 text-foreground/50 hover:text-foreground/80 hover:bg-muted/35",
        className
      )}
    >
      {/* Live volume ring - reacts to actual voice level */}
      {isListening && (
        <span
          ref={ringRef}
          className={cn(
            "absolute inset-0 rounded-xl pointer-events-none",
            "border-2 border-[hsl(var(--phase-synthesis))]",
            "transition-[transform,opacity] duration-75 ease-out",
            "will-change-[transform,opacity]"
          )}
          style={{ transform: "scale(1)", opacity: 0 }}
        />
      )}

      {/* Outer ambient glow */}
      {isListening && (
        <span
          className={cn(
            "absolute -inset-3 rounded-2xl blur-xl pointer-events-none",
            "bg-[hsl(var(--phase-synthesis)/0.12)]",
            "animate-[voiceGlow_2.2s_ease-in-out_infinite]"
          )}
        />
      )}

      {/* Inner core glow */}
      {isListening && (
        <span
          className={cn(
            "absolute -inset-1 rounded-xl blur-md pointer-events-none",
            "bg-[hsl(var(--phase-thinking)/0.08)]",
            "animate-[voiceCoreGlow_0.9s_ease-in-out_infinite]"
          )}
        />
      )}

      <Mic
        className={cn(
          "relative z-10 transition-all duration-200",
          isListening ? "w-3.5 h-3.5" : "w-4 h-4"
        )}
        strokeWidth={2}
      />

      {isListening && (
        <div className="relative z-10 flex items-center gap-[3px] h-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <span
              // eslint-disable-next-line react/no-array-index-key
              key={i}
              ref={(el) => {
                barsRef.current[i] = el;
              }}
              className={cn(
                "w-[3px] rounded-full",
                "bg-gradient-to-t from-foreground/25 via-foreground/60 to-foreground",
                "transition-[height,opacity] duration-75 ease-out",
                "will-change-[height,opacity]"
              )}
              style={{ height: "4px", opacity: 0.5 }}
            />
          ))}
        </div>
      )}
    </button>
  );
});
