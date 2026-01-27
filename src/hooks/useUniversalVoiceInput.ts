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
  getSpeechRecognitionAPI,
  checkMicrophonePermission 
} from './voice/deviceDetection';

interface UseUniversalVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  language?: string;
  silenceTimeout?: number;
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

const SENTENCE_END_PATTERN = /[.!?。？！][\s]*$/;

/**
 * Universal voice input using the native Web Speech API.
 * Optimized for performance with batched updates and minimal re-renders.
 * 
 * IMPORTANT: The startListening function MUST be called directly from a user gesture
 * (click/tap) to ensure browser security context allows microphone access.
 */
export function useUniversalVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 1500,
}: UseUniversalVoiceInputOptions): UseUniversalVoiceInputReturn {
  const [state, setState] = useState<ListeningState>('idle');
  const [error, setError] = useState<string | null>(null);
  
  // Lazy check for support - don't check until needed
  const [isSupported, setIsSupported] = useState<boolean>(() => {
    // Initial optimistic check
    return isSpeechRecognitionSupported();
  });
  
  // All refs consolidated
  const refs = useRef({
    recognition: null as any,
    silenceTimer: null as ReturnType<typeof setTimeout> | null,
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
    maxRestarts: 3,
    shouldRestart: false,
    noSpeechCount: 0,
    pendingUpdate: null as { final: string; interim: string } | null,
    rafId: null as number | null,
    permissionChecked: false,
  });

  // Callbacks ref for fresh references
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);

  // Sync state ref and notify listener
  useEffect(() => {
    refs.current.state = state;
    const nextIsListening = state !== 'idle';
    if (refs.current.prevIsListening !== nextIsListening) {
      refs.current.prevIsListening = nextIsListening;
      callbacksRef.current.onListeningChange?.(nextIsListening);
    }
  }, [state]);

  // Batched UI update using RAF for smoothness
  const flushPendingUpdate = useCallback(() => {
    const r = refs.current;
    if (r.rafId) {
      cancelAnimationFrame(r.rafId);
      r.rafId = null;
    }
    
    if (!r.pendingUpdate) return;
    
    const { final, interim } = r.pendingUpdate;
    r.pendingUpdate = null;
    
    // Process final transcript delta
    if (final && normalizeWhitespace(final) !== normalizeWhitespace(r.lastFinal)) {
      const delta = computeDelta(r.lastFinal, final);
      r.lastFinal = final;
      if (delta) callbacksRef.current.onTranscript(delta);
    }
    
    // Update interim
    r.lastInterim = interim;
    callbacksRef.current.onInterimTranscript?.(interim || '');
  }, []);

  const scheduleUpdate = useCallback((final: string, interim: string) => {
    refs.current.pendingUpdate = { final, interim };
    if (!refs.current.rafId) {
      refs.current.rafId = requestAnimationFrame(flushPendingUpdate);
    }
  }, [flushPendingUpdate]);

  // Timer helpers
  const clearTimers = useCallback(() => {
    const r = refs.current;
    if (r.silenceTimer) { clearTimeout(r.silenceTimer); r.silenceTimer = null; }
    if (r.stopFallbackTimer) { clearTimeout(r.stopFallbackTimer); r.stopFallbackTimer = null; }
    if (r.forceIdleTimer) { clearTimeout(r.forceIdleTimer); r.forceIdleTimer = null; }
    if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
    if (r.rafId) { cancelAnimationFrame(r.rafId); r.rafId = null; }
  }, []);

  const commitPendingInterim = useCallback(() => {
    const r = refs.current;
    const pending = normalizeWhitespace(r.lastInterim);
    if (pending && shouldCommitInterim(r.lastFinal, pending)) {
      callbacksRef.current.onTranscript(pending);
    }
    r.lastInterim = '';
    callbacksRef.current.onInterimTranscript?.('');
  }, []);

  const cleanupRecognition = useCallback(() => {
    const r = refs.current;
    clearTimers();
    r.stopRequested = false;
    r.lastInterim = '';
    r.lastFinal = '';
    r.hasContent = false;
    r.pendingUpdate = null;
    callbacksRef.current.onInterimTranscript?.('');
    
    try { r.recognition?.abort(); } catch {}
    r.recognition = null;
  }, [clearTimers]);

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
    }, 500);

    // Ultimate fallback
    r.forceIdleTimer = setTimeout(() => {
      cleanupRecognition();
      setState('idle');
    }, 1500);
  }, [clearTimers, commitPendingInterim, cleanupRecognition]);

  const stopListening = useCallback(() => requestStop(true), [requestStop]);

  const startListening = useCallback(async () => {
    // Re-check support at call time (some browsers expose API only after gesture)
    const SpeechRecognitionAPI = getSpeechRecognitionAPI();
    if (!SpeechRecognitionAPI) {
      setIsSupported(false);
      setError('Voice input is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }
    setIsSupported(true);
    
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
    r.pendingUpdate = null;
    clearTimers();

    // Check permission state first (without triggering prompt)
    const permissionState = await checkMicrophonePermission();
    
    if (permissionState === 'denied') {
      setError('Microphone access is blocked. Please enable it in your browser settings (click the lock icon in the address bar).');
      setState('idle');
      return;
    }

    // Request microphone permission - MUST be called directly from user gesture
    // This is the critical call that triggers the browser permission prompt
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          }
        });
        // Release the stream immediately - we just needed to trigger permission
        stream.getTracks().forEach(t => t.stop());
        r.permissionChecked = true;
      } catch (e: any) {
        const name = e?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setError('Microphone access denied. Click the lock icon in your address bar to enable it.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setError('No microphone found. Please connect a microphone and try again.');
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setError('Microphone is in use by another app. Please close other apps using the mic.');
        } else if (name === 'OverconstrainedError') {
          // Try again with minimal constraints
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(t => t.stop());
            r.permissionChecked = true;
          } catch {
            setError('Could not access microphone. Please check your device settings.');
            setState('idle');
            return;
          }
        } else {
          console.error('Microphone access error:', e);
          setError('Could not access microphone. Please check your browser settings.');
        }
        if (!r.permissionChecked) {
          setState('idle');
          return;
        }
      }
    } else {
      // Fallback for browsers without mediaDevices API
      setError('Your browser does not support microphone access. Try Chrome, Edge, or Safari.');
      setState('idle');
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      const deviceInfo = getDeviceInfo();
      
      // Platform-specific configuration
      if (deviceInfo.needsManualRestart) {
        recognition.continuous = false;
        recognition.interimResults = true;
        r.maxRestarts = 10;
      } else {
        recognition.continuous = true;
        recognition.interimResults = true;
        r.maxRestarts = 0;
      }
      
      recognition.lang = language;
      recognition.maxAlternatives = 1;
      
      recognition.onstart = () => {
        setState('listening');
        if (deviceInfo.needsManualRestart) {
          r.restartCount = 0;
        }

        // No-speech hint timer
        r.noSpeechHintTimer = setTimeout(() => {
          if (r.state !== 'listening' || r.hasContent) return;
          setError("I can't hear anything — check mic permission and try again.");
        }, 4000);
      };
      
      recognition.onend = () => {
        const shouldAutoRestart = deviceInfo.needsManualRestart && 
            r.shouldRestart && 
            !r.stopRequested && 
            r.state === 'listening' &&
            r.restartCount < r.maxRestarts;
            
        if (shouldAutoRestart) {
          r.restartCount++;
          setTimeout(() => {
            if (r.shouldRestart && !r.stopRequested) {
              try {
                r.lastFinal = '';
                r.lastInterim = '';
                callbacksRef.current.onInterimTranscript?.('');
                recognition.start();
                return;
              } catch {}
            }
            cleanupRecognition();
            setState('idle');
          }, 100);
          return;
        }
        
        cleanupRecognition();
        setState('idle');
      };
      
      recognition.onerror = (e: any) => {
        const errorType = e.error;
        
        switch (errorType) {
          case 'not-allowed':
            setError('Microphone access denied. Please allow microphone access.');
            r.shouldRestart = false;
            break;
          case 'no-speech':
            r.noSpeechCount += 1;
            if (!r.hasContent && r.noSpeechCount >= 2) {
              setError("I can't hear anything — check mic permission and try again.");
            }
            return;
          case 'audio-capture':
            setError('No microphone found. Please check your device.');
            r.shouldRestart = false;
            break;
          case 'network':
            setError('Network error. Please check your connection.');
            r.shouldRestart = false;
            break;
          case 'aborted':
            return;
          case 'service-not-allowed':
            setError('Speech service not available. Please try again.');
            r.shouldRestart = false;
            break;
          default:
            if (r.restartCount < r.maxRestarts) return;
            setError(`Voice input error: ${errorType || 'unknown'}`);
            r.shouldRestart = false;
        }
      };
      
      recognition.onresult = (event: any) => {
        if (r.stopRequested || r.state !== 'listening') return;

        // Clear timers
        if (r.silenceTimer) { clearTimeout(r.silenceTimer); r.silenceTimer = null; }
        if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
        r.noSpeechCount = 0;
        setError(prev => prev ? null : prev);
        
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
        
        // Schedule batched update for smooth UI
        scheduleUpdate(mergedFinal, mergedInterim);
        
        // Dynamic silence timeout
        const combined = normalizeWhitespace(`${mergedFinal} ${mergedInterim}`);
        let dynamicTimeout: number;
        
        if (SENTENCE_END_PATTERN.test(combined)) {
          dynamicTimeout = 500;
        } else if (!r.hasContent) {
          dynamicTimeout = 2500;
        } else if (combined.length > 100) {
          dynamicTimeout = silenceTimeout;
        } else {
          dynamicTimeout = Math.max(800, silenceTimeout * 0.8);
        }
        
        r.silenceTimer = setTimeout(() => {
          if (!r.recognition || r.stopRequested || r.state !== 'listening') return;
          requestStop(true);
        }, dynamicTimeout);
      };
      
      recognition.onsoundstart = () => {
        if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
      };
      
      recognition.onspeechstart = () => {
        r.hasContent = true;
        if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
      };
      
      r.recognition = recognition;
      recognition.start();
    } catch {
      setError('Failed to start voice input. Please try again.');
      setState('idle');
    }
  }, [isSupported, language, silenceTimeout, clearTimers, requestStop, cleanupRecognition, scheduleUpdate]);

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
