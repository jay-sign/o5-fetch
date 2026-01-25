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
        "transition-all duration-300 ease-out origin-right",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        isListening
          ? "h-8 pl-3 pr-2.5 gap-2.5 rounded-full bg-foreground/[0.06] border border-foreground/[0.08]"
          : "w-9 h-9 rounded-xl text-foreground/40 hover:text-foreground/70 hover:bg-white/[0.04]",
        className
      )}
    >
      {/* Waveform bars - only when listening */}
      {isListening && (
        <div className="flex items-center gap-[3px] h-3.5">
          {[0.4, 0.7, 1, 0.8, 0.5].map((baseHeight, i) => (
            <span
              key={i}
              className="w-[2px] rounded-full bg-foreground/50 transition-all duration-75"
              style={{
                height: `${Math.max(3, (baseHeight + intensity * 0.5) * 12)}px`,
                opacity: 0.4 + intensity * 0.5,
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
            ? "w-3.5 h-3.5 text-foreground/60" 
            : "w-4 h-4"
        )}
        style={{
          transform: isListening ? `scale(${1 + intensity * 0.06})` : undefined,
        }}
        strokeWidth={isListening ? 2 : 1.5}
      />
    </button>
  );
}
