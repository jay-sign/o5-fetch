import { Mic } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMicrophoneLevel } from '@/hooks/useMicrophoneLevel';
import { useMemo, useCallback, useRef } from 'react';

interface VoiceInputButtonProps {
  /** Is voice input currently active */
  isActive: boolean;
  
  /** Toggle voice input on/off */
  onToggle: () => void;
  
  /** Additional CSS classes */
  className?: string;
}

/**
 * Voice input button with instant response and visual feedback.
 * 
 * Design principles:
 * - INSTANT color change on click (no transition delay)
 * - Smooth animations only on secondary elements (ripples, shadows)
 * - Voice-reactive pulse shows audio levels
 * - Debounced clicks prevent double-activation
 */
export function VoiceInputButton({ 
  isActive, 
  onToggle, 
  className 
}: VoiceInputButtonProps) {
  // Mic level for visual feedback
  const { level } = useMicrophoneLevel({
    active: isActive,
    bandCount: 3,
    fps: 60,
    responsiveness: 0.4,
  });
  
  // Debounce rapid clicks
  const lastClickRef = useRef(0);
  
  const handleClick = useCallback(() => {
    const now = Date.now();
    if (now - lastClickRef.current < 200) return;
    lastClickRef.current = now;
    onToggle();
  }, [onToggle]);
  
  // Smooth intensity curve for visual effects
  const intensity = useMemo(() => Math.pow(level, 0.6), [level]);
  
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isActive}
      aria-label={isActive ? 'Stop voice input' : 'Start voice input'}
      className={cn(
        'relative w-9 h-9 flex items-center justify-center rounded-full',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40',
        // INSTANT color change - no transition on background
        isActive
          ? 'bg-red-500 text-white'
          : 'text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors duration-150',
        className
      )}
      style={{
        // Only animate shadow, not the button itself
        boxShadow: isActive
          ? `0 0 ${12 + intensity * 20}px ${4 + intensity * 8}px rgba(239, 68, 68, ${0.25 + intensity * 0.25})`
          : undefined,
      }}
    >
      {/* Ripple animations - only when active */}
      {isActive && (
        <>
          <span 
            className="absolute inset-0 rounded-full bg-red-500/50 animate-[voice-ripple_2s_cubic-bezier(0.4,0,0.2,1)_infinite]"
          />
          <span 
            className="absolute inset-0 rounded-full bg-red-500/35 animate-[voice-ripple_2s_cubic-bezier(0.4,0,0.2,1)_infinite_0.5s]"
          />
          <span 
            className="absolute inset-0 rounded-full bg-red-500/20 animate-[voice-ripple_2s_cubic-bezier(0.4,0,0.2,1)_infinite_1s]"
          />
          
          {/* Voice-reactive pulse */}
          <span
            className="absolute inset-0 rounded-full bg-white/30 transition-[transform,opacity] duration-100 ease-out"
            style={{
              transform: `scale(${1 + intensity * 0.2})`,
              opacity: intensity * 0.6,
            }}
          />
        </>
      )}

      {/* Mic icon */}
      <Mic
        className="relative z-10 w-4 h-4 transition-transform duration-100"
        style={{
          transform: isActive ? `scale(${1 + intensity * 0.12})` : 'scale(1)',
        }}
        strokeWidth={2}
      />
    </button>
  );
}
