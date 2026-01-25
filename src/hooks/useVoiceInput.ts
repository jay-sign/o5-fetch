import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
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
 * Fast, lag-free voice input using Web Speech API
 * Auto-stops intelligently when user finishes speaking
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  language = 'en-US',
  silenceTimeout = 2000,
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbacksRef = useRef({ onTranscript, onInterimTranscript });
  
  // Keep callbacks fresh without re-creating recognition
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript };
  }, [onTranscript, onInterimTranscript]);
  
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const clearTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    clearTimer();
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
    }
    setIsListening(false);
  }, [clearTimer]);

  const startListening = useCallback(() => {
    if (!isSupported || isListening) return;
    
    setError(null);
    
    try {
      // @ts-ignore
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognitionAPI();
      
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => {
        clearTimer();
        setIsListening(false);
        recognitionRef.current = null;
      };
      
      recognition.onerror = (e: any) => {
        clearTimer();
        setIsListening(false);
        if (e.error === 'not-allowed') {
          setError('Microphone access denied');
        } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
          setError(e.error);
        }
      };
      
      recognition.onresult = (event: any) => {
        clearTimer();
        
        let interim = '';
        let final = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            final += t;
          } else {
            interim += t;
          }
        }
        
        if (final) {
          callbacksRef.current.onTranscript(final.trim());
        }
        
        if (interim) {
          callbacksRef.current.onInterimTranscript?.(interim);
        }
        
        // Auto-stop after silence
        silenceTimerRef.current = setTimeout(() => {
          recognition.stop();
        }, silenceTimeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setError('Failed to start voice input');
    }
  }, [isSupported, isListening, language, silenceTimeout, clearTimer]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      clearTimer();
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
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
