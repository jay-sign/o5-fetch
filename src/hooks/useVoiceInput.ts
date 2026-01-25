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
 * INSTANT RESPONSE voice input hook.
 * 
 * Key optimizations:
 * - Immediate UI feedback via synchronous state updates
 * - Minimal timer delays for snappy feel
 * - Single source of truth for text accumulation
 * - Cross-browser compatible (Chrome, Safari, Edge, Firefox)
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 2000,
  smartStop = true,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [state, setState] = useState<ListeningState>('idle');
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forceIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentenceEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef<ListeningState>('idle');
  
  // Text accumulation - single source of truth
  const accumulatedFinalRef = useRef('');
  const currentInterimRef = useRef('');
  const committedRef = useRef(false);
  
  // Stable callback refs
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);

  // Sync state ref and notify listener changes
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const clearAllTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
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
   * Commit accumulated text as final transcript.
   */
  const commitText = useCallback(() => {
    const text = (accumulatedFinalRef.current + ' ' + currentInterimRef.current).trim();
    
    if (text && !committedRef.current) {
      committedRef.current = true;
      callbacksRef.current.onTranscript(text);
    }
    
    accumulatedFinalRef.current = '';
    currentInterimRef.current = '';
    callbacksRef.current.onInterimTranscript?.('');
  }, []);

  /**
   * Clean shutdown - commits text and resets state
   */
  const cleanup = useCallback(() => {
    clearAllTimers();
    commitText();
    setState('idle');
    callbacksRef.current.onListeningChange?.(false);
    recognitionRef.current = null;
  }, [clearAllTimers, commitText]);

  /**
   * Force immediate stop with instant feedback
   */
  const stopListening = useCallback(() => {
    if (stateRef.current === 'idle') return;
    
    // INSTANT visual feedback
    setState('stopping');
    callbacksRef.current.onListeningChange?.(false);
    clearAllTimers();
    
    const recognition = recognitionRef.current;
    if (!recognition) {
      commitText();
      setState('idle');
      return;
    }

    try {
      recognition.stop();
    } catch {
      // Already stopped
    }

    // Quick force reset if browser hangs
    forceIdleTimerRef.current = setTimeout(() => {
      try { recognitionRef.current?.abort(); } catch {}
      cleanup();
    }, 400); // Fast fallback
  }, [clearAllTimers, commitText, cleanup]);

  /**
   * Start listening with instant response
   */
  const startListening = useCallback(() => {
    if (!isSupported) return;
    
    // Handle stuck states instantly
    if (stateRef.current !== 'idle') {
      clearAllTimers();
      try { recognitionRef.current?.abort(); } catch {}
      recognitionRef.current = null;
      accumulatedFinalRef.current = '';
      currentInterimRef.current = '';
      committedRef.current = false;
      setState('idle');
      // Immediate retry
      requestAnimationFrame(() => {
        if (stateRef.current === 'idle') startListening();
      });
      return;
    }

    setError(null);
    accumulatedFinalRef.current = '';
    currentInterimRef.current = '';
    committedRef.current = false;
    
    // INSTANT visual feedback - don't wait for onstart
    setState('listening');
    callbacksRef.current.onListeningChange?.(true);
    
    try {
      // @ts-ignore
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognitionAPI();
      
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      recognition.maxAlternatives = 1;
      
      recognition.onstart = () => {
        // Already set state above for instant feedback
        console.log('[Voice] Started');
      };
      
      recognition.onend = () => {
        console.log('[Voice] Ended');
        cleanup();
      };
      
      recognition.onerror = (e: any) => {
        console.log('[Voice] Error:', e.error);
        clearAllTimers();
        
        if (e.error !== 'aborted' && e.error !== 'no-speech') {
          commitText();
          if (e.error === 'not-allowed') {
            setError('Microphone access denied');
          } else {
            setError(e.error);
          }
        }
        
        cleanup();
      };
      
      recognition.onresult = (event: any) => {
        if (stateRef.current !== 'listening') return;

        // Clear timers on speech
        clearAllTimers();
        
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
        
        // Update refs
        if (sessionFinal.trim()) {
          accumulatedFinalRef.current = sessionFinal.trim();
          committedRef.current = false;
        }
        currentInterimRef.current = sessionInterim;
        
        // Show interim immediately
        callbacksRef.current.onInterimTranscript?.(sessionInterim);
        
        // Smart stop on sentence end
        if (smartStop && sessionFinal && endsWithSentence(sessionFinal)) {
          sentenceEndTimerRef.current = setTimeout(() => {
            if (stateRef.current === 'listening') stopListening();
          }, 500);
          return;
        }
        
        // Silence timer
        silenceTimerRef.current = setTimeout(() => {
          if (stateRef.current === 'listening') stopListening();
        }, silenceTimeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setError('Failed to start voice input');
      cleanup();
    }
  }, [isSupported, language, silenceTimeout, smartStop, clearAllTimers, cleanup, commitText, stopListening]);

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
      clearAllTimers();
      try { recognitionRef.current?.abort(); } catch {}
      recognitionRef.current = null;
    };
  }, [clearAllTimers]);

  return {
    isListening: state !== 'idle',
    isStopping: state === 'stopping',
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening,
  };
}
