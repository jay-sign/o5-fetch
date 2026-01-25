import { useState, useCallback, useRef, useEffect } from 'react';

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
 * Universal voice input using ONLY the native Web Speech API.
 * Works on all devices that support the API with proper error handling.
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
  
  // Refs for native speech recognition
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forceIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopRequestedRef = useRef(false);
  const stateRef = useRef<ListeningState>('idle');
  const prevIsListeningRef = useRef(false);
  const lastInterimRef = useRef('');
  const hasContentRef = useRef(false);
  const restartCountRef = useRef(0);
  const maxRestartsRef = useRef(3);
  const shouldRestartRef = useRef(false);
  const noSpeechCountRef = useRef(0);
  const processedResultsRef = useRef(0); // Track which results we've already committed
  const lastCommittedRef = useRef('');
  const pendingInterimCommitRef = useRef('');
  const pendingInterimCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noSpeechHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // Callbacks ref to keep them fresh
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);

  // Check if Web Speech API is available
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  // Sync state ref and notify listener
  useEffect(() => {
    stateRef.current = state;
    const nextIsListening = state !== 'idle';
    if (prevIsListeningRef.current !== nextIsListening) {
      prevIsListeningRef.current = nextIsListening;
      callbacksRef.current.onListeningChange?.(nextIsListening);
    }
  }, [state]);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const clearStopFallback = useCallback(() => {
    if (stopFallbackTimerRef.current) {
      clearTimeout(stopFallbackTimerRef.current);
      stopFallbackTimerRef.current = null;
    }
  }, []);

  const clearForceIdle = useCallback(() => {
    if (forceIdleTimerRef.current) {
      clearTimeout(forceIdleTimerRef.current);
      forceIdleTimerRef.current = null;
    }
  }, []);

  const clearNoSpeechHint = useCallback(() => {
    if (noSpeechHintTimerRef.current) {
      clearTimeout(noSpeechHintTimerRef.current);
      noSpeechHintTimerRef.current = null;
    }
  }, []);

  const clearPendingInterimCommit = useCallback(() => {
    if (pendingInterimCommitTimerRef.current) {
      clearTimeout(pendingInterimCommitTimerRef.current);
      pendingInterimCommitTimerRef.current = null;
    }
    pendingInterimCommitRef.current = '';
  }, []);

  const normalizeForCompare = useCallback((s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase(), []);

  const emitTranscript = useCallback((text: string) => {
    const t = text.trim();
    if (!t) return;

    const nextNorm = normalizeForCompare(t);
    const lastNorm = normalizeForCompare(lastCommittedRef.current);
    if (lastNorm && nextNorm === lastNorm) return;

    callbacksRef.current.onTranscript(t);
    lastCommittedRef.current = t;
  }, [normalizeForCompare]);

  const cleanupRecognition = useCallback(() => {
    clearSilenceTimer();
    clearStopFallback();
    clearForceIdle();
    clearNoSpeechHint();
    clearPendingInterimCommit();
    stopRequestedRef.current = false;
    lastInterimRef.current = '';
    hasContentRef.current = false;
    callbacksRef.current.onInterimTranscript?.('');
    
    try {
      recognitionRef.current?.abort();
    } catch {}
    recognitionRef.current = null;
  }, [clearSilenceTimer, clearStopFallback, clearForceIdle, clearNoSpeechHint, clearPendingInterimCommit]);

  const requestStop = useCallback((commitInterim = true) => {
    if (!recognitionRef.current) {
      setState('idle');
      return;
    }
    if (stopRequestedRef.current) return;

    stopRequestedRef.current = true;
    shouldRestartRef.current = false;
    clearSilenceTimer();
    clearStopFallback();
    clearForceIdle();
    clearNoSpeechHint();

    // IMPORTANT: On Android/Chrome with continuous=true, a final result often arrives
    // shortly AFTER we stop recognition. If we commit interim immediately here, it can
    // duplicate the final text ("hi hi"). So we defer committing interim briefly and
    // cancel it if a final result arrives.
    clearPendingInterimCommit();
    const pending = lastInterimRef.current.trim();
    callbacksRef.current.onInterimTranscript?.('');
    lastInterimRef.current = '';

    if (commitInterim && pending) {
      pendingInterimCommitRef.current = pending;
      pendingInterimCommitTimerRef.current = setTimeout(() => {
        const toCommit = pendingInterimCommitRef.current.trim();
        pendingInterimCommitRef.current = '';
        pendingInterimCommitTimerRef.current = null;
        if (toCommit) emitTranscript(toCommit);
      }, 500);
    }

    setState('stopping');

    try {
      recognitionRef.current.stop();
    } catch {}

    // Force abort if browser doesn't respond
    stopFallbackTimerRef.current = setTimeout(() => {
      try {
        recognitionRef.current?.abort();
      } catch {}
    }, 500);

    // Ultimate fallback
    forceIdleTimerRef.current = setTimeout(() => {
      cleanupRecognition();
      setState('idle');
    }, 1500);
  }, [clearSilenceTimer, clearStopFallback, clearForceIdle, clearNoSpeechHint, clearPendingInterimCommit, emitTranscript, cleanupRecognition]);

  const stopListening = useCallback(() => {
    requestStop(true);
  }, [requestStop]);

  const startListening = useCallback(async () => {
    if (!isSupported) {
      setError('Voice input not supported on this browser');
      return;
    }
    if (stateRef.current !== 'idle') return;

    setError(null);
    stopRequestedRef.current = false;
    // shouldRestartRef will be set per-platform in createRecognition
    hasContentRef.current = false;
    lastInterimRef.current = '';
    restartCountRef.current = 0;
    noSpeechCountRef.current = 0;
    processedResultsRef.current = 0;
    lastCommittedRef.current = '';
    clearPendingInterimCommit();
    clearSilenceTimer();
    clearStopFallback();
    clearForceIdle();
    clearNoSpeechHint();

    // Preflight microphone permission (helps Android Chrome surface permission issues)
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (e: any) {
        const name = e?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setError('Microphone access denied. Please enable mic permissions.');
        } else if (name === 'NotFoundError') {
          setError('No microphone found on this device.');
        } else {
          setError('Could not access your microphone.');
        }
        setState('idle');
        return;
      }
    }
    
    const createRecognition = () => {
      try {
        // @ts-ignore - Standard API with webkit prefix fallback
        const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognitionAPI();
        
        // Detect browser/device for optimal settings
        const ua = navigator.userAgent.toLowerCase();
        const isIOS = /iphone|ipad|ipod/.test(ua);
        const isSafari = /safari/.test(ua) && !/chrome/.test(ua);
        const isAndroid = /android/.test(ua);
        
        // iOS Safari: use continuous=false with auto-restart (it stops after each phrase)
        // Android Chrome: use continuous=true, NO auto-restart (works natively)
        // Desktop: use continuous=true with limited restart for edge cases
        if (isIOS || isSafari) {
          recognition.continuous = false;
          recognition.interimResults = true;
          maxRestartsRef.current = 10;
          shouldRestartRef.current = true;
        } else if (isAndroid) {
          recognition.continuous = true;
          recognition.interimResults = true;
          maxRestartsRef.current = 0; // Disable auto-restart on Android
          shouldRestartRef.current = false;
        } else {
          recognition.continuous = true;
          recognition.interimResults = true;
          maxRestartsRef.current = 2;
          shouldRestartRef.current = true;
        }
        
        recognition.lang = language;
        recognition.maxAlternatives = 1;
        
        recognition.onstart = () => {
          setState('listening');
          restartCountRef.current = 0;

          // If we get no speech events within a few seconds, surface a helpful hint.
          clearNoSpeechHint();
          noSpeechHintTimerRef.current = setTimeout(() => {
            if (stateRef.current !== 'listening') return;
            if (hasContentRef.current) return;
            setError("I can't hear anything — check mic permission and try again.");
          }, 4000);
        };
        
        recognition.onend = () => {
          // Auto-restart if we haven't requested stop and haven't exceeded restarts
          // This is especially important for iOS Safari which stops after each phrase
          if (shouldRestartRef.current && 
              !stopRequestedRef.current && 
              stateRef.current === 'listening' &&
              restartCountRef.current < maxRestartsRef.current) {
            restartCountRef.current++;
            // Small delay before restart to prevent rapid cycling
            setTimeout(() => {
              if (shouldRestartRef.current && !stopRequestedRef.current) {
                try {
                  recognition.start();
                  return;
                } catch (e) {
                  // Fall through to cleanup
                }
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
          
          // Handle specific errors
          switch (errorType) {
            case 'not-allowed':
            case 'permission-denied':
              setError('Microphone access denied. Please allow microphone access.');
              shouldRestartRef.current = false;
              break;
            case 'no-speech':
              // No speech detected - surface a hint after a couple occurrences
              noSpeechCountRef.current += 1;
              if (!hasContentRef.current && noSpeechCountRef.current >= 2) {
                setError("I can't hear anything — check mic permission and try again.");
              }
              return;
            case 'audio-capture':
              setError('No microphone found. Please check your device.');
              shouldRestartRef.current = false;
              break;
            case 'network':
              // Some browsers require network for speech recognition
              setError('Network error. Please check your connection.');
              shouldRestartRef.current = false;
              break;
            case 'aborted':
              // User or programmatic abort - normal, don't show error
              return;
            case 'service-not-allowed':
              setError('Speech service not available. Please try again.');
              shouldRestartRef.current = false;
              break;
            default:
              // Unknown error - attempt restart
              if (restartCountRef.current < maxRestartsRef.current) {
                return; // Let onend handle restart
              }
              setError(`Voice input error: ${errorType || 'unknown'}`);
              shouldRestartRef.current = false;
          }
        };
        
        recognition.onresult = (event: any) => {
          // Some browsers (notably Android Chrome) can deliver a final result shortly
          // AFTER stop() is called. We still want to consume that final result.
          if (stateRef.current === 'idle') return;

          const isStoppingPhase = stopRequestedRef.current || stateRef.current === 'stopping';

          if (!isStoppingPhase) {
            clearSilenceTimer();
            clearNoSpeechHint();
            noSpeechCountRef.current = 0;
            // Clear any previous error once we receive results
            setError((prev) => (prev ? null : prev));
          }
          
          let finalText = '';
          let interimText = '';
          
          // Only process results we haven't committed yet
          // This prevents duplication with continuous=true
          for (let i = processedResultsRef.current; i < event.results.length; i++) {
            const result = event.results[i];
            const transcript = result[0].transcript;
            
            if (result.isFinal) {
              finalText += transcript + ' ';
              // Mark this result as processed so we don't commit it again
              processedResultsRef.current = i + 1;
            } else {
              interimText += transcript;
            }
          }
          
          if (finalText.trim() || interimText.trim()) {
            hasContentRef.current = true;
          }
          
          if (finalText.trim()) {
            // If we were about to commit interim due to stop(), cancel it:
            // the final result is the authoritative text.
            clearPendingInterimCommit();
            emitTranscript(finalText.trim());
          }
          
          if (!isStoppingPhase) {
            lastInterimRef.current = interimText;
            callbacksRef.current.onInterimTranscript?.(interimText || '');
          } else {
            lastInterimRef.current = '';
            callbacksRef.current.onInterimTranscript?.('');
          }
          
          if (isStoppingPhase) return;

          // Dynamic timeout based on content - longer on mobile for better accuracy
          const combined = (finalText + interimText).trim();
          let dynamicTimeout: number;
          
          if (SENTENCE_END_PATTERN.test(combined)) {
            // Sentence ended, wait a bit longer to catch any continuation
            dynamicTimeout = 800;
          } else if (!hasContentRef.current) {
            // Waiting for first speech
            dynamicTimeout = 3000;
          } else if (combined.length > 100) {
            // Long dictation, use configured timeout
            dynamicTimeout = silenceTimeout;
          } else {
            // Normal speech, use slightly longer timeout for accuracy
            dynamicTimeout = Math.max(1200, silenceTimeout);
          }
          
          silenceTimerRef.current = setTimeout(() => {
            if (!recognitionRef.current) return;
            if (stopRequestedRef.current) return;
            if (stateRef.current !== 'listening') return;
            requestStop(true);
          }, dynamicTimeout);
        };
        
        // iOS Safari specific: handle audiostart/audioend for better reliability
        recognition.onaudiostart = () => {
          // Audio capture started successfully
        };
        
        recognition.onsoundstart = () => {
          // Sound detected - good sign
          clearNoSpeechHint();
        };
        
        recognition.onspeechstart = () => {
          // Speech detected - user is talking
          hasContentRef.current = true;
          clearNoSpeechHint();
        };
        
        recognitionRef.current = recognition;
        recognition.start();
      } catch (err: any) {
        setError('Failed to start voice input. Please try again.');
        setState('idle');
      }
    };
    
    createRecognition();
  }, [isSupported, language, silenceTimeout, clearSilenceTimer, clearStopFallback, clearForceIdle, clearNoSpeechHint, requestStop, cleanupRecognition]);

  const toggleListening = useCallback(() => {
    if (stateRef.current !== 'idle') {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      shouldRestartRef.current = false;
      stopRequestedRef.current = true;
      cleanupRecognition();
    };
  }, [cleanupRecognition]);

  const isListening = state !== 'idle';
  const isStopping = state === 'stopping';

  return {
    isListening,
    isStopping,
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening,
    mode: isListening ? 'native' : null,
  };
}
