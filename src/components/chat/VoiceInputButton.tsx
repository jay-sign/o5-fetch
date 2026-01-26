import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";
import { useMemo } from "react";

type VoiceInputButtonProps = {
  isListening: boolean;
  isStopping?: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Voice input button with smooth, elegant listening indicator.
 * Uses theme colors with layered ripple animations.
 */
export function VoiceInputButton({ 
  isListening, 
  isStopping = false,
  onToggle, 
  className 
}: VoiceInputButtonProps) {
  // On some mobile browsers, opening a parallel getUserMedia stream can prevent
  // SpeechRecognition from receiving audio. Disable the level meter on mobile.
  const isMobile = useMemo(() => {
    if (typeof navigator === "undefined") return false;
    const ua = navigator.userAgent.toLowerCase();
    return /android|iphone|ipad|ipod/.test(ua);
  }, []);

  const meterActive = isListening && !isStopping && !isMobile;

  const { level } = useMicrophoneLevel({
    active: meterActive,
    bandCount: 3,
    fps: 24, // Slightly lower for smoother feel
    responsiveness: 0.35,
  });

  // Smooth the intensity curve for more organic feel
  const intensity = useMemo(() => {
    const base = meterActive ? level : 0.25;
    const smoothed = Math.pow(base, 0.6);
    // Clamp to prevent over-scaling
    return Math.min(smoothed, 0.9);
  }, [level, meterActive]);

  const isActive = isListening && !isStopping;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        "relative w-9 h-9 flex items-center justify-center rounded-full",
        "transition-all duration-200 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        isActive
          ? "bg-foreground text-background shadow-lg shadow-foreground/25"
          : isStopping
          ? "bg-foreground/60 text-background/80"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
    >
      {/* Ripple rings when listening */}
      {isActive && (
        <>
          <span className="absolute inset-0 rounded-full bg-[hsl(var(--voice-accent)/0.35)] animate-ripple_1" />
          <span className="absolute inset-0 rounded-full bg-[hsl(var(--voice-accent)/0.25)] animate-ripple_2" />
          <span className="absolute inset-0 rounded-full bg-[hsl(var(--voice-accent)/0.15)] animate-ripple_3" />
          
          {/* Voice-reactive pulse ring */}
          <span
            className="absolute inset-[-2px] rounded-full border-2 border-[hsl(var(--voice-ring))] transition-all duration-100 ease-out"
            style={{
              transform: `scale(${1 + intensity * 0.2})`,
              opacity: 0.4 + intensity * 0.4,
            }}
          />
        </>
      )}

      {/* Mic icon with subtle pulse */}
      <Mic
        className={cn(
          "relative z-10 w-4 h-4 transition-transform duration-150 ease-out",
        )}
        style={{
          transform: isActive ? `scale(${1 + intensity * 0.12})` : undefined,
        }}
        strokeWidth={2.25}
      />
    </button>
  );
}
