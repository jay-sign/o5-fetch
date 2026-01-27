import { useState, useCallback, useRef, useEffect } from 'react';
import { 
  mergeTranscriptParts, 
  computeDelta, 
  shouldCommitInterim, 
  normalizeWhitespace 
} from './voice/transcriptUtils';
import { 
  getDeviceInfo, 
  isSpeechRecognitionSupported, 
  getSpeechRecognitionAPI 
} from './voice/deviceDetection';
import { createAudioLevelAnalyzer, type AudioLevelAnalyzer } from './voice/audioLevelAnalyzer';
import { createVADAnalyzer, type VADConfig } from './voice/voiceActivityDetector';

interface UseUniversalVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  language?: string;
  /** VAD silence frames before auto-stop (default 12 = ~600ms) */
  vadSilentFrames?: number;
  /** Minimum speech duration before allowing auto-stop (default 400ms) */
  minSpeechDuration?: number;
}

interface UseUniversalVoiceInputReturn {
  isListening: boolean;
  isStopping: boolean;
  isSupported: boolean;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  mode: 'native' | null;
}

type ListeningState = 'idle' | 'listening' | 'stopping';

/**
 * Universal voice input with smart Voice Activity Detection (VAD).
 * Auto-stops when user finishes speaking for a smoother experience.
 * 
 * Key improvements:
 * - Real-time audio level analysis for smart auto-stop
 * - Lower latency with immediate transcript processing
 * - Better accuracy through continuous mode on all platforms
 */
export function useUniversalVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  vadSilentFrames = 12,
  minSpeechDuration = 400,
}: UseUniversalVoiceInputOptions): UseUniversalVoiceInputReturn {
  const [state, setState] = useState<ListeningState>('idle');
  const [error, setError] = useState<string | null>(null);
  
  // All refs consolidated for performance
  const refs = useRef({
    recognition: null as any,
    audioAnalyzer: null as AudioLevelAnalyzer | null,
    vadAnalyzer: null as ReturnType<typeof createVADAnalyzer> | null,
    stopFallbackTimer: null as ReturnType<typeof setTimeout> | null,
    forceIdleTimer: null as ReturnType<typeof setTimeout> | null,
    noSpeechHintTimer: null as ReturnType<typeof setTimeout> | null,
    stopRequested: false,
    state: 'idle' as ListeningState,
    prevIsListening: false,
    lastInterim: '',
    lastFinal: '',
    hasContent: false,
    restartCount: 0,
    maxRestarts: 5,
    shouldRestart: false,
    noSpeechCount: 0,
    lastResultTime: 0,
  });

  // Callbacks ref for fresh references
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);
  
  const isSupported = isSpeechRecognitionSupported();

  // Sync state ref and notify listener
  useEffect(() => {
    refs.current.state = state;
    const nextIsListening = state !== 'idle';
    if (refs.current.prevIsListening !== nextIsListening) {
      refs.current.prevIsListening = nextIsListening;
      callbacksRef.current.onListeningChange?.(nextIsListening);
    }
  }, [state]);

  // Timer cleanup helper
  const clearTimers = useCallback(() => {
    const r = refs.current;
    if (r.stopFallbackTimer) { clearTimeout(r.stopFallbackTimer); r.stopFallbackTimer = null; }
    if (r.forceIdleTimer) { clearTimeout(r.forceIdleTimer); r.forceIdleTimer = null; }
    if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
  }, []);

  // Commit any pending interim text
  const commitPendingInterim = useCallback(() => {
    const r = refs.current;
    const pending = normalizeWhitespace(r.lastInterim);
    if (pending && shouldCommitInterim(r.lastFinal, pending)) {
      callbacksRef.current.onTranscript(pending);
    }
    r.lastInterim = '';
    callbacksRef.current.onInterimTranscript?.('');
  }, []);

  // Full cleanup
  const cleanupRecognition = useCallback(() => {
    const r = refs.current;
    clearTimers();
    
    // Stop audio analyzer
    if (r.audioAnalyzer) {
      r.audioAnalyzer.stop();
      r.audioAnalyzer = null;
    }
    
    // Reset VAD
    if (r.vadAnalyzer) {
      r.vadAnalyzer.reset();
      r.vadAnalyzer = null;
    }
    
    r.stopRequested = false;
    r.lastInterim = '';
    r.lastFinal = '';
    r.hasContent = false;
    r.lastResultTime = 0;
    callbacksRef.current.onInterimTranscript?.('');
    
    try { r.recognition?.abort(); } catch {}
    r.recognition = null;
  }, [clearTimers]);

  // Request stop with optional interim commit
  const requestStop = useCallback((commitInterim = true) => {
    const r = refs.current;
    if (!r.recognition) {
      setState('idle');
      return;
    }
    if (r.stopRequested) return;

    r.stopRequested = true;
    r.shouldRestart = false;
    clearTimers();

    if (commitInterim) {
      commitPendingInterim();
    } else {
      callbacksRef.current.onInterimTranscript?.('');
      r.lastInterim = '';
    }

    setState('stopping');

    try { r.recognition.stop(); } catch {}

    // Force abort fallback
    r.stopFallbackTimer = setTimeout(() => {
      try { r.recognition?.abort(); } catch {}
    }, 400);

    // Ultimate fallback
    r.forceIdleTimer = setTimeout(() => {
      cleanupRecognition();
      setState('idle');
    }, 1000);
  }, [clearTimers, commitPendingInterim, cleanupRecognition]);

  const stopListening = useCallback(() => requestStop(true), [requestStop]);

  // Handle VAD-triggered auto-stop
  const handleVADLevel = useCallback((level: number) => {
    const r = refs.current;
    if (!r.vadAnalyzer || r.stopRequested || r.state !== 'listening') return;
    
    const shouldStop = r.vadAnalyzer.analyze(level, r.hasContent);
    
    if (shouldStop) {
      // Small delay to let final transcript arrive
      setTimeout(() => {
        if (r.state === 'listening' && !r.stopRequested) {
          requestStop(true);
        }
      }, 100);
    }
  }, [requestStop]);

  const startListening = useCallback(async () => {
    if (refs.current.state !== 'idle') return;

    const r = refs.current;
    setError(null);
    r.stopRequested = false;
    r.shouldRestart = true;
    r.hasContent = false;
    r.lastInterim = '';
    r.lastFinal = '';
    r.restartCount = 0;
    r.noSpeechCount = 0;
    r.lastResultTime = 0;
    clearTimers();

    // Request microphone permission first
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        }
      });
      stream.getTracks().forEach(t => t.stop());
    } catch (e: any) {
      const name = e?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError('Microphone access denied. Please allow microphone access.');
        setState('idle');
        return;
      } else if (name === 'NotFoundError') {
        setError('No microphone found. Please connect a microphone.');
        setState('idle');
        return;
      } else if (name === 'NotReadableError') {
        setError('Microphone is in use by another app.');
        setState('idle');
        return;
      } else {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach(t => t.stop());
        } catch {
          setError('Could not access microphone.');
          setState('idle');
          return;
        }
      }
    }

    const SpeechRecognitionAPI = getSpeechRecognitionAPI();
    if (!SpeechRecognitionAPI) {
      setError('Speech recognition not available. Try Chrome, Edge, or Safari.');
      setState('idle');
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      const deviceInfo = getDeviceInfo();
      
      // Always use continuous mode for better accuracy
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      recognition.maxAlternatives = 1;
      
      r.maxRestarts = deviceInfo.needsManualRestart ? 20 : 5;

      // Create VAD analyzer for smart auto-stop
      r.vadAnalyzer = createVADAnalyzer({
        silentFramesRequired: vadSilentFrames,
        minSpeechDuration: minSpeechDuration,
        speechThreshold: 0.012,
        frameRate: 50,
      });

      // Start audio level analyzer for VAD
      r.audioAnalyzer = createAudioLevelAnalyzer(handleVADLevel, 50);
      
      recognition.onstart = () => {
        setState('listening');
        r.restartCount = 0;
        
        // Start audio analyzer after recognition starts
        r.audioAnalyzer?.start().catch((err) => {
          console.warn('Audio analyzer failed, using fallback timing:', err);
        });

        // No-speech hint timer
        r.noSpeechHintTimer = setTimeout(() => {
          if (r.state !== 'listening' || r.hasContent) return;
          setError("No speech detected — check your microphone.");
        }, 5000);
      };
      
      recognition.onend = () => {
        // Auto-restart if not explicitly stopped
        const shouldAutoRestart = 
            r.shouldRestart && 
            !r.stopRequested && 
            r.state === 'listening' &&
            r.restartCount < r.maxRestarts;
            
        if (shouldAutoRestart) {
          r.restartCount++;
          
          // Commit pending interim before restart
          const pendingInterim = normalizeWhitespace(r.lastInterim);
          if (pendingInterim && shouldCommitInterim(r.lastFinal, pendingInterim)) {
            callbacksRef.current.onTranscript(pendingInterim);
          }
          
          setTimeout(() => {
            if (r.shouldRestart && !r.stopRequested && r.state === 'listening') {
              try {
                r.lastFinal = '';
                r.lastInterim = '';
                r.vadAnalyzer?.reset();
                callbacksRef.current.onInterimTranscript?.('');
                recognition.start();
                return;
              } catch (e) {
                console.warn('Voice restart failed:', e);
              }
            }
            cleanupRecognition();
            setState('idle');
          }, 100);
          return;
        }
        
        commitPendingInterim();
        cleanupRecognition();
        setState('idle');
      };
      
      recognition.onerror = (e: any) => {
        const errorType = e.error;
        
        switch (errorType) {
          case 'not-allowed':
            setError('Microphone access denied.');
            r.shouldRestart = false;
            break;
          case 'no-speech':
            r.noSpeechCount += 1;
            if (!r.hasContent && r.noSpeechCount >= 3) {
              setError("No speech detected — check your microphone.");
            }
            return;
          case 'audio-capture':
            setError('No microphone found.');
            r.shouldRestart = false;
            break;
          case 'network':
            setError('Network error. Please check your connection.');
            r.shouldRestart = false;
            break;
          case 'aborted':
            return;
          default:
            if (r.restartCount < r.maxRestarts) return;
            setError(`Voice error: ${errorType || 'unknown'}`);
            r.shouldRestart = false;
        }
      };
      
      recognition.onresult = (event: any) => {
        if (r.stopRequested || r.state !== 'listening') return;

        // Clear no-speech timer on any result
        if (r.noSpeechHintTimer) { 
          clearTimeout(r.noSpeechHintTimer); 
          r.noSpeechHintTimer = null; 
        }
        r.noSpeechCount = 0;
        setError(prev => prev ? null : prev);
        
        r.lastResultTime = Date.now();
        
        const finalParts: string[] = [];
        const interimParts: string[] = [];
        
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          if (result.isFinal) {
            finalParts.push(transcript);
          } else {
            interimParts.push(transcript);
          }
        }

        const mergedFinal = mergeTranscriptParts(finalParts);
        const mergedInterim = normalizeWhitespace(interimParts.join(' '));
        
        if (mergedFinal || mergedInterim) {
          r.hasContent = true;
        }
        
        // Process final transcript immediately for lower latency
        if (mergedFinal && normalizeWhitespace(mergedFinal) !== normalizeWhitespace(r.lastFinal)) {
          const delta = computeDelta(r.lastFinal, mergedFinal);
          r.lastFinal = mergedFinal;
          if (delta) {
            callbacksRef.current.onTranscript(delta);
          }
        }
        
        // Update interim immediately
        if (mergedInterim !== r.lastInterim) {
          r.lastInterim = mergedInterim;
          callbacksRef.current.onInterimTranscript?.(mergedInterim);
        }
      };
      
      recognition.onsoundstart = () => {
        if (r.noSpeechHintTimer) { 
          clearTimeout(r.noSpeechHintTimer); 
          r.noSpeechHintTimer = null; 
        }
      };
      
      recognition.onspeechstart = () => {
        r.hasContent = true;
        if (r.noSpeechHintTimer) { 
          clearTimeout(r.noSpeechHintTimer); 
          r.noSpeechHintTimer = null; 
        }
      };
      
      r.recognition = recognition;
      recognition.start();
    } catch {
      setError('Failed to start voice input. Please try again.');
      setState('idle');
    }
  }, [language, vadSilentFrames, minSpeechDuration, clearTimers, requestStop, cleanupRecognition, commitPendingInterim, handleVADLevel]);

  const toggleListening = useCallback(() => {
    if (refs.current.state !== 'idle') {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      refs.current.shouldRestart = false;
      refs.current.stopRequested = true;
      cleanupRecognition();
    };
  }, [cleanupRecognition]);

  return {
    isListening: state !== 'idle',
    isStopping: state === 'stopping',
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening,
    mode: state !== 'idle' ? 'native' : null,
  };
}
