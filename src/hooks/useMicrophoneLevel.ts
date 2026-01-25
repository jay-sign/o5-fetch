import { useEffect, useMemo, useRef, useState } from "react";

type MicLevelState = {
  level: number;
  bands: number[];
};

export type UseMicrophoneLevelOptions = {
  active: boolean;
  bandCount?: number;
  fps?: number;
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
 * Smooth microphone level meter using Web Audio API.
 * Optimized for fluid UI animations with proper smoothing.
 */
export function useMicrophoneLevel({
  active,
  bandCount = 5,
  fps = 60,
  responsiveness = 0.2,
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

  useEffect(() => {
    if (!active) {
      setError(null);
      // Smooth fade out instead of instant
      const fadeOut = () => {
        setState(prev => {
          const newLevel = prev.level * 0.85;
          const newBands = prev.bands.map(b => b * 0.85);
          if (newLevel < 0.01) {
            return { level: 0, bands: emptyBands };
          }
          requestAnimationFrame(fadeOut);
          return { level: newLevel, bands: newBands };
        });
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
    let smoothedLevel = 0;

    const stop = async () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      try {
        source?.disconnect();
        analyser?.disconnect();
      } catch { /* ignore */ }

      try {
        stream?.getTracks().forEach((t) => t.stop());
      } catch { /* ignore */ }

      try {
        if (ctx && ctx.state !== "closed") await ctx.close();
      } catch { /* ignore */ }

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
        analyser.fftSize = 512; // Smaller for faster response
        analyser.smoothingTimeConstant = 0.4; // Built-in smoothing
        source.connect(analyser);

        const freq = new Uint8Array(analyser.frequencyBinCount);

        const tick = (now: number) => {
          if (!mounted || !analyser) return;

          analyser.getByteFrequencyData(freq);

          const bucketSize = Math.max(1, Math.floor(freq.length / bandCount));
          let total = 0;

          for (let b = 0; b < bandCount; b++) {
            const startIdx = b * bucketSize;
            const endIdx = b === bandCount - 1 ? freq.length : startIdx + bucketSize;

            let sum = 0;
            for (let i = startIdx; i < endIdx; i++) sum += freq[i] ?? 0;
            const avg = sum / Math.max(1, endIdx - startIdx);

            let v = avg / 255;
            const noiseFloor = 0.03;
            v = clamp01((v - noiseFloor) / (1 - noiseFloor));

            // Smooth with asymmetric attack/release
            const attack = responsiveness * 1.5;
            const release = responsiveness * 0.5;
            const factor = v > smoothedBands[b] ? attack : release;
            smoothedBands[b] = smoothedBands[b] * (1 - factor) + v * factor;
            total += smoothedBands[b];
          }

          const rawLevel = clamp01(total / bandCount);
          // Same asymmetric smoothing for level
          const levelFactor = rawLevel > smoothedLevel ? responsiveness * 1.5 : responsiveness * 0.5;
          smoothedLevel = smoothedLevel * (1 - levelFactor) + rawLevel * levelFactor;

          const minDeltaMs = 1000 / fps;
          if (now - lastEmittedRef.current >= minDeltaMs) {
            lastEmittedRef.current = now;
            const nextBands = Array.from(smoothedBands, (x) => clamp01(x));
            setState({ level: clamp01(smoothedLevel), bands: nextBands });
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
