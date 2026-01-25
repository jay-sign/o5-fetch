import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";
import { useMemo } from "react";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Ultra-smooth voice input button with layered animations.
 * Features butter-smooth transitions and voice-reactive glow.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level } = useMicrophoneLevel({
    active: isListening,
    bandCount: 3,
    fps: 60, // High FPS for smooth animations
    responsiveness: 0.35,
  });

  // Smooth intensity curve for natural feel
  const intensity = useMemo(() => Math.pow(level, 0.6), [level]);

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        "relative w-9 h-9 flex items-center justify-center rounded-full",
        "transition-all duration-500 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40",
        isListening
          ? "bg-red-500 text-white"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
      style={{
        boxShadow: isListening 
          ? `0 0 ${12 + intensity * 20}px ${4 + intensity * 8}px rgba(239, 68, 68, ${0.25 + intensity * 0.25})`
          : undefined,
        transition: 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.15s ease-out',
      }}
    >
      {/* Smooth ripple rings */}
      {isListening && (
        <>
          <span 
            className="absolute inset-0 rounded-full bg-red-500/50"
            style={{
              animation: 'voice-ripple 2s cubic-bezier(0.4, 0, 0.2, 1) infinite',
            }}
          />
          <span 
            className="absolute inset-0 rounded-full bg-red-500/35"
            style={{
              animation: 'voice-ripple 2s cubic-bezier(0.4, 0, 0.2, 1) infinite 0.6s',
            }}
          />
          <span 
            className="absolute inset-0 rounded-full bg-red-500/20"
            style={{
              animation: 'voice-ripple 2s cubic-bezier(0.4, 0, 0.2, 1) infinite 1.2s',
            }}
          />
          
          {/* Voice-reactive inner pulse */}
          <span
            className="absolute inset-0 rounded-full bg-white/30"
            style={{
              transform: `scale(${1 + intensity * 0.2})`,
              opacity: intensity * 0.6,
              transition: 'transform 0.1s ease-out, opacity 0.1s ease-out',
            }}
          />
        </>
      )}

      {/* Mic icon with smooth scaling */}
      <Mic
        className="relative z-10 w-4 h-4"
        style={{
          transform: isListening ? `scale(${1 + intensity * 0.12})` : 'scale(1)',
          transition: 'transform 0.1s ease-out',
        }}
        strokeWidth={2}
      />
    </button>
  );
}
