import { useEffect, useRef } from 'react';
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

  // Plasma visualizer animation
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
        let phase = 0;
        
        const draw = () => {
          if (!isListening) return;
          
          animationRef.current = requestAnimationFrame(draw);
          analyser.getByteFrequencyData(dataArray);
          
          const width = canvas.width;
          const height = canvas.height;
          const centerX = width / 2;
          const centerY = height / 2;
          
          // Clear with fade effect for trail
          ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
          ctx.fillRect(0, 0, width, height);
          
          // Calculate average volume
          const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          const normalizedVolume = average / 255;
          
          // Draw plasma rings
          const ringCount = 3;
          for (let ring = 0; ring < ringCount; ring++) {
            const baseRadius = 14 + ring * 6;
            const radiusVariation = normalizedVolume * 4;
            const radius = baseRadius + radiusVariation;
            
            // Create gradient for each ring
            const gradient = ctx.createRadialGradient(
              centerX, centerY, radius - 4,
              centerX, centerY, radius + 4
            );
            
            // Deep teal/emerald plasma colors
            const alpha = (0.6 - ring * 0.15) * (0.5 + normalizedVolume * 0.5);
            gradient.addColorStop(0, `rgba(16, 185, 129, 0)`);
            gradient.addColorStop(0.5, `rgba(20, 184, 166, ${alpha})`);
            gradient.addColorStop(1, `rgba(6, 182, 212, 0)`);
            
            ctx.beginPath();
            
            // Draw wavy circle
            const segments = 32;
            for (let i = 0; i <= segments; i++) {
              const angle = (i / segments) * Math.PI * 2;
              const freqIndex = Math.floor((i / segments) * dataArray.length);
              const freqValue = dataArray[freqIndex] / 255;
              const waveOffset = Math.sin(angle * 4 + phase + ring) * (2 + freqValue * 3);
              const r = radius + waveOffset;
              
              const x = centerX + Math.cos(angle) * r;
              const y = centerY + Math.sin(angle) * r;
              
              if (i === 0) {
                ctx.moveTo(x, y);
              } else {
                ctx.lineTo(x, y);
              }
            }
            
            ctx.closePath();
            ctx.strokeStyle = gradient;
            ctx.lineWidth = 2 + normalizedVolume * 1.5;
            ctx.stroke();
          }
          
          // Draw inner glow
          const glowGradient = ctx.createRadialGradient(
            centerX, centerY, 0,
            centerX, centerY, 16 + normalizedVolume * 8
          );
          glowGradient.addColorStop(0, `rgba(20, 184, 166, ${0.3 + normalizedVolume * 0.3})`);
          glowGradient.addColorStop(0.5, `rgba(16, 185, 129, ${0.1 + normalizedVolume * 0.15})`);
          glowGradient.addColorStop(1, 'rgba(6, 182, 212, 0)');
          
          ctx.beginPath();
          ctx.arc(centerX, centerY, 16 + normalizedVolume * 8, 0, Math.PI * 2);
          ctx.fillStyle = glowGradient;
          ctx.fill();
          
          // Floating particles
          const particleCount = 6;
          for (let i = 0; i < particleCount; i++) {
            const particleAngle = (i / particleCount) * Math.PI * 2 + phase * 0.5;
            const particleRadius = 20 + Math.sin(phase * 2 + i) * 5 + normalizedVolume * 8;
            const px = centerX + Math.cos(particleAngle) * particleRadius;
            const py = centerY + Math.sin(particleAngle) * particleRadius;
            const particleSize = 1.5 + normalizedVolume * 1.5;
            
            ctx.beginPath();
            ctx.arc(px, py, particleSize, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(52, 211, 153, ${0.4 + normalizedVolume * 0.4})`;
            ctx.fill();
          }
          
          phase += 0.03;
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
  }, [isListening]);

  if (!isSupported) return null;

  return (
    <div className="relative flex items-center">
      {/* Interim text display */}
      {isListening && interimText && (
        <div className={cn(
          "absolute right-full mr-3 px-3 py-1.5 rounded-xl",
          "bg-gradient-to-r from-teal-500/10 to-emerald-500/10",
          "border border-teal-500/20",
          "text-teal-300/90 text-xs font-medium",
          "max-w-[200px] truncate",
          "animate-in fade-in slide-in-from-right-2 duration-200",
          "backdrop-blur-sm"
        )}>
          <span className="opacity-60 mr-1">›</span>
          {interimText}
        </div>
      )}
      
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "relative w-10 h-10 rounded-xl flex items-center justify-center",
          "transition-all duration-300 overflow-hidden",
          isListening
            ? "bg-gradient-to-br from-teal-900/40 to-emerald-900/40 border border-teal-500/30 shadow-lg shadow-teal-500/20"
            : "bg-white/[0.04] border border-white/[0.06] text-foreground/50 hover:text-foreground/80 hover:bg-white/[0.08] hover:border-white/[0.1]",
          "focus:outline-none focus:ring-2 focus:ring-teal-500/20"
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
            className="absolute inset-0 w-full h-full pointer-events-none scale-150"
          />
        )}
        
        {/* Ambient glow layers when listening */}
        {isListening && (
          <>
            <span className="absolute inset-0 rounded-xl bg-gradient-to-br from-teal-500/20 to-emerald-500/20 animate-pulse" />
            <span className="absolute inset-[-4px] rounded-2xl bg-gradient-to-br from-teal-500/10 to-cyan-500/10 blur-sm animate-pulse" style={{ animationDelay: '150ms' }} />
          </>
        )}
        
        {/* Icon */}
        {isListening ? (
          <MicOff className="w-4 h-4 relative z-10 text-teal-300" strokeWidth={2} />
        ) : (
          <Mic className="w-4 h-4" strokeWidth={2} />
        )}
      </button>
      
      {/* Active listening indicator dot */}
      {isListening && (
        <div className={cn(
          "absolute -top-0.5 -right-0.5 w-2.5 h-2.5",
          "rounded-full",
          "bg-gradient-to-br from-teal-400 to-emerald-400",
          "border-2 border-[#0e0e0e]",
          "shadow-lg shadow-teal-500/50"
        )}>
          <span className="absolute inset-0 rounded-full bg-teal-400 animate-ping opacity-75" />
        </div>
      )}
    </div>
  );
}
