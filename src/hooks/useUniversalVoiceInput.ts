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

// Android/Chrome can sometimes emit overlapping "final" segments (e.g. "hey" then "hey what's"),
// which causes duplication when the UI appends. These helpers merge overlaps and compute a safer delta.
const normalizeWhitespace = (s: string) => s.replace(/\s+/g, ' ').trim();

const cleanToken = (t: string) =>
  t
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/[.,!?。？！]+$/g, '')
    .toLowerCase();

const isTokenSuffix = (full: string, maybeSuffix: string) => {
  const fullTokens = normalizeWhitespace(full).split(/\s+/).filter(Boolean);
  const suffixTokens = normalizeWhitespace(maybeSuffix).split(/\s+/).filter(Boolean);
  if (suffixTokens.length === 0) return true;
  if (suffixTokens.length > fullTokens.length) return false;
  const start = fullTokens.length - suffixTokens.length;
  for (let i = 0; i < suffixTokens.length; i++) {
    if (cleanToken(fullTokens[start + i]) !== cleanToken(suffixTokens[i])) return false;
  }
  return true;
};

const mergeTranscriptParts = (parts: string[]) => {
  let acc = '';
  for (const raw of parts) {
    const part = normalizeWhitespace(raw);
    if (!part) continue;
    if (!acc) {
      acc = part;
      continue;
    }

    // If one contains the other, keep the longer (handles "hey" -> "hey what's")
    if (part.startsWith(acc)) {
      acc = part;
      continue;
    }
    if (acc.startsWith(part)) {
      continue;
    }

    // Token overlap join (handles "going" + "going on")
    const aTokens = acc.split(/\s+/).filter(Boolean);
    const bTokens = part.split(/\s+/).filter(Boolean);
    const maxK = Math.min(aTokens.length, bTokens.length);
    let kFound = 0;
    for (let k = maxK; k >= 1; k--) {
      const aSuffix = aTokens.slice(-k).map(cleanToken).join(' ');
      const bPrefix = bTokens.slice(0, k).map(cleanToken).join(' ');
      if (aSuffix && aSuffix === bPrefix) {
        kFound = k;
        break;
      }
    }
    if (kFound > 0) {
      acc = normalizeWhitespace(`${acc} ${bTokens.slice(kFound).join(' ')}`);
    } else {
      acc = normalizeWhitespace(`${acc} ${part}`);
    }
  }
  return acc;
};

const computeDelta = (prev: string, next: string) => {
  const prevN = normalizeWhitespace(prev);
  const nextN = normalizeWhitespace(next);
  if (!nextN || nextN === prevN) return '';
  if (!prevN) return nextN;

  if (nextN.startsWith(prevN)) {
    return normalizeWhitespace(nextN.slice(prevN.length));
  }

  // Token-based longest common prefix (more tolerant to minor spacing/punctuation changes)
  const p = prevN.split(/\s+/).filter(Boolean);
  const n = nextN.split(/\s+/).filter(Boolean);
  let i = 0;
  while (i < p.length && i < n.length && cleanToken(p[i]) === cleanToken(n[i])) i++;
  if (i === 0) return ''; // treat as rewrite; don't emit anything extra (prevents dup)
  return n.slice(i).join(' ');
};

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
  const lastFinalRef = useRef(''); // Track last emitted final to prevent duplicates
  const hasContentRef = useRef(false);
  const restartCountRef = useRef(0);
  const maxRestartsRef = useRef(3);
  const shouldRestartRef = useRef(false);
  const noSpeechCountRef = useRef(0);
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

  const commitPendingInterim = useCallback(() => {
    const pending = normalizeWhitespace(lastInterimRef.current);
    if (pending) {
      // Don't commit interim if it's already included in the final transcript we emitted.
      const finalSoFar = normalizeWhitespace(lastFinalRef.current);
      if (!finalSoFar || !isTokenSuffix(finalSoFar, pending)) {
        callbacksRef.current.onTranscript(pending);
      }
      lastInterimRef.current = '';
    }
    callbacksRef.current.onInterimTranscript?.('');
  }, []);

  const cleanupRecognition = useCallback(() => {
    clearSilenceTimer();
    clearStopFallback();
    clearForceIdle();
    clearNoSpeechHint();
    stopRequestedRef.current = false;
    lastInterimRef.current = '';
    lastFinalRef.current = ''; // Reset final tracking
    hasContentRef.current = false;
    callbacksRef.current.onInterimTranscript?.('');
    
    try {
      recognitionRef.current?.abort();
    } catch {}
    recognitionRef.current = null;
  }, [clearSilenceTimer, clearStopFallback, clearForceIdle, clearNoSpeechHint]);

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

    if (commitInterim) {
      commitPendingInterim();
    } else {
      callbacksRef.current.onInterimTranscript?.('');
      lastInterimRef.current = '';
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
  }, [clearSilenceTimer, clearStopFallback, clearForceIdle, clearNoSpeechHint, commitPendingInterim, cleanupRecognition]);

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
    shouldRestartRef.current = true;
    hasContentRef.current = false;
    lastInterimRef.current = '';
    lastFinalRef.current = '';
    restartCountRef.current = 0;
    noSpeechCountRef.current = 0;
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
        const isAndroid = /android/.test(ua);
        // Safari detection, explicitly excluding Android (some Android UAs include 'safari')
        const isSafari = !isIOS && !isAndroid && /safari/.test(ua) && !/(chrome|crios|edg|opr)/.test(ua);
        
        // iOS Safari works better with continuous=false and manual restart
        // Android Chrome and other browsers work better with continuous=true and NO restarts
        if (isIOS || isSafari) {
          recognition.continuous = false;
          recognition.interimResults = true;
          maxRestartsRef.current = 10; // Allow more restarts for iOS
        } else {
          recognition.continuous = true;
          recognition.interimResults = true;
          // Non-iOS browsers generally handle continuous mode well; avoid restart loops.
          maxRestartsRef.current = 0;
        }
        
        recognition.lang = language;
        recognition.maxAlternatives = 1;
        
        recognition.onstart = () => {
          setState('listening');
          // Only reset restart count for iOS which needs restarts
          if (isIOS || isSafari) {
            restartCountRef.current = 0;
          }

          // If we get no speech events within a few seconds, surface a helpful hint.
          clearNoSpeechHint();
          noSpeechHintTimerRef.current = setTimeout(() => {
            if (stateRef.current !== 'listening') return;
            if (hasContentRef.current) return;
            setError("I can't hear anything — check mic permission and try again.");
          }, 4000);
        };
        
        recognition.onend = () => {
          // Auto-restart ONLY for iOS Safari which stops after each phrase
          // Android and other browsers handle continuous mode properly
          const shouldAutoRestart = (isIOS || isSafari) && 
              shouldRestartRef.current && 
              !stopRequestedRef.current && 
              stateRef.current === 'listening' &&
              restartCountRef.current < maxRestartsRef.current;
              
          if (shouldAutoRestart) {
            restartCountRef.current++;
            // Small delay before restart to prevent rapid cycling
            setTimeout(() => {
              if (shouldRestartRef.current && !stopRequestedRef.current) {
                try {
                  // New recognition session: reset per-session transcript trackers so we don't
                  // compare against a previous session's event.results (which can reset).
                  lastFinalRef.current = '';
                  lastInterimRef.current = '';
                  callbacksRef.current.onInterimTranscript?.('');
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
          if (stopRequestedRef.current || stateRef.current !== 'listening') return;

          clearSilenceTimer();
          clearNoSpeechHint();
          noSpeechCountRef.current = 0;
          // Clear any previous error once we receive results
          setError((prev) => (prev ? null : prev));
          
          const finalParts: string[] = [];
          const interimParts: string[] = [];
          
          // Process ALL results; some browsers emit overlapping finals ("hey" then "hey what's").
          // We'll merge overlaps before computing a delta.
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
            hasContentRef.current = true;
          }
          
          // Emit ONLY the newly-added portion of the final transcript.
          // Chrome often provides the full transcript-so-far each time; MessageInput appends,
          // so emitting the delta prevents "hey hey hey what's..." style duplication.
          const trimmedFinal = mergedFinal;
          const prevFinal = lastFinalRef.current;
          if (trimmedFinal && normalizeWhitespace(trimmedFinal) !== normalizeWhitespace(prevFinal)) {
            const delta = computeDelta(prevFinal, trimmedFinal);
            lastFinalRef.current = trimmedFinal;
            if (delta) callbacksRef.current.onTranscript(delta);
          }

          lastInterimRef.current = mergedInterim;
          callbacksRef.current.onInterimTranscript?.(mergedInterim || '');
          
          // Dynamic timeout based on content
          const combined = normalizeWhitespace(`${mergedFinal} ${mergedInterim}`);
          let dynamicTimeout: number;
          
          if (SENTENCE_END_PATTERN.test(combined)) {
            dynamicTimeout = 500;
          } else if (!hasContentRef.current) {
            dynamicTimeout = 2500;
          } else if (combined.length > 100) {
            dynamicTimeout = silenceTimeout;
          } else {
            dynamicTimeout = Math.max(800, silenceTimeout * 0.8);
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
