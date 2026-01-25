import React, { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface VoiceButtonProps {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
}

/**
 * Premium voice button with reactive orb visualization
 * Uses Web Audio API to analyze actual microphone volume
 */
export const VoiceButton = forwardRef<HTMLButtonElement, VoiceButtonProps>(
  function VoiceButton({ isListening, onToggle, className }, ref) {
    const [audioLevel, setAudioLevel] = useState(0);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const rafRef = useRef<number | null>(null);
    const smoothLevelRef = useRef(0);

    const stopAudioAnalysis = useCallback(() => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }

      analyserRef.current = null;
      smoothLevelRef.current = 0;
      setAudioLevel(0);
    }, []);

    const startAudioAnalysis = useCallback(async () => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx || !navigator.mediaDevices?.getUserMedia) return;

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });

        const ctx = new AudioCtx();
        await ctx.resume();

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.4;
        source.connect(analyser);

        streamRef.current = stream;
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!analyserRef.current) return;

          analyserRef.current.getByteFrequencyData(dataArray);
          
          // Calculate average volume from frequency data
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          const normalizedLevel = Math.min(1, avg / 128);

          // Smooth the level with fast attack, slower decay
          const prev = smoothLevelRef.current;
          const smoothing = normalizedLevel > prev ? 0.4 : 0.15;
          const smoothed = prev + (normalizedLevel - prev) * smoothing;
          smoothLevelRef.current = smoothed;

          setAudioLevel(smoothed);
          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        console.error("Failed to start audio analysis:", err);
        stopAudioAnalysis();
      }
    }, [stopAudioAnalysis]);

    // Start/stop audio analysis based on listening state
    useEffect(() => {
      if (isListening) {
        startAudioAnalysis();
      } else {
        stopAudioAnalysis();
      }

      return () => stopAudioAnalysis();
    }, [isListening, startAudioAnalysis, stopAudioAnalysis]);

    // Dynamic styles based on audio level
    const orbScale = 1 + audioLevel * 0.4;
    const glowIntensity = 0.3 + audioLevel * 0.7;
    const pulseScale = 1 + audioLevel * 0.6;

    return (
      <button
        ref={ref}
        type="button"
        onClick={onToggle}
        aria-pressed={isListening}
        aria-label={isListening ? "Stop voice input" : "Start voice input"}
        className={cn(
          "relative flex items-center justify-center",
          "rounded-full transition-all duration-300 ease-out",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          isListening
            ? "w-14 h-14 bg-gradient-to-br from-rose-500/90 via-pink-500/80 to-purple-600/90"
            : "w-10 h-10 bg-muted/30 border border-border/50 hover:bg-muted/50 hover:border-border",
          className
        )}
        style={isListening ? { transform: `scale(${orbScale})` } : undefined}
      >
        {/* Outer glow ring - reacts to voice */}
        {isListening && (
          <>
            {/* Pulsing outer ring */}
            <span
              className="absolute inset-0 rounded-full bg-gradient-to-br from-rose-400/40 via-pink-400/30 to-purple-500/40"
              style={{
                transform: `scale(${pulseScale})`,
                opacity: glowIntensity * 0.6,
                transition: "transform 0.1s ease-out, opacity 0.1s ease-out",
              }}
            />
            
            {/* Blur glow */}
            <span
              className="absolute -inset-3 rounded-full blur-xl"
              style={{
                background: `radial-gradient(circle, rgba(244,114,182,${glowIntensity * 0.5}) 0%, rgba(168,85,247,${glowIntensity * 0.3}) 50%, transparent 70%)`,
                transition: "background 0.1s ease-out",
              }}
            />

            {/* Inner reactive core */}
            <span
              className="absolute inset-1 rounded-full bg-gradient-to-br from-white/30 to-transparent"
              style={{
                opacity: 0.4 + audioLevel * 0.6,
                transition: "opacity 0.1s ease-out",
              }}
            />

            {/* Animated ripples when speaking */}
            {audioLevel > 0.1 && (
              <>
                <span
                  className="absolute inset-0 rounded-full border-2 border-white/20 animate-ping"
                  style={{ animationDuration: "1s" }}
                />
                <span
                  className="absolute -inset-2 rounded-full border border-pink-400/30 animate-ping"
                  style={{ animationDuration: "1.5s", animationDelay: "0.2s" }}
                />
              </>
            )}
          </>
        )}

        {/* Mic icon */}
        {isListening ? (
          <Mic
            className="relative z-10 w-6 h-6 text-white drop-shadow-lg"
            strokeWidth={2.5}
            style={{
              transform: `scale(${1 + audioLevel * 0.15})`,
              transition: "transform 0.1s ease-out",
            }}
          />
        ) : (
          <Mic
            className="w-4 h-4 text-foreground/60 transition-colors group-hover:text-foreground/80"
            strokeWidth={2}
          />
        )}

        {/* Volume level indicator bars */}
        {isListening && (
          <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 flex items-end gap-0.5 h-3">
            {[0.2, 0.4, 0.6, 0.8, 1.0].map((threshold, i) => (
              <span
                key={i}
                className={cn(
                  "w-1 rounded-full transition-all duration-75",
                  audioLevel >= threshold
                    ? "bg-gradient-to-t from-pink-500 to-rose-400"
                    : "bg-white/20"
                )}
                style={{
                  height: `${4 + i * 2}px`,
                  opacity: audioLevel >= threshold ? 1 : 0.3,
                }}
              />
            ))}
          </div>
        )}
      </button>
    );
  }
);

VoiceButton.displayName = "VoiceButton";
