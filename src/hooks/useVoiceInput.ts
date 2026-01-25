import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  language?: string;
  silenceTimeout?: number;
}

interface UseVoiceInputReturn {
  isListening: boolean;
  /** True while we are stopping and waiting for the recognizer to fully end */
  isStopping: boolean;
  isSupported: boolean;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
}

type ListeningState = 'idle' | 'listening' | 'stopping';

// Sentence-ending punctuation patterns (English + CJK)
const SENTENCE_END_PATTERN = /[.!?。？！][\s]*$/;
const QUESTION_PATTERN = /\?[\s]*$/;

/**
 * Production-grade voice input with smart auto-stop.
 * Features:
 * - Dynamic silence timeout based on content type
 * - Fast stop after sentence-ending punctuation
 * - Commits pending interim text on manual stop
 * - Robust state synchronization
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 1200,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [state, setState] = useState<ListeningState>('idle');
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forceIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopRequestedRef = useRef(false);
  const stateRef = useRef<ListeningState>('idle');
  const prevIsListeningRef = useRef(false);
  
  // Content tracking for smarter auto-stop
  const hasContentRef = useRef(false);
  const lastInterimRef = useRef('');
  const speechStartTimeRef = useRef<number>(0);
  
  // Keep callbacks fresh without triggering re-renders
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);

  // Sync state ref and notify listener
  useEffect(() => {
    stateRef.current = state;
    const nextIsListening = state !== 'idle';
    if (prevIsListeningRef.current !== nextIsListening) {
      prevIsListeningRef.current = nextIsListening;
      callbacksRef.current.onListeningChange?.(nextIsListening);
    }
  }, [state]);
  
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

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

  /**
   * Commit any pending interim text before stopping.
   * This ensures nothing gets lost on manual stop or auto-stop.
   */
  const commitPendingInterim = useCallback(() => {
    const pending = lastInterimRef.current.trim();
    if (pending) {
      callbacksRef.current.onTranscript(pending);
      lastInterimRef.current = '';
    }
    callbacksRef.current.onInterimTranscript?.('');
  }, []);

  const requestStop = useCallback((commitInterim = true) => {
    if (!recognitionRef.current) {
      setState('idle');
      return;
    }
    if (stopRequestedRef.current) return;

    stopRequestedRef.current = true;
    clearSilenceTimer();
    clearStopFallback();
    clearForceIdle();

    // Commit pending interim text if requested (e.g., on auto-stop)
    if (commitInterim) {
      commitPendingInterim();
    } else {
      // Just clear interim without committing (manual stop mid-word)
      callbacksRef.current.onInterimTranscript?.('');
      lastInterimRef.current = '';
    }

    setState('stopping');

    try {
      recognitionRef.current.stop();
    } catch {
      // ignore
    }

    // Force abort if browser doesn't respond quickly
    stopFallbackTimerRef.current = setTimeout(() => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    }, 500);

    // Ultimate fallback: force idle state
    forceIdleTimerRef.current = setTimeout(() => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      stopRequestedRef.current = false;
      lastInterimRef.current = '';
      callbacksRef.current.onInterimTranscript?.('');
      setState('idle');
    }, 1500);
  }, [clearSilenceTimer, clearStopFallback, clearForceIdle, commitPendingInterim]);

  const stopListening = useCallback(() => {
    // On manual stop, commit any pending interim text
    requestStop(true);
  }, [requestStop]);

  const startListening = useCallback(() => {
    if (!isSupported) return;
    if (stateRef.current !== 'idle') return;

    setError(null);
    stopRequestedRef.current = false;
    hasContentRef.current = false;
    lastInterimRef.current = '';
    speechStartTimeRef.current = Date.now();
    clearSilenceTimer();
    clearStopFallback();
    clearForceIdle();
    
    try {
      // @ts-ignore
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognitionAPI();
      
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      // Increase max alternatives for better accuracy
      recognition.maxAlternatives = 1;
      
      recognition.onstart = () => {
        setState('listening');
        speechStartTimeRef.current = Date.now();
      };
      
      recognition.onend = () => {
        clearSilenceTimer();
        clearStopFallback();
        clearForceIdle();
        stopRequestedRef.current = false;
        lastInterimRef.current = '';
        callbacksRef.current.onInterimTranscript?.('');
        setState('idle');
        recognitionRef.current = null;
      };
      
      recognition.onerror = (e: any) => {
        clearSilenceTimer();
        clearStopFallback();
        clearForceIdle();
        stopRequestedRef.current = false;
        lastInterimRef.current = '';
        
        if (e.error === 'not-allowed') {
          setError('Microphone access denied');
        } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
          setError(e.error);
        }

        callbacksRef.current.onInterimTranscript?.('');
        setState('idle');
        recognitionRef.current = null;
      };
      
      recognition.onresult = (event: any) => {
        if (stopRequestedRef.current || stateRef.current !== 'listening') return;

        clearSilenceTimer();
        
        let finalText = '';
        let interimText = '';
        
        // Process only new results to avoid duplication
        const startIndex = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
        for (let i = startIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          
          if (result.isFinal) {
            finalText += transcript + ' ';
          } else {
            interimText += transcript;
          }
        }
        
        // Track content for dynamic timeout
        if (finalText.trim() || interimText.trim()) {
          hasContentRef.current = true;
        }
        
        // Commit final text immediately
        if (finalText.trim()) {
          callbacksRef.current.onTranscript(finalText.trim());
        }
        
        // Update interim display and track for potential commit
        lastInterimRef.current = interimText;
        callbacksRef.current.onInterimTranscript?.(interimText || '');
        
        // Calculate dynamic timeout based on content analysis
        const combined = (finalText + interimText).trim();
        let dynamicTimeout: number;
        
        if (SENTENCE_END_PATTERN.test(combined)) {
          // Fast stop after clear sentence ending
          dynamicTimeout = 500;
        } else if (QUESTION_PATTERN.test(combined)) {
          // Slightly longer for questions (user might add more)
          dynamicTimeout = 600;
        } else if (!hasContentRef.current) {
          // Longer timeout when waiting for first speech
          dynamicTimeout = 2500;
        } else if (combined.length > 100) {
          // Longer content = user is dictating, use normal timeout
          dynamicTimeout = silenceTimeout;
        } else {
          // Short content, use slightly shorter timeout
          dynamicTimeout = Math.max(800, silenceTimeout * 0.8);
        }
        
        // Set silence timer with calculated timeout
        silenceTimerRef.current = setTimeout(() => {
          if (!recognitionRef.current) return;
          if (stopRequestedRef.current) return;
          if (stateRef.current !== 'listening') return;
          
          // Auto-stop commits pending interim
          requestStop(true);
        }, dynamicTimeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setError('Failed to start voice input');
      setState('idle');
    }
  }, [isSupported, language, silenceTimeout, clearSilenceTimer, clearStopFallback, clearForceIdle, requestStop]);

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
      clearSilenceTimer();
      clearStopFallback();
      clearForceIdle();

      stopRequestedRef.current = true;
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    };
  }, [clearSilenceTimer, clearStopFallback, clearForceIdle]);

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
  };
}
