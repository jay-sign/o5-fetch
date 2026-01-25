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
 * Robust voice input hook with NO FLICKER.
 * 
 * Key design:
 * - We never clear interim text until we've committed it as final
 * - The "commit then clear" pattern ensures no text disappears
 * - Works across Chrome, Safari, Edge, and mobile browsers
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 1500,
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
  
  // Track accumulated text to prevent flickering
  const accumulatedFinalRef = useRef('');
  const currentInterimRef = useRef('');
  const hasCommittedRef = useRef(false);
  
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

  /**
   * Commit all pending text (accumulated final + current interim) as final transcript.
   * This ensures nothing is lost when recognition ends.
   */
  const commitPendingText = useCallback(() => {
    // Combine any accumulated final text with current interim
    const textToCommit = (accumulatedFinalRef.current + ' ' + currentInterimRef.current).trim();
    
    if (textToCommit && !hasCommittedRef.current) {
      hasCommittedRef.current = true;
      callbacksRef.current.onTranscript(textToCommit);
    }
    
    // Clear after commit
    accumulatedFinalRef.current = '';
    currentInterimRef.current = '';
    callbacksRef.current.onInterimTranscript?.('');
  }, []);

  const requestStop = useCallback(() => {
    if (stateRef.current === 'idle') return;
    if (stopRequestedRef.current) return;

    stopRequestedRef.current = true;
    clearAllTimers();
    setState('stopping');

    const recognition = recognitionRef.current;
    if (!recognition) {
      // No recognition, commit any pending text then reset
      commitPendingText();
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
      } catch {}
    }, 500);

    // Force reset if nothing works
    forceIdleTimerRef.current = setTimeout(() => {
      console.log('[Voice] Force reset to idle');
      commitPendingText();
      try {
        recognitionRef.current?.abort();
      } catch {}
      recognitionRef.current = null;
      stopRequestedRef.current = false;
      setState('idle');
    }, 1200);
  }, [clearAllTimers, commitPendingText]);

  const stopListening = useCallback(() => {
    requestStop();
  }, [requestStop]);

  const startListening = useCallback(() => {
    if (!isSupported) return;
    
    // Handle stuck stopping state
    if (stateRef.current === 'stopping') {
      console.log('[Voice] Forcing reset from stopping state');
      clearAllTimers();
      try { recognitionRef.current?.abort(); } catch {}
      recognitionRef.current = null;
      stopRequestedRef.current = false;
      accumulatedFinalRef.current = '';
      currentInterimRef.current = '';
      hasCommittedRef.current = false;
      setState('idle');
      setTimeout(() => {
        if (stateRef.current === 'idle') startListening();
      }, 50);
      return;
    }
    
    if (stateRef.current !== 'idle') {
      console.log('[Voice] Cannot start - state is:', stateRef.current);
      return;
    }

    setError(null);
    stopRequestedRef.current = false;
    accumulatedFinalRef.current = '';
    currentInterimRef.current = '';
    hasCommittedRef.current = false;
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
        console.log('[Voice] Recognition ended');
        clearAllTimers();
        
        // CRITICAL: Commit any pending text BEFORE clearing interim display
        // This prevents the "flicker" where text disappears then reappears
        commitPendingText();
        
        stopRequestedRef.current = false;
        setState('idle');
        recognitionRef.current = null;
      };
      
      recognition.onerror = (e: any) => {
        console.log('[Voice] Recognition error:', e.error);
        clearAllTimers();
        
        // Still commit any text we have before erroring out
        if (e.error !== 'aborted' && e.error !== 'no-speech') {
          commitPendingText();
        }
        
        stopRequestedRef.current = false;
        
        if (e.error === 'not-allowed') {
          setError('Microphone access denied');
        } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
          setError(e.error);
        }

        setState('idle');
        recognitionRef.current = null;
      };
      
      recognition.onresult = (event: any) => {
        // Ignore results if we're stopping
        if (stopRequestedRef.current) return;
        if (stateRef.current !== 'listening') return;

        // Clear silence timer on any speech
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        if (sentenceEndTimerRef.current) {
          clearTimeout(sentenceEndTimerRef.current);
          sentenceEndTimerRef.current = null;
        }
        
        // Process all results from this event
        let sessionFinal = '';
        let sessionInterim = '';
        
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          
          if (result.isFinal) {
            sessionFinal += transcript + ' ';
          } else {
            sessionInterim += transcript;
          }
        }
        
        // Update accumulated final text
        if (sessionFinal.trim()) {
          accumulatedFinalRef.current = sessionFinal.trim();
          // Reset hasCommitted since we have new final text
          hasCommittedRef.current = false;
        }
        
        // Update current interim
        currentInterimRef.current = sessionInterim;
        
        // Calculate what to display as interim (accumulated + current interim)
        const displayInterim = sessionInterim;
        
        // Show interim text to user
        callbacksRef.current.onInterimTranscript?.(displayInterim);
        
        // Smart stop: if final text ends with sentence, stop quickly
        if (smartStop && sessionFinal && endsWithSentence(sessionFinal)) {
          sentenceEndTimerRef.current = setTimeout(() => {
            if (stateRef.current === 'listening' && !stopRequestedRef.current) {
              requestStop();
            }
          }, 600);
        }
        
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
  }, [isSupported, language, silenceTimeout, smartStop, clearAllTimers, requestStop, commitPendingText]);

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
      try { recognitionRef.current?.abort(); } catch {}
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
