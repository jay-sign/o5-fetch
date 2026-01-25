import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { VoiceAmbientGlow, VoiceWaveform } from "./VoiceWaveform";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Premium voice input button with smooth wave visualization.
 * Isolated component to prevent mic-level updates from re-rendering parent.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level, bands } = useMicrophoneLevel({
    active: isListening,
    bandCount: 7,
    fps: 30,
    responsiveness: 0.35,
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
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
        isListening
          ? "h-10 px-3 bg-gradient-to-r from-muted/40 to-muted/20 text-foreground border border-border/60"
          : "w-9 h-9 bg-muted/20 border border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30 hover:border-border/60",
        className
      )}
    >
      {/* Ambient glow (reactive to voice) */}
      <VoiceAmbientGlow isActive={isListening} intensity={level} />

      {/* Mic icon */}
      <span className="relative z-10 flex items-center justify-center">
        {isListening ? (
          <Mic
            className={cn(
              "w-4 h-4 transition-all duration-200",
              level > 0.3 && "scale-110"
            )}
            strokeWidth={2}
          />
        ) : (
          <Mic className="w-4 h-4" strokeWidth={2} />
        )}
      </span>

      {/* Wave visualization (reactive) */}
      {isListening && (
        <VoiceWaveform 
          isActive={isListening} 
          level={level}
          bands={bands} 
          className="relative z-10" 
        />
      )}
    </button>
  );
}
