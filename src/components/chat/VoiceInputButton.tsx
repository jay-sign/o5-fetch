import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { VoiceAmbientGlow, VoiceWaveform } from "./VoiceWaveform";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Isolated voice button so mic-level updates don't re-render the whole MessageInput.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level, bands } = useMicrophoneLevel({
    active: isListening,
    bandCount: 5,
    fps: 30,
    responsiveness: 0.3,
  });

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        "relative flex items-center justify-center gap-2 rounded-xl",
        "transition-all duration-300 ease-out",
        "focus:outline-none",
        isListening
          ? "h-9 px-3 bg-gradient-to-r from-muted/35 to-muted/20 text-foreground border border-border"
          : "w-8 h-8 bg-muted/20 border border-border text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
    >
      {/* Ambient glow effects (reactive) */}
      <VoiceAmbientGlow isActive={isListening} intensity={level} />

      {/* Mic icon */}
      <Mic
        className={cn(
          "relative z-10 transition-all duration-200",
          isListening ? "w-3.5 h-3.5" : "w-4 h-4"
        )}
        strokeWidth={2}
      />

      {/* Waveform visualization (reactive) */}
      <VoiceWaveform isActive={isListening} levels={bands} className="relative z-10" />
    </button>
  );
}
