import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Minimal, elegant voice input button with clear listening feedback.
 * Fixed size - no layout shift. Soft pulsing glow when listening.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level } = useMicrophoneLevel({
    active: isListening,
    bandCount: 3,
    fps: 24,
    responsiveness: 0.35,
  });

  const smoothLevel = Math.pow(level, 0.6);

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        // Fixed size - never changes
        "relative w-9 h-9 flex items-center justify-center rounded-full",
        "transition-all duration-200 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        isListening
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/20",
        className
      )}
    >
      {/* Listening state indicator */}
      {isListening && (
        <>
          {/* Outer pulsing ring - always visible when listening */}
          <span
            className="absolute inset-0 rounded-full animate-[voice-pulse_1.5s_ease-in-out_infinite]"
            style={{
              boxShadow: `0 0 0 ${2 + smoothLevel * 4}px hsl(var(--foreground) / ${0.08 + smoothLevel * 0.12})`,
            }}
          />
          
          {/* Inner reactive fill */}
          <span
            className="absolute inset-0 rounded-full bg-foreground/10 transition-all duration-100 ease-out"
            style={{
              opacity: 0.6 + smoothLevel * 0.4,
              transform: `scale(${1 + smoothLevel * 0.05})`,
            }}
          />
          
          {/* Core bright ring - reacts to voice */}
          <span
            className="absolute inset-1.5 rounded-full border-2 border-foreground/30 transition-all duration-75 ease-out"
            style={{
              borderColor: `hsl(var(--foreground) / ${0.2 + smoothLevel * 0.4})`,
              transform: `scale(${1 + smoothLevel * 0.08})`,
            }}
          />
        </>
      )}

      {/* Mic icon */}
      <Mic
        className={cn(
          "relative z-10 w-4 h-4 transition-all duration-150 ease-out",
          isListening && "text-foreground"
        )}
        style={{
          transform: isListening ? `scale(${1 + smoothLevel * 0.12})` : undefined,
        }}
        strokeWidth={isListening ? 2 : 1.75}
      />
    </button>
  );
}
