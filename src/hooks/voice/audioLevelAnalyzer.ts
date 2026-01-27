/**
 * Lightweight audio level analyzer using Web Audio API.
 * Provides real-time RMS levels for VAD (Voice Activity Detection).
 */

export interface AudioLevelAnalyzer {
  start: () => Promise<void>;
  stop: () => void;
  getLevel: () => number;
  isActive: () => boolean;
}

export function createAudioLevelAnalyzer(
  onLevel?: (level: number) => void,
  frameRate: number = 50
): AudioLevelAnalyzer {
  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let mediaStream: MediaStream | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let rafId: number | null = null;
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let currentLevel = 0;
  let active = false;
  
  const dataArray = new Float32Array(256);
  
  function calculateRMS(): number {
    if (!analyser) return 0;
    
    analyser.getFloatTimeDomainData(dataArray);
    
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i] * dataArray[i];
    }
    
    return Math.sqrt(sum / dataArray.length);
  }
  
  function analyze() {
    if (!active) return;
    
    currentLevel = calculateRMS();
    onLevel?.(currentLevel);
  }
  
  async function start(): Promise<void> {
    if (active) return;
    
    try {
      // Create audio context
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Get microphone stream
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      
      // Create analyser
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.3;
      
      // Connect microphone to analyser
      source = audioContext.createMediaStreamSource(mediaStream);
      source.connect(analyser);
      
      active = true;
      
      // Start analysis loop - use interval for consistent timing
      intervalId = setInterval(analyze, frameRate);
    } catch (error) {
      console.error('Failed to start audio level analyzer:', error);
      stop();
      throw error;
    }
  }
  
  function stop(): void {
    active = false;
    
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    
    if (source) {
      source.disconnect();
      source = null;
    }
    
    if (mediaStream) {
      mediaStream.getTracks().forEach(track => track.stop());
      mediaStream = null;
    }
    
    if (audioContext) {
      audioContext.close().catch(() => {});
      audioContext = null;
    }
    
    analyser = null;
    currentLevel = 0;
  }
  
  return {
    start,
    stop,
    getLevel: () => currentLevel,
    isActive: () => active,
  };
}
