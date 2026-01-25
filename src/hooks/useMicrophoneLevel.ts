import { useEffect, useMemo, useRef, useState } from "react";

type MicLevelState = {
  level: number; // 0..1
  bands: number[]; // 0..1, length = bandCount
};

export type UseMicrophoneLevelOptions = {
  /** Start/stop the meter */
  active: boolean;
  /** Number of bands to return for visualizers */
  bandCount?: number;
  /** State update rate (higher = smoother animations) */
  fps?: number;
  /** 0..1, higher = snappier, lower = smoother */
  responsiveness?: number;
};

export type UseMicrophoneLevelReturn = {
  isSupported: boolean;
  error: string | null;
  level: number;
  bands: number[];
};

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

// Exponential smoothing for ultra-smooth transitions
function smoothValue(current: number, target: number, factor: number): number {
  return current + (target - current) * factor;
}

/**
 * Ultra-smooth microphone level meter with optimized audio processing.
 * Uses exponential smoothing and high refresh rate for buttery animations.
 */
export function useMicrophoneLevel({
  active,
  bandCount = 5,
  fps = 60, // Higher FPS for smoother animations
  responsiveness = 0.35, // Slightly more responsive
}: UseMicrophoneLevelOptions): UseMicrophoneLevelReturn {
  const AudioCtx =
    typeof window !== "undefined"
      ? (window.AudioContext || (window as any).webkitAudioContext)
      : null;

  const isSupported =
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    !!AudioCtx;

  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<MicLevelState>(() => ({
    level: 0,
    bands: Array.from({ length: bandCount }, () => 0),
  }));

  const emptyBands = useMemo(
    () => Array.from({ length: bandCount }, () => 0),
    [bandCount]
  );

  const lastEmittedRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const smoothedLevelRef = useRef(0);

  useEffect(() => {
    if (!active) {
      setError(null);
      // Smooth fade out instead of instant reset
      const fadeOut = () => {
        smoothedLevelRef.current = smoothValue(smoothedLevelRef.current, 0, 0.15);
        if (smoothedLevelRef.current > 0.001) {
          setState({ level: smoothedLevelRef.current, bands: emptyBands });
          requestAnimationFrame(fadeOut);
        } else {
          smoothedLevelRef.current = 0;
          setState({ level: 0, bands: emptyBands });
        }
      };
      fadeOut();
      return;
    }

    if (!isSupported) {
      setError("Microphone level meter not supported");
      return;
    }

    let mounted = true;

    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;

    const smoothedBands = new Float32Array(bandCount);

    const stop = async () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      try {
        source?.disconnect();
        analyser?.disconnect();
      } catch {
        // ignore
      }

      try {
        stream?.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }

      try {
        if (ctx && ctx.state !== "closed") await ctx.close();
      } catch {
        // ignore
      }

      stream = null;
      ctx = null;
      analyser = null;
      source = null;
    };

    const start = async () => {
      setError(null);

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        ctx = new AudioCtx();
        source = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512; // Smaller for faster processing
        analyser.smoothingTimeConstant = 0.4; // More smoothing in analyser
        source.connect(analyser);

        const freq = new Uint8Array(analyser.frequencyBinCount);

        const tick = (now: number) => {
          if (!mounted || !analyser) return;

          analyser.getByteFrequencyData(freq);

          // Split into bandCount buckets with weighted averaging
          const bucketSize = Math.max(1, Math.floor(freq.length / bandCount));
          let total = 0;

          for (let b = 0; b < bandCount; b++) {
            const startIdx = b * bucketSize;
            const endIdx = b === bandCount - 1 ? freq.length : startIdx + bucketSize;

            let sum = 0;
            let weight = 0;
            for (let i = startIdx; i < endIdx; i++) {
              // Weight center frequencies higher
              const w = 1 - Math.abs(i - (startIdx + endIdx) / 2) / (endIdx - startIdx);
              sum += (freq[i] ?? 0) * w;
              weight += w;
            }
            const avg = sum / Math.max(1, weight);

            // Normalize with noise gate
            let v = avg / 255;
            const noiseFloor = 0.03;
            v = clamp01((v - noiseFloor) / (1 - noiseFloor));

            // Apply perceptual curve for more natural response
            v = Math.pow(v, 0.7);

            // Exponential smoothing per band
            smoothedBands[b] = smoothValue(smoothedBands[b], v, responsiveness);
            total += smoothedBands[b];
          }

          const rawLevel = clamp01(total / bandCount);
          
          // Extra smoothing on overall level for butter-smooth feel
          smoothedLevelRef.current = smoothValue(
            smoothedLevelRef.current, 
            rawLevel, 
            responsiveness * 0.8
          );

          // High-frequency updates for smooth animations
          const minDeltaMs = 1000 / fps;
          if (now - lastEmittedRef.current >= minDeltaMs) {
            lastEmittedRef.current = now;
            const nextBands = Array.from(smoothedBands, (x) => clamp01(x));
            setState({ level: smoothedLevelRef.current, bands: nextBands });
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (e) {
        if (!mounted) return;
        setError("Microphone meter unavailable");
        await stop();
      }
    };

    start();

    return () => {
      mounted = false;
      void stop();
    };
  }, [active, AudioCtx, bandCount, emptyBands, fps, isSupported, responsiveness]);

  return {
    isSupported,
    error,
    level: state.level,
    bands: state.bands,
  };
}
