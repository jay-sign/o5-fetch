import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceInputOptions {
  /**
   * Called with the COMPLETE text when voice input ends.
   * This is the only time text is "committed" - no intermediate commits.
   */
  onComplete: (text: string) => void;
  
  /**
   * Called continuously with live transcription during speech.
   * Returns the full accumulated text (finals + current interim).
   */
  onLiveText?: (text: string) => void;
  
  language?: string;
  
  /** Silence duration before auto-stop (ms) */
  silenceTimeout?: number;
  
  /** Auto-stop after detecting sentence-ending punctuation */
  smartStop?: boolean;
}

interface UseVoiceInputReturn {
  /** Currently listening or stopping */
  isActive: boolean;
  
  /** In the process of stopping */
  isStopping: boolean;
  
  /** Browser supports SpeechRecognition */
  isSupported: boolean;
  
  /** Error message if any */
  error: string | null;
  
  /** Current live text (finals + interim) - read this for display */
  liveText: string;
  
  /** Start voice input */
  start: () => void;
  
  /** Stop voice input (commits text) */
  stop: () => void;
  
  /** Toggle start/stop */
  toggle: () => void;
}

type State = 'idle' | 'listening' | 'stopping';

/**
 * Detect sentence-ending punctuation
 */
function endsWithSentence(text: string): boolean {
  return /[.!?][\s"']*$/.test(text.trim());
}

/**
 * REDESIGNED voice input hook with single source of truth.
 * 
 * KEY PRINCIPLES:
 * 1. ONE source of truth: `liveText` state contains all text
 * 2. NO race conditions: Text is committed synchronously before clearing
 * 3. INSTANT feedback: State changes immediately on user action
 * 4. CLEAN separation: onComplete called once at end, onLiveText during
 */
export function useVoiceInput({
  onComplete,
  onLiveText,
  language = 'en-US',
  silenceTimeout = 2000,
  smartStop = true,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  // === STATE ===
  const [state, setState] = useState<State>('idle');
  const [error, setError] = useState<string | null>(null);
  const [liveText, setLiveText] = useState('');
  
  // === REFS ===
  const recognitionRef = useRef<any>(null);
  const stateRef = useRef<State>('idle');
  const liveTextRef = useRef('');
  
  // Timers
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const sentenceTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const forceStopTimerRef = useRef<ReturnType<typeof setTimeout>>();
  
  // Callbacks (stable refs to avoid stale closures)
  const callbacksRef = useRef({ onComplete, onLiveText });
  useEffect(() => {
    callbacksRef.current = { onComplete, onLiveText };
  }, [onComplete, onLiveText]);
  
  // Sync state ref
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  
  // Sync liveText ref
  useEffect(() => {
    liveTextRef.current = liveText;
  }, [liveText]);
  
  // === BROWSER SUPPORT ===
  // @ts-ignore - SpeechRecognition types
  const isSupported = typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  
  // === HELPERS ===
  const clearTimers = useCallback(() => {
    clearTimeout(silenceTimerRef.current);
    clearTimeout(sentenceTimerRef.current);
    clearTimeout(forceStopTimerRef.current);
  }, []);
  
  /**
   * Commit current text and reset - SYNCHRONOUS
   */
  const commitAndReset = useCallback(() => {
    const text = liveTextRef.current.trim();
    
    // Commit text FIRST (before any state changes)
    if (text) {
      callbacksRef.current.onComplete(text);
    }
    
    // Then reset
    setLiveText('');
    liveTextRef.current = '';
    callbacksRef.current.onLiveText?.('');
  }, []);
  
  /**
   * Full cleanup
   */
  const cleanup = useCallback(() => {
    clearTimers();
    recognitionRef.current = null;
    setState('idle');
  }, [clearTimers]);
  
  // === STOP ===
  const stop = useCallback(() => {
    if (stateRef.current === 'idle') return;
    
    // INSTANT visual feedback
    setState('stopping');
    clearTimers();
    
    const recognition = recognitionRef.current;
    if (!recognition) {
      commitAndReset();
      cleanup();
      return;
    }
    
    // Try graceful stop
    try {
      recognition.stop();
    } catch {
      // Already stopped
    }
    
    // Force cleanup if browser hangs (rare)
    forceStopTimerRef.current = setTimeout(() => {
      try { recognition.abort(); } catch {}
      commitAndReset();
      cleanup();
    }, 500);
  }, [clearTimers, commitAndReset, cleanup]);
  
  // === START ===
  const start = useCallback(() => {
    if (!isSupported) {
      setError('Voice input not supported');
      return;
    }
    
    // Handle stuck state - force reset
    if (stateRef.current !== 'idle') {
      clearTimers();
      try { recognitionRef.current?.abort(); } catch {}
      recognitionRef.current = null;
      setLiveText('');
      liveTextRef.current = '';
      setState('idle');
      
      // Retry after reset
      requestAnimationFrame(() => {
        if (stateRef.current === 'idle') start();
      });
      return;
    }
    
    // Reset state
    setError(null);
    setLiveText('');
    liveTextRef.current = '';
    
    // INSTANT visual feedback - before browser responds
    setState('listening');
    
    try {
      // @ts-ignore - Browser SpeechRecognition API
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      
      const recognition = new SpeechRecognitionAPI() as any;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      recognition.maxAlternatives = 1;
      
      // === EVENT HANDLERS ===
      
      recognition.onstart = () => {
        // State already set above for instant feedback
      };
      
      recognition.onend = () => {
        clearTimers();
        
        // Commit if we still have text (user didn't call stop)
        if (stateRef.current === 'listening') {
          commitAndReset();
        }
        
        cleanup();
      };
      
      recognition.onerror = (event: any) => {
        clearTimers();
        
        // Non-fatal errors
        if (event.error === 'aborted' || event.error === 'no-speech') {
          commitAndReset();
          cleanup();
          return;
        }
        
        // Fatal errors
        if (event.error === 'not-allowed') {
          setError('Microphone access denied');
        } else {
          setError(event.error);
        }
        
        commitAndReset();
        cleanup();
      };
      
      recognition.onresult = (event: any) => {
        if (stateRef.current !== 'listening') return;
        
        // Clear auto-stop timers (user is speaking)
        clearTimers();
        
        // Build complete text from all results
        let finalText = '';
        let interimText = '';
        
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          
          if (result.isFinal) {
            finalText += transcript;
          } else {
            interimText += transcript;
          }
        }
        
        // Combine: finals + current interim
        const fullText = (finalText + interimText).trim();
        
        // Update state ONCE
        setLiveText(fullText);
        liveTextRef.current = fullText;
        callbacksRef.current.onLiveText?.(fullText);
        
        // Smart stop: end after sentence
        if (smartStop && finalText && endsWithSentence(finalText)) {
          sentenceTimerRef.current = setTimeout(() => {
            if (stateRef.current === 'listening') stop();
          }, 400);
          return;
        }
        
        // Silence timeout
        silenceTimerRef.current = setTimeout(() => {
          if (stateRef.current === 'listening') stop();
        }, silenceTimeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
      
    } catch (err) {
      setError('Failed to start voice input');
      cleanup();
    }
  }, [isSupported, language, silenceTimeout, smartStop, clearTimers, commitAndReset, cleanup, stop]);
  
  // === TOGGLE ===
  const toggle = useCallback(() => {
    if (stateRef.current === 'idle') {
      start();
    } else {
      stop();
    }
  }, [start, stop]);
  
  // === CLEANUP ON UNMOUNT ===
  useEffect(() => {
    return () => {
      clearTimers();
      try { recognitionRef.current?.abort(); } catch {}
    };
  }, [clearTimers]);
  
  return {
    isActive: state !== 'idle',
    isStopping: state === 'stopping',
    isSupported,
    error,
    liveText,
    start,
    stop,
    toggle,
  };
}

// Re-export for backward compatibility
export type { UseVoiceInputOptions, UseVoiceInputReturn };
