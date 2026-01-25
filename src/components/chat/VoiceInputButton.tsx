import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Voice input button with elegant, theme-consistent listening indicator.
 * Uses foreground colors instead of red for a cohesive look.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level } = useMicrophoneLevel({
    active: isListening,
    bandCount: 3,
    fps: 30,
    responsiveness: 0.5, // Increased for snappier response
  });

  const intensity = Math.pow(level, 0.4); // More sensitive curve

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        "relative w-9 h-9 flex items-center justify-center rounded-full",
        "transition-all duration-300 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20",
        isListening
          ? "bg-foreground text-background shadow-lg"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
      style={{
        boxShadow: isListening 
          ? `0 0 20px 4px hsl(var(--foreground) / ${0.15 + intensity * 0.2})` 
          : undefined,
      }}
    >
      {/* Ripple rings when listening - using foreground color */}
      {isListening && (
        <>
          {/* Outer pulse ring */}
          <span 
            className="absolute inset-0 rounded-full bg-foreground/30 animate-[voice-ripple_1.8s_ease-out_infinite]"
          />
          {/* Middle ring - delayed */}
          <span 
            className="absolute inset-0 rounded-full bg-foreground/20 animate-[voice-ripple_1.8s_ease-out_infinite_0.6s]"
          />
          {/* Inner ring - more delayed */}
          <span 
            className="absolute inset-0 rounded-full bg-foreground/10 animate-[voice-ripple_1.8s_ease-out_infinite_1.2s]"
          />
          
          {/* Voice-reactive inner glow */}
          <span
            className="absolute inset-0 rounded-full bg-background/30 transition-all duration-75"
            style={{
              transform: `scale(${1 + intensity * 0.2})`,
              opacity: 0.3 + intensity * 0.4,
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
          transform: isListening ? `scale(${1 + intensity * 0.2})` : undefined,
        }}
        strokeWidth={2}
      />
    </button>
  );
}
