import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  onLevelChange?: (level: number, bands: number[]) => void;
  language?: string;
  silenceTimeout?: number;
}

interface UseVoiceInputReturn {
  isListening: boolean;
  isSupported: boolean;
  error: string | null;
  level: number;
  bands: number[];
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

/**
 * Unified voice input hook with built-in audio levels.
 * Single source of truth - no separate mic streams.
 * Fixes: mic running after stop, text duplication.
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  onLevelChange,
  language = 'en-US',
  silenceTimeout = 2000,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [bands, setBands] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isStoppingRef = useRef(false);
  const finalizedIndexRef = useRef(0); // Track which results we've already finalized
  
  // Audio context refs for level metering
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const smoothedBandsRef = useRef<Float32Array>(new Float32Array(7));
  
  // Keep callbacks fresh without recreating
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange, onLevelChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange, onLevelChange };
  }, [onTranscript, onInterimTranscript, onListeningChange, onLevelChange]);
  
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const clearTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  // Stop audio level metering
  const stopAudioMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    
    try {
      streamRef.current?.getTracks().forEach(t => t.stop());
    } catch {}
    
    try {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close();
      }
    } catch {}
    
    streamRef.current = null;
    audioCtxRef.current = null;
    analyserRef.current = null;
    smoothedBandsRef.current.fill(0);
    
    setLevel(0);
    setBands([0, 0, 0, 0, 0, 0, 0]);
  }, []);

  // Start audio level metering
  const startAudioMeter = useCallback(async () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      
      audioCtxRef.current = new AudioCtx();
      const source = audioCtxRef.current.createMediaStreamSource(streamRef.current);
      analyserRef.current = audioCtxRef.current.createAnalyser();
      analyserRef.current.fftSize = 1024;
      analyserRef.current.smoothingTimeConstant = 0.3;
      source.connect(analyserRef.current);
      
      const freq = new Uint8Array(analyserRef.current.frequencyBinCount);
      const bandCount = 7;
      const responsiveness = 0.4;
      let lastUpdate = 0;
      
      const tick = (now: number) => {
        if (!analyserRef.current) return;
        
        analyserRef.current.getByteFrequencyData(freq);
        
        const bucketSize = Math.floor(freq.length / bandCount);
        let total = 0;
        
        for (let b = 0; b < bandCount; b++) {
          const start = b * bucketSize;
          const end = b === bandCount - 1 ? freq.length : start + bucketSize;
          
          let sum = 0;
          for (let i = start; i < end; i++) sum += freq[i];
          let avg = sum / (end - start) / 255;
          
          // Noise gate
          const noiseFloor = 0.05;
          avg = clamp01((avg - noiseFloor) / (1 - noiseFloor));
          
          // Smooth
          smoothedBandsRef.current[b] = smoothedBandsRef.current[b] * (1 - responsiveness) + avg * responsiveness;
          total += smoothedBandsRef.current[b];
        }
        
        // Update at 30fps
        if (now - lastUpdate > 33) {
          lastUpdate = now;
          const lvl = clamp01(total / bandCount);
          const nextBands = Array.from(smoothedBandsRef.current, x => clamp01(x));
          
          setLevel(lvl);
          setBands(nextBands);
          callbacksRef.current.onLevelChange?.(lvl, nextBands);
        }
        
        rafRef.current = requestAnimationFrame(tick);
      };
      
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Audio meter is optional, don't fail voice input
    }
  }, []);

  const forceStop = useCallback(() => {
    isStoppingRef.current = true;
    clearTimer();
    stopAudioMeter();
    
    // Clear interim
    callbacksRef.current.onInterimTranscript?.('');
    
    if (recognitionRef.current) {
      try { 
        recognitionRef.current.abort(); 
      } catch {}
      recognitionRef.current = null;
    }
    
    setIsListening(false);
    callbacksRef.current.onListeningChange?.(false);
    isStoppingRef.current = false;
    finalizedIndexRef.current = 0;
  }, [clearTimer, stopAudioMeter]);

  const stopListening = useCallback(() => {
    if (isStoppingRef.current || !recognitionRef.current) return;
    isStoppingRef.current = true;
    
    clearTimer();
    callbacksRef.current.onInterimTranscript?.('');
    
    try { 
      recognitionRef.current.stop(); 
    } catch {}
  }, [clearTimer]);

  const startListening = useCallback(() => {
    if (!isSupported || isListening || isStoppingRef.current) return;
    
    setError(null);
    finalizedIndexRef.current = 0;
    
    try {
      // @ts-ignore
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognitionAPI();
      
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      
      recognition.onstart = () => {
        setIsListening(true);
        callbacksRef.current.onListeningChange?.(true);
        startAudioMeter();
      };
      
      recognition.onend = () => {
        clearTimer();
        stopAudioMeter();
        callbacksRef.current.onInterimTranscript?.('');
        
        setIsListening(false);
        callbacksRef.current.onListeningChange?.(false);
        recognitionRef.current = null;
        isStoppingRef.current = false;
        finalizedIndexRef.current = 0;
      };
      
      recognition.onerror = (e: any) => {
        clearTimer();
        stopAudioMeter();
        
        if (e.error === 'not-allowed') {
          setError('Microphone access denied');
        } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
          setError(e.error);
        }
        
        callbacksRef.current.onInterimTranscript?.('');
        setIsListening(false);
        callbacksRef.current.onListeningChange?.(false);
        recognitionRef.current = null;
        isStoppingRef.current = false;
        finalizedIndexRef.current = 0;
      };
      
      recognition.onresult = (event: any) => {
        clearTimer();
        
        let newFinalText = '';
        let interimText = '';
        
        // Only process results we haven't seen as final yet
        for (let i = finalizedIndexRef.current; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          
          if (result.isFinal) {
            newFinalText += transcript + ' ';
            finalizedIndexRef.current = i + 1; // Mark as processed
          } else {
            interimText += transcript;
          }
        }
        
        // Commit final text immediately
        if (newFinalText.trim()) {
          callbacksRef.current.onTranscript(newFinalText.trim());
        }
        
        // Update interim display
        callbacksRef.current.onInterimTranscript?.(interimText);
        
        // Reset silence timer
        silenceTimerRef.current = setTimeout(() => {
          if (recognitionRef.current) {
            recognitionRef.current.stop();
          }
        }, silenceTimeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setError('Failed to start voice input');
      setIsListening(false);
      callbacksRef.current.onListeningChange?.(false);
    }
  }, [isSupported, isListening, language, silenceTimeout, clearTimer, startAudioMeter, stopAudioMeter]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimer();
      stopAudioMeter();
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
        recognitionRef.current = null;
      }
    };
  }, [clearTimer, stopAudioMeter]);

  return {
    isListening,
    isSupported,
    error,
    level,
    bands,
    startListening,
    stopListening,
    toggleListening,
  };
}
