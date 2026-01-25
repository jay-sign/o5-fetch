import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Voice input button with an elegant waveform trail that extends left when active.
 * The button itself stays circular while a wave indicator flows outward.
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
        "relative flex items-center justify-end",
        "transition-all duration-300 ease-out",
        isListening ? "w-[4.5rem]" : "w-9",
        className
      )}
    >
      {/* Waveform trail - appears to the left when listening */}
      <div
        className={cn(
          "absolute right-9 flex items-center gap-[3px] h-full pr-2",
          "transition-all duration-300 ease-out",
          isListening ? "opacity-100 translate-x-0" : "opacity-0 translate-x-2 pointer-events-none"
        )}
      >
        {[0.5, 0.8, 0.6].map((baseHeight, i) => (
          <span
            key={i}
            className="w-[2.5px] rounded-full bg-foreground/70 transition-all duration-75"
            style={{
              height: `${Math.max(4, (baseHeight + intensity * 0.6) * 14)}px`,
              opacity: 0.5 + intensity * 0.4,
            }}
          />
        ))}
      </div>

      {/* Main circular button */}
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={isListening}
        aria-label={isListening ? "Stop voice input" : "Start voice input"}
        className={cn(
          "relative flex items-center justify-center w-9 h-9 rounded-full",
          "transition-all duration-200 ease-out",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
          isListening
            ? "bg-foreground text-background shadow-lg shadow-foreground/25"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
        )}
      >
        {/* Soft breathing glow when listening */}
        {isListening && (
          <span
            className="absolute inset-0 rounded-full animate-pulse"
            style={{
              boxShadow: `0 0 ${8 + intensity * 12}px ${2 + intensity * 4}px hsl(var(--foreground) / ${0.12 + intensity * 0.08})`,
            }}
          />
        )}

        {/* Mic icon with subtle reactive scale */}
        <Mic
          className="relative z-10 w-4 h-4 transition-transform duration-100"
          style={{
            transform: isListening ? `scale(${1 + intensity * 0.12})` : undefined,
          }}
          strokeWidth={2}
        />
      </button>
    </div>
  );
}
