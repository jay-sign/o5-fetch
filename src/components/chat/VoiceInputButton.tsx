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
          ? "h-8 pl-2.5 pr-3 gap-2 rounded-full bg-foreground text-background shadow-md"
          : "w-9 h-9 rounded-xl text-foreground/40 hover:text-foreground/70 hover:bg-white/[0.04]",
        className
      )}
    >
      {/* Recording dot - pulsing indicator */}
      {isListening && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
        </span>
      )}

      {/* Waveform bars - voice reactive */}
      {isListening && (
        <div className="flex items-center gap-[2px] h-3.5">
          {[0.5, 0.85, 1, 0.75, 0.5].map((baseHeight, i) => (
            <span
              key={i}
              className="w-[2px] rounded-full bg-background/80 transition-all duration-75"
              style={{
                height: `${Math.max(3, (baseHeight + intensity * 0.5) * 12)}px`,
                opacity: 0.6 + intensity * 0.4,
              }}
            />
          ))}
        </div>
      )}

      {/* Mic icon - hidden when listening (replaced by waveform) */}
      {!isListening && (
        <Mic className="w-4 h-4" strokeWidth={1.5} />
      )}
    </button>
  );
}
