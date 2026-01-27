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

interface UseUniversalVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  language?: string;
  silenceTimeout?: number; // Default 2500ms - time to wait after speech stops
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
  silenceTimeout = 2500, // Increased default for better capture
}: UseUniversalVoiceInputOptions): UseUniversalVoiceInputReturn {
  const [state, setState] = useState<ListeningState>('idle');
  const [error, setError] = useState<string | null>(null);
  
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
  
  // Check support - use simple sync check, always optimistic
  // The real check happens in startListening when user clicks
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
    r.permissionChecked = false;
    clearTimers();

    // Request microphone permission first - MUST be called directly from user gesture
    // This is the critical call that triggers the browser permission prompt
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
        setState('idle');
        return;
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('No microphone found. Please connect a microphone and try again.');
        setState('idle');
        return;
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setError('Microphone is in use by another app. Please close other apps using the mic.');
        setState('idle');
        return;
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
        // For any other error, try with minimal constraints before giving up
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach(t => t.stop());
          r.permissionChecked = true;
        } catch {
          console.error('Microphone access error:', e);
          setError('Could not access microphone. Please check your browser settings.');
          setState('idle');
          return;
        }
      }
    }

    // Now check for Speech Recognition API
    const SpeechRecognitionAPI = getSpeechRecognitionAPI();
    if (!SpeechRecognitionAPI) {
      setError('Speech recognition is not available in this browser. Try Chrome, Edge, or Safari.');
      setState('idle');
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      const deviceInfo = getDeviceInfo();
      
      // Platform-specific configuration
      // Always use continuous mode for better accuracy - let the API handle segmentation
      recognition.continuous = true;
      recognition.interimResults = true;
      
      if (deviceInfo.needsManualRestart) {
        // iOS/Safari may still need restarts on some edge cases
        r.maxRestarts = 25; // Increased for longer sessions
      } else {
        r.maxRestarts = 5; // Small buffer for unexpected stops
      }
      
      recognition.lang = language;
      recognition.maxAlternatives = 1;
      
      recognition.onstart = () => {
        setState('listening');
        if (deviceInfo.needsManualRestart) {
          r.restartCount = 0;
        }

        // No-speech hint timer - give more time before showing warning
        r.noSpeechHintTimer = setTimeout(() => {
          if (r.state !== 'listening' || r.hasContent) return;
          setError("I can't hear anything — check mic permission and try again.");
        }, 6000);
      };
      
      recognition.onend = () => {
        // Auto-restart if not explicitly stopped and under restart limit
        const shouldAutoRestart = 
            r.shouldRestart && 
            !r.stopRequested && 
            r.state === 'listening' &&
            r.restartCount < r.maxRestarts;
            
        if (shouldAutoRestart) {
          r.restartCount++;
          // Commit any pending interim before restart
          const pendingInterim = normalizeWhitespace(r.lastInterim);
          if (pendingInterim && shouldCommitInterim(r.lastFinal, pendingInterim)) {
            callbacksRef.current.onTranscript(pendingInterim);
          }
          
          setTimeout(() => {
            if (r.shouldRestart && !r.stopRequested && r.state === 'listening') {
              try {
                // Reset transcript tracking for new session but preserve content
                r.lastFinal = '';
                r.lastInterim = '';
                callbacksRef.current.onInterimTranscript?.('');
                recognition.start();
                return;
              } catch (e) {
                console.warn('Voice restart failed:', e);
              }
            }
            cleanupRecognition();
            setState('idle');
          }, 150); // Slightly longer delay for stability
          return;
        }
        
        // Commit any remaining interim text before stopping
        commitPendingInterim();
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
        
        // Dynamic silence timeout - more generous to capture full speech
        const combined = normalizeWhitespace(`${mergedFinal} ${mergedInterim}`);
        let dynamicTimeout: number;
        
        if (SENTENCE_END_PATTERN.test(combined)) {
          // Even with sentence end, give user time to continue
          dynamicTimeout = 1500;
        } else if (!r.hasContent) {
          // Still waiting for first speech
          dynamicTimeout = 4000;
        } else if (combined.length > 200) {
          // Long content - use full timeout
          dynamicTimeout = silenceTimeout;
        } else if (combined.length > 50) {
          // Medium content - slightly shorter
          dynamicTimeout = Math.max(2000, silenceTimeout * 0.85);
        } else {
          // Short content - give more time to continue
          dynamicTimeout = Math.max(2500, silenceTimeout);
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
  }, [language, silenceTimeout, clearTimers, requestStop, cleanupRecognition, scheduleUpdate]);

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
