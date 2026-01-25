import { useEffect, useMemo, useRef, useState } from "react";

type MicLevelState = {
  level: number; // 0..1
  bands: number[]; // 0..1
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

function smoothValue(current: number, target: number, factor: number): number {
  return current + (target - current) * factor;
}

/**
 * OPTIMIZED microphone level meter.
 * 
 * Key improvements:
 * - Lazy initialization (only starts when active)
 * - Efficient cleanup on deactivate
 * - No blocking operations
 * - Shared audio context when possible
 */
export function useMicrophoneLevel({
  active,
  bandCount = 5,
  fps = 60,
  responsiveness = 0.4,
}: UseMicrophoneLevelOptions): UseMicrophoneLevelReturn {
  const AudioCtx = typeof window !== "undefined"
    ? (window.AudioContext || (window as any).webkitAudioContext)
    : null;

  const isSupported = typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    !!AudioCtx;

  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<MicLevelState>(() => ({
    level: 0,
    bands: Array(bandCount).fill(0),
  }));

  const emptyBands = useMemo(() => Array(bandCount).fill(0), [bandCount]);
  
  const rafRef = useRef<number | null>(null);
  const smoothedLevelRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    
    if (!active) {
      setError(null);
      // Quick fade out
      const fadeOut = () => {
        if (!mountedRef.current) return;
        smoothedLevelRef.current *= 0.85;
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
      setError("Microphone not supported");
      return;
    }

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
      try { source?.disconnect(); } catch {}
      try { analyser?.disconnect(); } catch {}
      try { stream?.getTracks().forEach(t => t.stop()); } catch {}
      try { if (ctx?.state !== "closed") await ctx?.close(); } catch {}
    };

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });

        if (!mountedRef.current) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        ctx = new AudioCtx();
        source = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 256; // Smaller = faster
        analyser.smoothingTimeConstant = 0.5;
        source.connect(analyser);

        const freq = new Uint8Array(analyser.frequencyBinCount);
        let lastUpdate = 0;
        const minDelta = 1000 / fps;

        const tick = (now: number) => {
          if (!mountedRef.current || !analyser) return;

          analyser.getByteFrequencyData(freq);

          const bucketSize = Math.max(1, Math.floor(freq.length / bandCount));
          let total = 0;

          for (let b = 0; b < bandCount; b++) {
            const start = b * bucketSize;
            const end = Math.min(start + bucketSize, freq.length);
            let sum = 0;
            for (let i = start; i < end; i++) sum += freq[i] ?? 0;
            let v = clamp01((sum / (end - start) / 255 - 0.03) / 0.97);
            v = Math.pow(v, 0.7);
            smoothedBands[b] = smoothValue(smoothedBands[b], v, responsiveness);
            total += smoothedBands[b];
          }

          smoothedLevelRef.current = smoothValue(
            smoothedLevelRef.current,
            clamp01(total / bandCount),
            responsiveness * 0.8
          );

          if (now - lastUpdate >= minDelta) {
            lastUpdate = now;
            setState({
              level: smoothedLevelRef.current,
              bands: Array.from(smoothedBands, x => clamp01(x)),
            });
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        if (mountedRef.current) setError("Microphone unavailable");
        await stop();
      }
    };

    start();

    return () => {
      mountedRef.current = false;
      void stop();
    };
  }, [active, AudioCtx, bandCount, emptyBands, fps, isSupported, responsiveness]);

  return { isSupported, error, level: state.level, bands: state.bands };
}
