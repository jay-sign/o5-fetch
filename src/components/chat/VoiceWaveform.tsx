import { memo, useMemo } from 'react';
import { cn } from '@/lib/utils';

interface VoiceWaveformProps {
  isActive: boolean;
  className?: string;
}

// Premium voice waveform with fluid, reactive animation
export const VoiceWaveform = memo(function VoiceWaveform({ 
  isActive, 
  className 
}: VoiceWaveformProps) {
  // Generate wave bars with varied properties for organic feel
  const bars = useMemo(() => [
    { delay: 0, height: 'h-2', speed: 0.4 },
    { delay: 0.1, height: 'h-3', speed: 0.35 },
    { delay: 0.15, height: 'h-4', speed: 0.5 },
    { delay: 0.2, height: 'h-3.5', speed: 0.45 },
    { delay: 0.08, height: 'h-2.5', speed: 0.38 },
  ], []);

  if (!isActive) return null;

  return (
    <div className={cn("flex items-center gap-[3px]", className)}>
      {bars.map((bar, i) => (
        <span
          key={i}
          className={cn(
            "w-[3px] rounded-full",
            "bg-gradient-to-t from-white/50 via-white/80 to-white",
            "origin-center"
          )}
          style={{
            animation: `voiceWave ${bar.speed}s ease-in-out infinite`,
            animationDelay: `${bar.delay}s`,
            height: '4px',
          }}
        />
      ))}
    </div>
  );
});

// Ambient glow effect behind the mic button
export const VoiceAmbientGlow = memo(function VoiceAmbientGlow({ 
  isActive 
}: { isActive: boolean }) {
  if (!isActive) return null;

  return (
    <>
      {/* Outer breathing glow */}
      <span 
        className={cn(
          "absolute -inset-2 rounded-2xl",
          "bg-gradient-to-br from-cyan-500/20 via-blue-500/15 to-purple-500/20",
          "blur-xl",
          "animate-[voiceGlow_2s_ease-in-out_infinite]"
        )}
      />
      {/* Inner pulse ring */}
      <span 
        className={cn(
          "absolute -inset-1 rounded-xl",
          "bg-gradient-to-br from-white/10 to-white/5",
          "animate-[voicePulseRing_1.5s_ease-out_infinite]"
        )}
      />
      {/* Core glow */}
      <span 
        className={cn(
          "absolute inset-0 rounded-xl",
          "bg-white/10",
          "animate-[voiceCoreGlow_0.8s_ease-in-out_infinite]"
        )}
      />
    </>
  );
});
