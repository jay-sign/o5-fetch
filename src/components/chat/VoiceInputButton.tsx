import { useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VoiceInputButtonProps {
  isListening: boolean;
  isSupported: boolean;
  interimText: string;
  onToggle: () => void;
}

export function VoiceInputButton({ 
  isListening, 
  isSupported, 
  interimText,
  onToggle 
}: VoiceInputButtonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const timeRef = useRef(0);

  const drawPlasma = useCallback((
    ctx: CanvasRenderingContext2D, 
    width: number, 
    height: number, 
    audioData: Uint8Array,
    time: number
  ) => {
    // Clear with fade trail for smooth effect
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.fillRect(0, 0, width, height);
    
    const centerX = width / 2;
    const centerY = height / 2;
    
    // Calculate audio intensity
    const avgVolume = audioData.reduce((a, b) => a + b, 0) / audioData.length / 255;
    const bassVolume = audioData.slice(0, 4).reduce((a, b) => a + b, 0) / 4 / 255;
    const trebleVolume = audioData.slice(8, 16).reduce((a, b) => a + b, 0) / 8 / 255;
    
    // Plasma orbs - multiple layers
    const orbCount = 5;
    for (let i = 0; i < orbCount; i++) {
      const phase = (time * 0.002) + (i * Math.PI * 2 / orbCount);
      const radius = 20 + Math.sin(phase * 0.7) * 15 + avgVolume * 25;
      const orbX = centerX + Math.cos(phase) * (15 + bassVolume * 20);
      const orbY = centerY + Math.sin(phase * 1.3) * (15 + bassVolume * 20);
      
      // Deep teal to cyan gradient
      const gradient = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, radius);
      const hue = 170 + i * 15 + Math.sin(time * 0.001) * 20; // Teal to deep green range
      const saturation = 70 + trebleVolume * 30;
      const lightness = 40 + avgVolume * 30;
      
      gradient.addColorStop(0, `hsla(${hue}, ${saturation}%, ${lightness + 20}%, ${0.8 + avgVolume * 0.2})`);
      gradient.addColorStop(0.4, `hsla(${hue - 10}, ${saturation}%, ${lightness}%, ${0.4 + avgVolume * 0.3})`);
      gradient.addColorStop(1, `hsla(${hue - 20}, ${saturation}%, ${lightness - 20}%, 0)`);
      
      ctx.beginPath();
      ctx.arc(orbX, orbY, radius, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
    }
    
    // Ambient wave rings
    const ringCount = 3;
    for (let i = 0; i < ringCount; i++) {
      const ringRadius = 25 + i * 12 + avgVolume * 20 + Math.sin(time * 0.003 + i) * 8;
      const ringWidth = 2 + bassVolume * 3;
      
      ctx.beginPath();
      ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `hsla(${180 + i * 20}, 80%, ${50 + avgVolume * 20}%, ${0.3 - i * 0.08 + avgVolume * 0.2})`;
      ctx.lineWidth = ringWidth;
      ctx.stroke();
    }
    
    // Floating particles
    const particleCount = 12;
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2 + time * 0.001;
      const distance = 30 + Math.sin(time * 0.002 + i * 0.5) * 15 + avgVolume * 25;
      const px = centerX + Math.cos(angle) * distance;
      const py = centerY + Math.sin(angle) * distance;
      const particleSize = 1.5 + audioData[i % audioData.length] / 255 * 3;
      
      const particleGradient = ctx.createRadialGradient(px, py, 0, px, py, particleSize * 2);
      particleGradient.addColorStop(0, `hsla(${160 + i * 10}, 90%, 70%, ${0.8 + avgVolume * 0.2})`);
      particleGradient.addColorStop(1, `hsla(${160 + i * 10}, 90%, 50%, 0)`);
      
      ctx.beginPath();
      ctx.arc(px, py, particleSize, 0, Math.PI * 2);
      ctx.fillStyle = particleGradient;
      ctx.fill();
    }
    
    // Central glow
    const coreGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 20 + avgVolume * 15);
    coreGradient.addColorStop(0, `hsla(175, 90%, ${60 + avgVolume * 20}%, ${0.6 + avgVolume * 0.3})`);
    coreGradient.addColorStop(0.5, `hsla(185, 80%, 40%, ${0.3 + avgVolume * 0.2})`);
    coreGradient.addColorStop(1, 'hsla(190, 70%, 30%, 0)');
    
    ctx.beginPath();
    ctx.arc(centerX, centerY, 20 + avgVolume * 15, 0, Math.PI * 2);
    ctx.fillStyle = coreGradient;
    ctx.fill();
  }, []);

  useEffect(() => {
    if (!isListening) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      // Clear canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
      return;
    }

    const setupAudioVisualization = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        
        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.8;
        source.connect(analyser);
        analyserRef.current = analyser;

        const canvas = canvasRef.current;
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        
        const draw = () => {
          if (!isListening) return;
          
          animationRef.current = requestAnimationFrame(draw);
          analyser.getByteFrequencyData(dataArray);
          timeRef.current += 16;
          
          drawPlasma(ctx, canvas.width, canvas.height, dataArray, timeRef.current);
        };
        
        draw();
      } catch (err) {
        console.error('Failed to setup audio visualization:', err);
      }
    };

    setupAudioVisualization();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isListening, drawPlasma]);

  if (!isSupported) return null;

  return (
    <div className="relative flex items-center">
      {/* Interim text display */}
      {isListening && interimText && (
        <div className={cn(
          "absolute right-full mr-3 px-3 py-1.5 rounded-xl",
          "bg-gradient-to-r from-teal-500/10 to-cyan-500/10",
          "border border-teal-500/20",
          "text-teal-300/90 text-xs font-medium",
          "max-w-[200px] truncate",
          "backdrop-blur-sm",
          "animate-in fade-in slide-in-from-right-2 duration-200"
        )}>
          {interimText}
        </div>
      )}
      
      {/* Ambient glow background - extends beyond button */}
      {isListening && (
        <div className="absolute inset-[-20px] pointer-events-none">
          {/* Outer ambient glow */}
          <div className={cn(
            "absolute inset-0 rounded-full",
            "bg-gradient-radial from-teal-500/20 via-cyan-500/10 to-transparent",
            "animate-pulse"
          )} 
          style={{
            background: 'radial-gradient(circle, hsla(175, 70%, 50%, 0.15) 0%, hsla(185, 60%, 40%, 0.08) 40%, transparent 70%)'
          }}
          />
          {/* Secondary glow layer */}
          <div 
            className="absolute inset-[-10px] rounded-full opacity-60"
            style={{
              background: 'radial-gradient(circle, hsla(165, 80%, 45%, 0.12) 0%, transparent 60%)',
              animation: 'pulse 2s ease-in-out infinite alternate'
            }}
          />
        </div>
      )}
      
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "relative w-10 h-10 rounded-full flex items-center justify-center",
          "transition-all duration-500 ease-out",
          isListening
            ? "bg-gradient-to-br from-teal-900/60 to-cyan-900/60 border border-teal-500/40 shadow-lg shadow-teal-500/20"
            : "bg-white/[0.04] border border-white/[0.06] text-foreground/50 hover:text-foreground/80 hover:bg-white/[0.08] hover:border-white/[0.1]",
          "focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:ring-offset-2 focus:ring-offset-background"
        )}
        title={isListening ? "Stop voice input" : "Start voice input"}
        aria-label={isListening ? "Stop voice input" : "Start voice input"}
      >
        {/* Plasma visualization canvas */}
        {isListening && (
          <canvas
            ref={canvasRef}
            width={80}
            height={80}
            className="absolute inset-[-20px] pointer-events-none opacity-90"
            style={{ filter: 'blur(0.5px)' }}
          />
        )}
        
        {/* Breathing ring animation */}
        {isListening && (
          <>
            <span 
              className="absolute inset-[-4px] rounded-full border border-teal-400/30"
              style={{ 
                animation: 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite'
              }} 
            />
            <span 
              className="absolute inset-[-8px] rounded-full border border-cyan-400/20"
              style={{ 
                animation: 'ping 2.5s cubic-bezier(0, 0, 0.2, 1) infinite',
                animationDelay: '0.5s'
              }} 
            />
          </>
        )}
        
        {/* Icon with glow */}
        <div className={cn(
          "relative z-10 transition-all duration-300",
          isListening && "drop-shadow-[0_0_8px_hsla(175,80%,50%,0.5)]"
        )}>
          {isListening ? (
            <MicOff 
              className="w-4 h-4 text-teal-300" 
              strokeWidth={2} 
            />
          ) : (
            <Mic 
              className="w-4 h-4" 
              strokeWidth={2} 
            />
          )}
        </div>
      </button>
      
      {/* Active indicator dot */}
      {isListening && (
        <div className={cn(
          "absolute -top-0.5 -right-0.5 w-2.5 h-2.5",
          "rounded-full",
          "bg-gradient-to-br from-teal-400 to-cyan-400",
          "border-2 border-background",
          "shadow-lg shadow-teal-400/50"
        )} 
        style={{
          animation: 'pulse 1.5s ease-in-out infinite'
        }}
        />
      )}
    </div>
  );
}
