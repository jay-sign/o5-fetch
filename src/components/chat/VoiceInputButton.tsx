import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { VoiceAmbientGlow, VoiceWaveform } from "./VoiceWaveform";

type VoiceInputButtonProps = {
  isListening: boolean;
  level: number;
  bands: number[];
  onToggle: () => void;
  className?: string;
};

/**
 * Premium voice input button with reactive wave visualization.
 * Receives level/bands from parent to avoid duplicate mic streams.
 */
export function VoiceInputButton({ 
  isListening, 
  level, 
  bands, 
  onToggle, 
  className 
}: VoiceInputButtonProps) {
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
          ? "h-10 px-4 bg-gradient-to-r from-violet-500/10 via-fuchsia-500/10 to-cyan-500/10 text-foreground border border-violet-500/30"
          : "w-9 h-9 bg-muted/20 border border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30 hover:border-border/60",
        className
      )}
    >
      {/* Ambient glow */}
      <VoiceAmbientGlow isActive={isListening} intensity={level} />

      {/* Mic icon */}
      <span className="relative z-10 flex items-center justify-center">
        <Mic
          className={cn(
            "transition-all duration-150",
            isListening 
              ? cn("w-4 h-4", level > 0.25 && "scale-110 text-violet-400")
              : "w-4 h-4"
          )}
          strokeWidth={2}
        />
      </span>

      {/* Wave visualization */}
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
