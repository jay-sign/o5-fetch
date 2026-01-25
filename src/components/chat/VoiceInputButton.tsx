import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Voice input button that elegantly slides left and scales up when active.
 * Uses smooth transitions to make the movement feel intentional.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level } = useMicrophoneLevel({
    active: isListening,
    bandCount: 3,
    fps: 30,
    responsiveness: 0.4,
  });

  const intensity = Math.pow(level, 0.5);

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        "relative flex items-center justify-center rounded-full",
        "transition-all duration-300 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        isListening
          ? "w-11 h-11 -translate-x-3 bg-foreground text-background shadow-lg shadow-foreground/25"
          : "w-9 h-9 text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
    >
      {/* Outer breathing glow when listening */}
      {isListening && (
        <span
          className="absolute inset-0 rounded-full bg-foreground/20 animate-pulse"
          style={{
            transform: `scale(${1.3 + intensity * 0.2})`,
            opacity: 0.4 + intensity * 0.3,
          }}
        />
      )}

      {/* Voice-reactive ring */}
      {isListening && (
        <span
          className="absolute inset-0 rounded-full border-2 border-background/40 transition-all duration-75"
          style={{
            transform: `scale(${1 + intensity * 0.1})`,
            opacity: 0.5 + intensity * 0.5,
          }}
        />
      )}

      {/* Mic icon with voice-reactive scale */}
      <Mic
        className={cn(
          "relative z-10 transition-transform duration-100",
          isListening ? "w-5 h-5" : "w-4 h-4"
        )}
        style={{
          transform: isListening ? `scale(${1 + intensity * 0.15})` : undefined,
        }}
        strokeWidth={2}
      />
    </button>
  );
}
