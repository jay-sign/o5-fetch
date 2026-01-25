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
  /** State update rate (lower = less UI churn) */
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

/**
 * Lightweight microphone level meter (Web Audio API) for UI visualizers.
 * Designed to be smooth + low-lag while limiting React re-renders.
 */
export function useMicrophoneLevel({
  active,
  bandCount = 5,
  fps = 30,
  responsiveness = 0.25,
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

  // Keep array length stable if bandCount changes.
  const emptyBands = useMemo(
    () => Array.from({ length: bandCount }, () => 0),
    [bandCount]
  );

  const lastEmittedRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) {
      setError(null);
      setState({ level: 0, bands: emptyBands });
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
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.2;
        source.connect(analyser);

        const freq = new Uint8Array(analyser.frequencyBinCount);

        const tick = (now: number) => {
          if (!mounted || !analyser) return;

          analyser.getByteFrequencyData(freq);

          // Split into bandCount buckets
          const bucketSize = Math.max(1, Math.floor(freq.length / bandCount));
          let total = 0;

          for (let b = 0; b < bandCount; b++) {
            const startIdx = b * bucketSize;
            const endIdx = b === bandCount - 1 ? freq.length : startIdx + bucketSize;

            let sum = 0;
            for (let i = startIdx; i < endIdx; i++) sum += freq[i] ?? 0;
            const avg = sum / Math.max(1, endIdx - startIdx);

            // Normalize + gate noise floor a bit
            let v = avg / 255;
            const noiseFloor = 0.04;
            v = clamp01((v - noiseFloor) / (1 - noiseFloor));

            // Smooth per band
            smoothedBands[b] = smoothedBands[b] * (1 - responsiveness) + v * responsiveness;
            total += smoothedBands[b];
          }

          const level = clamp01(total / bandCount);

          // Limit React updates
          const minDeltaMs = 1000 / fps;
          if (now - lastEmittedRef.current >= minDeltaMs) {
            lastEmittedRef.current = now;
            const nextBands = Array.from(smoothedBands, (x) => clamp01(x));
            setState({ level, bands: nextBands });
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
