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
  silenceTimeout = 1000, // Ultra-fast response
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
  const pendingInterimRef = useRef(''); // Track interim text to commit on end
  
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
    // Already idle, nothing to do
    if (stateRef.current === 'idle') {
      return;
    }
    
    // Already stopping, don't double-stop
    if (stopRequestedRef.current) {
      return;
    }

    stopRequestedRef.current = true;
    clearAllTimers();
    callbacksRef.current.onInterimTranscript?.('');
    setState('stopping');

    const recognition = recognitionRef.current;
    if (!recognition) {
      // No recognition object, just reset state
      stopRequestedRef.current = false;
      setState('idle');
      return;
    }

    try {
      recognition.stop();
    } catch {
      // ignore - might already be stopped
    }

    // Fallback: abort if stop doesn't trigger onend quickly
    stopFallbackTimerRef.current = setTimeout(() => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    }, 300); // Faster fallback

    // Force reset if nothing works
    forceIdleTimerRef.current = setTimeout(() => {
      console.log('[Voice] Force reset to idle');
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      stopRequestedRef.current = false;
      callbacksRef.current.onInterimTranscript?.('');
      setState('idle');
    }, 800); // Faster force reset
  }, [clearAllTimers]);

  const stopListening = useCallback(() => {
    requestStop();
  }, [requestStop]);

  const startListening = useCallback(() => {
    if (!isSupported) return;
    
    // Only start if truly idle
    if (stateRef.current !== 'idle') {
      console.log('[Voice] Cannot start - state is:', stateRef.current);
      // If stuck in stopping, force reset
      if (stateRef.current === 'stopping') {
        console.log('[Voice] Forcing reset from stopping state');
        clearAllTimers();
        try {
          recognitionRef.current?.abort();
        } catch {}
        recognitionRef.current = null;
        stopRequestedRef.current = false;
        setState('idle');
        // Retry start after a tick
        setTimeout(() => {
          if (stateRef.current === 'idle') {
            startListening();
          }
        }, 50);
      }
      return;
    }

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
        console.log('[Voice] Recognition started');
        setState('listening');
      };
      
      recognition.onend = () => {
        console.log('[Voice] Recognition ended, pending interim:', pendingInterimRef.current);
        clearAllTimers();
        
        // Commit any pending interim text as final before ending
        if (pendingInterimRef.current.trim()) {
          console.log('[Voice] Committing pending interim text:', pendingInterimRef.current);
          callbacksRef.current.onTranscript(pendingInterimRef.current.trim());
        }
        pendingInterimRef.current = '';
        
        stopRequestedRef.current = false;
        callbacksRef.current.onInterimTranscript?.('');
        setState('idle');
        recognitionRef.current = null;
      };
      
      recognition.onerror = (e: any) => {
        console.log('[Voice] Recognition error:', e.error);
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
          pendingInterimRef.current = ''; // Clear pending since we got final
          callbacksRef.current.onTranscript(finalText.trim());
          
          // Smart stop: if sentence ends, stop quickly
          if (smartStop && endsWithSentence(finalText)) {
            sentenceEndTimerRef.current = setTimeout(() => {
              if (stateRef.current === 'listening' && !stopRequestedRef.current) {
                requestStop();
              }
            }, 400); // Faster response after sentence ends
          }
        }
        
        // Track interim text so we can commit it if recognition ends abruptly
        pendingInterimRef.current = interimText;
        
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
