import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Voice input button with clear, beautiful listening indicator.
 * Shows animated ripples and color change when active.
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
        "relative w-9 h-9 flex items-center justify-center rounded-full",
        "transition-all duration-300 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        isListening
          ? "bg-foreground/90 text-background shadow-lg shadow-foreground/20"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
    >
      {/* Ripple rings when listening */}
      {isListening && (
        <>
          {/* First ripple */}
          <span 
            className="absolute inset-0 rounded-full bg-foreground/30 animate-[ripple_1.5s_ease-out_infinite]"
          />
          {/* Second ripple - delayed */}
          <span 
            className="absolute inset-0 rounded-full bg-foreground/20 animate-[ripple_1.5s_ease-out_infinite_0.5s]"
          />
          {/* Third ripple - more delayed */}
          <span 
            className="absolute inset-0 rounded-full bg-foreground/15 animate-[ripple_1.5s_ease-out_infinite_1s]"
          />
          
          {/* Voice-reactive inner glow */}
          <span
            className="absolute inset-0 rounded-full bg-background/30 transition-all duration-75"
            style={{
              transform: `scale(${1 + intensity * 0.15})`,
              opacity: intensity * 0.5,
            }}
          />
        </>
      )}

      {/* Mic icon */}
      <Mic
        className={cn(
          "relative z-10 w-4 h-4 transition-transform duration-100",
        )}
        style={{
          transform: isListening ? `scale(${1 + intensity * 0.15})` : undefined,
        }}
        strokeWidth={2}
      />
    </button>
  );
}
