import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMicrophoneLevel } from "@/hooks/useMicrophoneLevel";
import { useRef, useEffect, useState } from "react";

type VoiceInputButtonProps = {
  isListening: boolean;
  onToggle: () => void;
  className?: string;
};

/**
 * Premium voice input button with smooth, fluid animations.
 */
export function VoiceInputButton({ isListening, onToggle, className }: VoiceInputButtonProps) {
  const { level } = useMicrophoneLevel({
    active: isListening,
    bandCount: 3,
    fps: 60, // Higher fps for smoother visuals
    responsiveness: 0.25, // Smoother response
  });

  // Extra smoothing for UI - lerp the level
  const [smoothLevel, setSmoothLevel] = useState(0);
  const targetRef = useRef(0);
  const currentRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    targetRef.current = isListening ? level : 0;
  }, [level, isListening]);

  useEffect(() => {
    const animate = () => {
      const target = targetRef.current;
      const current = currentRef.current;
      // Smooth lerp - ease toward target
      const next = current + (target - current) * 0.15;
      currentRef.current = next;
      setSmoothLevel(next);
      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Reset on stop
  useEffect(() => {
    if (!isListening) {
      targetRef.current = 0;
    }
  }, [isListening]);

  const intensity = Math.pow(smoothLevel, 0.6);

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={cn(
        "relative w-9 h-9 flex items-center justify-center rounded-full",
        "transition-all duration-500 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40",
        isListening
          ? "bg-red-500 text-white"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
        className
      )}
      style={{
        boxShadow: isListening 
          ? `0 0 ${16 + intensity * 20}px ${4 + intensity * 8}px rgba(239, 68, 68, ${0.25 + intensity * 0.25})`
          : 'none',
        transform: isListening ? `scale(${1 + intensity * 0.08})` : 'scale(1)',
      }}
    >
      {/* Smooth ripple rings */}
      {isListening && (
        <>
          <span 
            className="absolute inset-0 rounded-full animate-[ripple_2s_cubic-bezier(0.4,0,0.2,1)_infinite]"
            style={{ backgroundColor: `rgba(239, 68, 68, ${0.3 + intensity * 0.2})` }}
          />
          <span 
            className="absolute inset-0 rounded-full animate-[ripple_2s_cubic-bezier(0.4,0,0.2,1)_infinite]"
            style={{ 
              backgroundColor: `rgba(239, 68, 68, ${0.2 + intensity * 0.15})`,
              animationDelay: '0.6s'
            }}
          />
          <span 
            className="absolute inset-0 rounded-full animate-[ripple_2s_cubic-bezier(0.4,0,0.2,1)_infinite]"
            style={{ 
              backgroundColor: `rgba(239, 68, 68, ${0.15 + intensity * 0.1})`,
              animationDelay: '1.2s'
            }}
          />
        </>
      )}

      {/* Mic icon with smooth scale */}
      <Mic
        className="relative z-10 w-4 h-4 transition-transform duration-200 ease-out"
        style={{
          transform: `scale(${1 + intensity * 0.2})`,
        }}
        strokeWidth={2}
      />
    </button>
  );
}
