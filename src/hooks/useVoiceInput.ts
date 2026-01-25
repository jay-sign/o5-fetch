import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  language?: string;
  /** Base silence timeout in ms (used mid-sentence) */
  silenceTimeout?: number;
  /** Faster timeout after sentence-ending punctuation */
  sentenceEndTimeout?: number;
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

// Detect if text ends with sentence-ending punctuation
const SENTENCE_END_REGEX = /[.?!。？！]\s*$/;
const isSentenceEnd = (text: string) => SENTENCE_END_REGEX.test(text.trim());

/**
 * Rock-solid voice input with smart auto-stop.
 * - Faster stop after sentence-ending punctuation
 * - Adaptive silence detection
 * - Proper state sync to prevent UI/mic mismatch
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 1500,
  sentenceEndTimeout = 500,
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
  const lastTranscriptRef = useRef('');
  
  // Keep callbacks fresh
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);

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

  const requestStop = useCallback(() => {
    // If we're already stopping/idle, do nothing.
    if (!recognitionRef.current) {
      setState('idle');
      return;
    }
    if (stopRequestedRef.current) return;

    stopRequestedRef.current = true;
    clearSilenceTimer();
    clearStopFallback();
    clearForceIdle();

    // Immediately clear interim UI so we don't keep "typing weirdly" after stop.
    callbacksRef.current.onInterimTranscript?.('');

    // Keep UI in a listening-like state until we truly end (prevents mismatch).
    setState('stopping');

    try {
      recognitionRef.current.stop();
    } catch {
      // ignore
    }

    // Some browsers can keep running longer than expected; force abort if it doesn't end quickly.
    stopFallbackTimerRef.current = setTimeout(() => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    }, 750);

    // Absolute last resort: ensure UI + refs don't get stuck in "stopping".
    forceIdleTimerRef.current = setTimeout(() => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      stopRequestedRef.current = false;
      callbacksRef.current.onInterimTranscript?.('');
      setState('idle');
    }, 2000);
  }, [clearSilenceTimer, clearStopFallback, clearForceIdle]);

  const stopListening = useCallback(() => {
    requestStop();
  }, [requestStop]);

  const startListening = useCallback(() => {
    if (!isSupported) return;
    if (stateRef.current !== 'idle') return;

    setError(null);
    stopRequestedRef.current = false;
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
      
      recognition.onstart = () => {
        setState('listening');
      };
      
      recognition.onend = () => {
        clearSilenceTimer();
        clearStopFallback();
        clearForceIdle();
        stopRequestedRef.current = false;

        // Ensure interim is cleared on end.
        callbacksRef.current.onInterimTranscript?.('');

        setState('idle');
        recognitionRef.current = null;
      };
      
      recognition.onerror = (e: any) => {
        clearSilenceTimer();
        clearStopFallback();
        clearForceIdle();
        stopRequestedRef.current = false;
        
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
        
        // Process only new results to avoid duplication.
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
        
        // Commit final text immediately
        if (finalText.trim()) {
          lastTranscriptRef.current = finalText.trim();
          callbacksRef.current.onTranscript(finalText.trim());
        }
        
        // Update interim display
        callbacksRef.current.onInterimTranscript?.(interimText || '');
        
        // Smart silence timeout:
        // - Use fast timeout if we just got a sentence-ending final result
        // - Use normal timeout otherwise
        const lastText = finalText.trim() || interimText.trim() || lastTranscriptRef.current;
        const useQuickStop = finalText.trim() && isSentenceEnd(lastText);
        const timeout = useQuickStop ? sentenceEndTimeout : silenceTimeout;
        
        silenceTimerRef.current = setTimeout(() => {
          if (!recognitionRef.current) return;
          if (stopRequestedRef.current) return;
          if (stateRef.current !== 'listening') return;
          requestStop();
        }, timeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setError('Failed to start voice input');
      setState('idle');
    }
  }, [isSupported, language, silenceTimeout, sentenceEndTimeout, clearSilenceTimer, clearStopFallback, clearForceIdle, requestStop]);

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
