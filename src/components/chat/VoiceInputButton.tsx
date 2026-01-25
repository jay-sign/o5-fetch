import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Voice input button that transforms into a recording pill when active.
 * Slides left and expands to avoid send button overlap.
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
    <div 
      className={cn(
        "relative flex justify-end",
        "transition-all duration-300 ease-out",
        isListening ? "w-20" : "w-9",
        className
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={isListening}
        aria-label={isListening ? "Stop voice input" : "Start voice input"}
        className={cn(
          "relative flex items-center justify-center gap-2",
          "transition-all duration-300 ease-out",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
          isListening
            ? "w-20 h-9 rounded-full bg-foreground/90 text-background shadow-lg shadow-foreground/20"
            : "w-9 h-9 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/30"
        )}
      >
        {/* Soft outer glow when listening */}
        {isListening && (
          <span
            className="absolute inset-0 rounded-full transition-all duration-150"
            style={{
              boxShadow: `0 0 ${12 + intensity * 8}px ${2 + intensity * 2}px hsl(var(--foreground) / ${0.15 + intensity * 0.1})`,
            }}
          />
        )}

        {/* Voice-reactive bars */}
        {isListening && (
          <div className="relative z-10 flex items-center gap-[3px] h-4">
            {[0.7, 1, 0.6].map((baseHeight, i) => (
              <span
                key={i}
                className="w-[3px] rounded-full bg-background transition-all duration-75"
                style={{
                  height: `${Math.max(6, (baseHeight + intensity * 0.5) * 16)}px`,
                  opacity: 0.7 + intensity * 0.3,
                }}
              />
            ))}
          </div>
        )}

        {/* Mic icon */}
        <Mic
          className={cn(
            "relative z-10 transition-transform duration-100",
            isListening ? "w-3.5 h-3.5" : "w-4 h-4"
          )}
          style={{
            transform: isListening ? `scale(${1 + intensity * 0.1})` : undefined,
          }}
          strokeWidth={2}
        />
      </button>
    </div>
  );
}
