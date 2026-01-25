import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Voice input button that transforms into a sleek recording pill when active.
 * Expands leftward with voice-reactive waveform visualization.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level } = useMicrophoneLevel({
    active: isListening,
    bandCount: 5,
    fps: 30,
    responsiveness: 0.35,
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
        "transition-all duration-300 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        isListening
          ? "h-8 px-3 gap-2 rounded-lg bg-white/[0.08] border border-white/[0.12] mr-1"
          : "w-9 h-9 rounded-xl text-foreground/40 hover:text-foreground/70 hover:bg-white/[0.04]",
        className
      )}
    >
      {/* Waveform bars - only when listening */}
      {isListening && (
        <div className="flex items-center gap-[2px] h-4">
          {[0.5, 0.8, 1, 0.75, 0.55].map((baseHeight, i) => (
            <span
              key={i}
              className="w-[2.5px] rounded-full bg-foreground/60 transition-all duration-75"
              style={{
                height: `${Math.max(4, (baseHeight + intensity * 0.6) * 14)}px`,
                opacity: 0.5 + intensity * 0.4,
              }}
            />
          ))}
        </div>
      )}

      {/* Mic icon */}
      <Mic
        className={cn(
          "transition-all duration-150",
          isListening 
            ? "w-3.5 h-3.5 text-foreground/70" 
            : "w-4 h-4"
        )}
        style={{
          transform: isListening ? `scale(${1 + intensity * 0.08})` : undefined,
        }}
        strokeWidth={isListening ? 2.5 : 1.5}
      />

      {/* Subtle pulse ring when listening */}
      {isListening && (
        <span 
          className="absolute inset-0 rounded-lg border border-white/[0.08] animate-pulse"
          style={{ animationDuration: '2s' }}
        />
      )}
    </button>
  );
}
