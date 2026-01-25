import { useEffect, useMemo, useRef, useState } from 'react';

export interface UseMicrophoneLevelOptions {
  /** Whether to actively monitor microphone levels */
  active: boolean;
  
  /** Number of frequency bands to analyze (default: 5) */
  bandCount?: number;
  
  /** Target frames per second for updates (default: 60) */
  fps?: number;
  
  /** Smoothing factor 0-1, higher = more responsive (default: 0.4) */
  responsiveness?: number;
}

export interface UseMicrophoneLevelReturn {
  /** Browser supports audio analysis */
  isSupported: boolean;
  
  /** Error message if any */
  error: string | null;
  
  /** Overall audio level 0-1 */
  level: number;
  
  /** Individual frequency band levels 0-1 */
  bands: number[];
}

// === HELPERS ===

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function lerp(current: number, target: number, factor: number): number {
  return current + (target - current) * factor;
}

/**
 * OPTIMIZED microphone level meter.
 * 
 * Features:
 * - Lazy initialization (only starts when active)
 * - Efficient cleanup on deactivate
 * - Smooth fade-out when stopping
 * - Throttled state updates to prevent re-render spam
 */
export function useMicrophoneLevel({
  active,
  bandCount = 5,
  fps = 60,
  responsiveness = 0.4,
}: UseMicrophoneLevelOptions): UseMicrophoneLevelReturn {
  // === BROWSER SUPPORT ===
  const AudioCtx = typeof window !== 'undefined'
    ? window.AudioContext || (window as any).webkitAudioContext
    : null;
  
  const isSupported = 
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    !!AudioCtx;
  
  // === STATE ===
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [bands, setBands] = useState<number[]>(() => Array(bandCount).fill(0));
  
  // === REFS ===
  const mountedRef = useRef(true);
  const rafRef = useRef<number>();
  const smoothedLevelRef = useRef(0);
  const smoothedBandsRef = useRef<Float32Array>(new Float32Array(bandCount));
  
  // Empty bands for fade-out
  const emptyBands = useMemo(() => Array(bandCount).fill(0), [bandCount]);
  
  useEffect(() => {
    mountedRef.current = true;
    
    // === INACTIVE: FADE OUT ===
    if (!active) {
      setError(null);
      
      const fadeOut = () => {
        if (!mountedRef.current) return;
        
        smoothedLevelRef.current *= 0.85;
        
        if (smoothedLevelRef.current > 0.001) {
          setLevel(smoothedLevelRef.current);
          setBands(emptyBands);
          requestAnimationFrame(fadeOut);
        } else {
          smoothedLevelRef.current = 0;
          setLevel(0);
          setBands(emptyBands);
        }
      };
      
      fadeOut();
      return;
    }
    
    // === UNSUPPORTED ===
    if (!isSupported) {
      setError('Microphone not supported');
      return;
    }
    
    // === ACTIVE: START MONITORING ===
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    
    const cleanup = async () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = undefined;
      }
      
      try { source?.disconnect(); } catch {}
      try { analyser?.disconnect(); } catch {}
      try { stream?.getTracks().forEach(t => t.stop()); } catch {}
      try { 
        if (audioCtx?.state !== 'closed') {
          await audioCtx?.close();
        }
      } catch {}
    };
    
    const startMonitoring = async () => {
      try {
        // Get microphone stream
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        
        if (!mountedRef.current) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        
        // Setup audio analysis
        audioCtx = new AudioCtx!();
        source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        
        // Optimized settings for responsiveness
        analyser.fftSize = 256; // Smaller = faster
        analyser.smoothingTimeConstant = 0.5;
        source.connect(analyser);
        
        const frequencyData = new Uint8Array(analyser.frequencyBinCount);
        const minInterval = 1000 / fps;
        let lastUpdate = 0;
        
        // Ensure smoothedBands has correct size
        if (smoothedBandsRef.current.length !== bandCount) {
          smoothedBandsRef.current = new Float32Array(bandCount);
        }
        
        const tick = (timestamp: number) => {
          if (!mountedRef.current || !analyser) return;
          
          // Get frequency data
          analyser.getByteFrequencyData(frequencyData);
          
          // Calculate band levels
          const bucketSize = Math.max(1, Math.floor(frequencyData.length / bandCount));
          let totalLevel = 0;
          
          for (let b = 0; b < bandCount; b++) {
            const start = b * bucketSize;
            const end = Math.min(start + bucketSize, frequencyData.length);
            
            // Average this band's frequencies
            let sum = 0;
            for (let i = start; i < end; i++) {
              sum += frequencyData[i];
            }
            
            // Normalize to 0-1 with floor removal and curve
            let rawLevel = clamp01((sum / (end - start) / 255 - 0.03) / 0.97);
            rawLevel = Math.pow(rawLevel, 0.7); // Perception curve
            
            // Smooth
            smoothedBandsRef.current[b] = lerp(
              smoothedBandsRef.current[b],
              rawLevel,
              responsiveness
            );
            
            totalLevel += smoothedBandsRef.current[b];
          }
          
          // Overall level
          smoothedLevelRef.current = lerp(
            smoothedLevelRef.current,
            clamp01(totalLevel / bandCount),
            responsiveness * 0.8
          );
          
          // Throttled state updates
          if (timestamp - lastUpdate >= minInterval) {
            lastUpdate = timestamp;
            setLevel(smoothedLevelRef.current);
            setBands(Array.from(smoothedBandsRef.current, clamp01));
          }
          
          rafRef.current = requestAnimationFrame(tick);
        };
        
        rafRef.current = requestAnimationFrame(tick);
        
      } catch (err) {
        if (mountedRef.current) {
          setError('Microphone unavailable');
        }
        await cleanup();
      }
    };
    
    startMonitoring();
    
    return () => {
      mountedRef.current = false;
      cleanup();
    };
  }, [active, AudioCtx, bandCount, emptyBands, fps, isSupported, responsiveness]);
  
  return { isSupported, error, level, bands };
}
