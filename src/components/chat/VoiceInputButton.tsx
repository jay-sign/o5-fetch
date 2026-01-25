import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Minimal, elegant voice input button.
 * When listening: shows a subtle reactive ring that pulses with voice.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level } = useMicrophoneLevel({
    active: isListening,
    bandCount: 3,
    fps: 24,
    responsiveness: 0.4,
  });

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        "relative flex items-center justify-center rounded-full",
        "transition-all duration-300 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        isListening
          ? "w-10 h-10 bg-foreground/[0.08] text-foreground"
          : "w-9 h-9 text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
    >
      {/* Reactive rings - only when listening */}
      {isListening && (
        <>
          {/* Outer pulse ring */}
          <span
            className="absolute inset-0 rounded-full border border-foreground/20 transition-all duration-150 ease-out"
            style={{
              transform: `scale(${1 + level * 0.4})`,
              opacity: 0.15 + level * 0.25,
            }}
          />
          {/* Middle reactive ring */}
          <span
            className="absolute inset-1 rounded-full border border-foreground/30 transition-all duration-100 ease-out"
            style={{
              transform: `scale(${1 + level * 0.2})`,
              opacity: 0.2 + level * 0.4,
            }}
          />
          {/* Inner glow */}
          <span
            className="absolute inset-2 rounded-full bg-foreground/5 transition-all duration-75"
            style={{
              opacity: 0.1 + level * 0.3,
              transform: `scale(${1 + level * 0.1})`,
            }}
          />
        </>
      )}

      {/* Mic icon */}
      <Mic
        className={cn(
          "relative z-10 transition-all duration-200",
          isListening ? "w-4 h-4" : "w-4 h-4"
        )}
        style={isListening ? { transform: `scale(${1 + level * 0.15})` } : undefined}
        strokeWidth={1.75}
      />

      {/* Subtle active dot indicator */}
      {isListening && (
        <span
          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-foreground/60 transition-all duration-150"
          style={{
            transform: `scale(${0.8 + level * 0.4})`,
            opacity: 0.6 + level * 0.4,
          }}
        />
      )}
    </button>
  );
}
