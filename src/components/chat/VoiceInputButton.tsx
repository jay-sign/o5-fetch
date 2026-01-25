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

  // Visualizer animation
  useEffect(() => {
    if (!isListening) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
      }
      return;
    }

    // Set up audio context for visualization
    const setupAudioVisualization = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        
        const audioContext = new AudioContext();
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 32;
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
          
          const width = canvas.width;
          const height = canvas.height;
          ctx.clearRect(0, 0, width, height);
          
          // Draw audio bars around circle
          const barCount = 8;
          const centerX = width / 2;
          const centerY = height / 2;
          const radius = 12;
          
          for (let i = 0; i < barCount; i++) {
            const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
            const value = dataArray[i % dataArray.length] / 255;
            const barHeight = 4 + value * 8;
            
            const x1 = centerX + Math.cos(angle) * radius;
            const y1 = centerY + Math.sin(angle) * radius;
            const x2 = centerX + Math.cos(angle) * (radius + barHeight);
            const y2 = centerY + Math.sin(angle) * (radius + barHeight);
            
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + value * 0.5})`;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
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
          "absolute right-full mr-2 px-3 py-1.5 rounded-lg",
          "bg-red-500/10 border border-red-500/20",
          "text-red-300/80 text-xs font-medium",
          "max-w-[200px] truncate",
          "animate-in fade-in slide-in-from-right-2 duration-200"
        )}>
          {interimText}
        </div>
      )}
      
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "relative w-8 h-8 rounded-lg flex items-center justify-center",
          "transition-all duration-300",
          isListening
            ? "bg-red-500/20 border border-red-500/40 text-red-400"
            : "bg-white/[0.04] border border-white/[0.06] text-foreground/50 hover:text-foreground/80 hover:bg-white/[0.08] hover:border-white/[0.1]",
          "focus:outline-none focus:ring-1 focus:ring-white/10"
        )}
        title={isListening ? "Stop voice input" : "Start voice input"}
        aria-label={isListening ? "Stop voice input" : "Start voice input"}
      >
        {/* Audio visualization canvas */}
        {isListening && (
          <canvas
            ref={canvasRef}
            width={32}
            height={32}
            className="absolute inset-0 pointer-events-none"
          />
        )}
        
        {/* Pulsing ring when listening */}
        {isListening && (
          <>
            <span className="absolute inset-0 rounded-lg bg-red-500/20 animate-ping" />
            <span className="absolute inset-[-2px] rounded-xl border border-red-500/30 animate-pulse" />
          </>
        )}
        
        {/* Icon */}
        {isListening ? (
          <MicOff className="w-4 h-4 relative z-10" strokeWidth={2} />
        ) : (
          <Mic className="w-4 h-4" strokeWidth={2} />
        )}
      </button>
      
      {/* Listening indicator */}
      {isListening && (
        <div className={cn(
          "absolute -top-1 -right-1 w-2.5 h-2.5",
          "bg-red-500 rounded-full",
          "border-2 border-[#0e0e0e]",
          "animate-pulse"
        )} />
      )}
    </div>
  );
}
