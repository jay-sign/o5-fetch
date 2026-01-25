import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  language?: string;
  /** Time of silence before auto-stopping (ms) */
  silenceTimeout?: number;
  /** Auto-stop after detecting end of sentence */
  smartStop?: boolean;
}

interface UseVoiceInputReturn {
  isListening: boolean;
  isStopping: boolean;
  isSupported: boolean;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
}

type ListeningState = 'idle' | 'listening' | 'stopping';

// Detect if text ends with sentence-ending punctuation
function endsWithSentence(text: string): boolean {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) || /[.!?]["']$/.test(trimmed);
}

/**
 * Optimized voice input with fast response and smart auto-stop.
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 1000, // Faster auto-stop after silence
  smartStop = true,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [state, setState] = useState<ListeningState>('idle');
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forceIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentenceEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopRequestedRef = useRef(false);
  const stateRef = useRef<ListeningState>('idle');
  const prevIsListeningRef = useRef(false);
  const lastFinalTextRef = useRef('');
  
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

  const clearAllTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (stopFallbackTimerRef.current) {
      clearTimeout(stopFallbackTimerRef.current);
      stopFallbackTimerRef.current = null;
    }
    if (forceIdleTimerRef.current) {
      clearTimeout(forceIdleTimerRef.current);
      forceIdleTimerRef.current = null;
    }
    if (sentenceEndTimerRef.current) {
      clearTimeout(sentenceEndTimerRef.current);
      sentenceEndTimerRef.current = null;
    }
  }, []);

  const requestStop = useCallback(() => {
    if (!recognitionRef.current) {
      setState('idle');
      return;
    }
    if (stopRequestedRef.current) return;

    stopRequestedRef.current = true;
    clearAllTimers();
    callbacksRef.current.onInterimTranscript?.('');
    setState('stopping');

    try {
      recognitionRef.current.stop();
    } catch {
      // ignore
    }

    stopFallbackTimerRef.current = setTimeout(() => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    }, 500);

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
    }, 1500);
  }, [clearAllTimers]);

  const stopListening = useCallback(() => {
    requestStop();
  }, [requestStop]);

  const startListening = useCallback(() => {
    if (!isSupported) return;
    if (stateRef.current !== 'idle') return;

    setError(null);
    stopRequestedRef.current = false;
    lastFinalTextRef.current = '';
    clearAllTimers();
    
    try {
      // @ts-ignore
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognitionAPI();
      
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      recognition.maxAlternatives = 1;
      
      recognition.onstart = () => {
        setState('listening');
      };
      
      recognition.onend = () => {
        clearAllTimers();
        stopRequestedRef.current = false;
        callbacksRef.current.onInterimTranscript?.('');
        setState('idle');
        recognitionRef.current = null;
      };
      
      recognition.onerror = (e: any) => {
        clearAllTimers();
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

        // Clear silence timer on any speech
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        if (sentenceEndTimerRef.current) {
          clearTimeout(sentenceEndTimerRef.current);
          sentenceEndTimerRef.current = null;
        }
        
        let finalText = '';
        let interimText = '';
        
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
          lastFinalTextRef.current = finalText.trim();
          callbacksRef.current.onTranscript(finalText.trim());
          
          // Smart stop: if sentence ends, wait briefly then stop
          if (smartStop && endsWithSentence(finalText)) {
            sentenceEndTimerRef.current = setTimeout(() => {
              if (stateRef.current === 'listening' && !stopRequestedRef.current) {
                requestStop();
              }
            }, 400); // Faster stop after sentence ends
          }
        }
        
        // Update interim display immediately
        callbacksRef.current.onInterimTranscript?.(interimText || '');
        
        // Reset silence timer
        silenceTimerRef.current = setTimeout(() => {
          if (!recognitionRef.current) return;
          if (stopRequestedRef.current) return;
          if (stateRef.current !== 'listening') return;
          requestStop();
        }, silenceTimeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setError('Failed to start voice input');
      setState('idle');
    }
  }, [isSupported, language, silenceTimeout, smartStop, clearAllTimers, requestStop]);

  const toggleListening = useCallback(() => {
    if (stateRef.current !== 'idle') {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  useEffect(() => {
    return () => {
      clearAllTimers();
      stopRequestedRef.current = true;
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    };
  }, [clearAllTimers]);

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
