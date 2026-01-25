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
 * Fixed size - no layout shift. Subtle reactive glow when listening.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level } = useMicrophoneLevel({
    active: isListening,
    bandCount: 3,
    fps: 20,
    responsiveness: 0.3,
  });

  // Smooth the level for gentler UI transitions
  const smoothLevel = Math.pow(level, 0.7);

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        // Fixed size - never changes
        "relative w-9 h-9 flex items-center justify-center rounded-full",
        "transition-colors duration-200 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        isListening
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/20",
        className
      )}
    >
      {/* Background glow - contained within button, no overflow */}
      <span
        className={cn(
          "absolute inset-0 rounded-full transition-all duration-200 ease-out",
          isListening ? "bg-foreground/[0.06]" : "bg-transparent"
        )}
        style={isListening ? {
          opacity: 0.4 + smoothLevel * 0.6,
        } : undefined}
      />

      {/* Single subtle ring - stays within bounds */}
      {isListening && (
        <span
          className="absolute inset-1 rounded-full border border-foreground/20 transition-all duration-150 ease-out"
          style={{
            opacity: 0.3 + smoothLevel * 0.5,
            transform: `scale(${1 + smoothLevel * 0.08})`,
          }}
        />
      )}

      {/* Mic icon - subtle scale reaction */}
      <Mic
        className="relative z-10 w-4 h-4 transition-transform duration-150 ease-out"
        style={{
          transform: isListening ? `scale(${1 + smoothLevel * 0.1})` : undefined,
        }}
        strokeWidth={1.75}
      />
    </button>
  );
}
