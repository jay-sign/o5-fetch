import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Voice input button with subtle expansion when listening.
 * Expands slightly left with a rounded-square shape to avoid send button overlap.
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
        "relative flex items-center justify-center",
        "transition-all duration-300 ease-out origin-right",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        isListening
          ? "w-14 h-9 rounded-xl bg-foreground/90 text-background shadow-lg shadow-foreground/20"
          : "w-9 h-9 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
    >
      {/* Subtle breathing glow when listening */}
      {isListening && (
        <span
          className="absolute inset-0 rounded-xl transition-all duration-150"
          style={{
            boxShadow: `0 0 ${10 + intensity * 6}px ${1 + intensity * 2}px hsl(var(--foreground) / ${0.12 + intensity * 0.08})`,
          }}
        />
      )}

      {/* Voice-reactive ring */}
      {isListening && (
        <span
          className="absolute inset-0 rounded-xl border-2 border-background/30 transition-all duration-100"
          style={{
            transform: `scale(${1 + intensity * 0.08})`,
            opacity: 0.5 + intensity * 0.5,
          }}
        />
      )}

      {/* Mic icon with reactive scaling */}
      <Mic
        className="relative z-10 w-4 h-4 transition-transform duration-100"
        style={{
          transform: isListening ? `scale(${1 + intensity * 0.15})` : undefined,
        }}
        strokeWidth={2}
      />

      {/* Small voice level indicator dot */}
      {isListening && (
        <span
          className="absolute right-2 w-1.5 h-1.5 rounded-full bg-background transition-all duration-75"
          style={{
            opacity: 0.4 + intensity * 0.6,
            transform: `scale(${0.8 + intensity * 0.4})`,
          }}
        />
      )}
    </button>
  );
}
