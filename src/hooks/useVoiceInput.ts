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
  isSupported: boolean;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
}

/**
 * Rock-solid voice input with proper state sync.
 * Fixes: mic running after UI shows stopped, weird text duplication.
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 2000,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isStoppingRef = useRef(false);
  const accumulatedTextRef = useRef('');
  
  // Keep callbacks fresh
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);
  
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const clearTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const updateListeningState = useCallback((listening: boolean) => {
    setIsListening(listening);
    callbacksRef.current.onListeningChange?.(listening);
  }, []);

  const stopListening = useCallback(() => {
    if (isStoppingRef.current) return;
    isStoppingRef.current = true;
    
    clearTimer();
    
    // Commit any remaining interim text
    if (accumulatedTextRef.current) {
      callbacksRef.current.onTranscript(accumulatedTextRef.current.trim());
      accumulatedTextRef.current = '';
    }
    
    // Clear interim display
    callbacksRef.current.onInterimTranscript?.('');
    
    if (recognitionRef.current) {
      try { 
        recognitionRef.current.stop(); 
      } catch {
        // Already stopped
      }
      recognitionRef.current = null;
    }
    
    updateListeningState(false);
    isStoppingRef.current = false;
  }, [clearTimer, updateListeningState]);

  const startListening = useCallback(() => {
    if (!isSupported || isListening || isStoppingRef.current) return;
    
    setError(null);
    accumulatedTextRef.current = '';
    
    try {
      // @ts-ignore
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognitionAPI();
      
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      
      recognition.onstart = () => {
        updateListeningState(true);
      };
      
      recognition.onend = () => {
        clearTimer();
        
        // Commit any remaining text
        if (accumulatedTextRef.current) {
          callbacksRef.current.onTranscript(accumulatedTextRef.current.trim());
          accumulatedTextRef.current = '';
        }
        callbacksRef.current.onInterimTranscript?.('');
        
        updateListeningState(false);
        recognitionRef.current = null;
      };
      
      recognition.onerror = (e: any) => {
        clearTimer();
        
        if (e.error === 'not-allowed') {
          setError('Microphone access denied');
        } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
          setError(e.error);
        }
        
        accumulatedTextRef.current = '';
        callbacksRef.current.onInterimTranscript?.('');
        updateListeningState(false);
        recognitionRef.current = null;
      };
      
      recognition.onresult = (event: any) => {
        clearTimer();
        
        let finalText = '';
        let interimText = '';
        
        // Process all results
        for (let i = 0; i < event.results.length; i++) {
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
          callbacksRef.current.onTranscript(finalText.trim());
        }
        
        // Update interim display
        if (interimText) {
          callbacksRef.current.onInterimTranscript?.(interimText);
        } else {
          callbacksRef.current.onInterimTranscript?.('');
        }
        
        // Reset silence timer
        silenceTimerRef.current = setTimeout(() => {
          if (recognitionRef.current) {
            recognitionRef.current.stop();
          }
        }, silenceTimeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setError('Failed to start voice input');
      updateListeningState(false);
    }
  }, [isSupported, isListening, language, silenceTimeout, clearTimer, updateListeningState]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimer();
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
        recognitionRef.current = null;
      }
    };
  }, [clearTimer]);

  return {
    isListening,
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening,
  };
}
