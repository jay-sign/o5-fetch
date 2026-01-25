import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  language?: string;
  silenceTimeout?: number; // Auto-stop after silence (ms)
}

interface UseVoiceInputReturn {
  isListening: boolean;
  isSupported: boolean;
  error: string | null;
  interimText: string;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
}

/**
 * Hook for voice input using the Web Speech API
 * Auto-stops when user stops talking
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  language = 'en-US',
  silenceTimeout = 1500, // Stop after 1.5s of silence
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interimText, setInterimText] = useState('');
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasReceivedSpeechRef = useRef(false);
  
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const startSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(() => {
      // Auto-stop after silence if we received some speech
      if (hasReceivedSpeechRef.current && recognitionRef.current) {
        recognitionRef.current.stop();
      }
    }, silenceTimeout);
  }, [silenceTimeout, clearSilenceTimer]);

  const stopListening = useCallback(() => {
    clearSilenceTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // Ignore if already stopped
      }
    }
    setIsListening(false);
    setInterimText('');
  }, [clearSilenceTimer]);

  const startListening = useCallback(() => {
    if (!isSupported) {
      setError('Speech recognition not supported in this browser');
      return;
    }
    
    setError(null);
    setInterimText('');
    hasReceivedSpeechRef.current = false;
    
    try {
      // @ts-ignore - SpeechRecognition API varies by browser
      const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognitionAPI();
      
      recognition.continuous = false; // Stop after final result for smart auto-stop
      recognition.interimResults = true;
      recognition.lang = language;
      recognition.maxAlternatives = 1;
      
      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
        startSilenceTimer(); // Start initial silence timer
      };
      
      recognition.onend = () => {
        clearSilenceTimer();
        setIsListening(false);
        setInterimText('');
        recognitionRef.current = null;
      };
      
      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        clearSilenceTimer();
        setIsListening(false);
        setInterimText('');
        
        switch (event.error) {
          case 'not-allowed':
            setError('Microphone access denied. Please enable it in your browser settings.');
            break;
          case 'no-speech':
            // Silent end - not an error to show
            break;
          case 'network':
            setError('Network error. Please check your connection.');
            break;
          case 'aborted':
            // User cancelled, not an error
            break;
          default:
            setError(`Speech recognition error: ${event.error}`);
        }
      };
      
      recognition.onresult = (event: any) => {
        hasReceivedSpeechRef.current = true;
        
        let interimTranscript = '';
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }
        
        // Reset silence timer on any speech
        startSilenceTimer();
        
        if (finalTranscript) {
          onTranscript(finalTranscript.trim());
          setInterimText('');
          // After final result, stop automatically
          recognition.stop();
        } else if (interimTranscript) {
          setInterimText(interimTranscript);
          onInterimTranscript?.(interimTranscript);
        }
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      setError('Failed to start voice input');
      setIsListening(false);
    }
  }, [isSupported, language, onTranscript, onInterimTranscript, startSilenceTimer, clearSilenceTimer]);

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
      clearSilenceTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {
          // Ignore
        }
      }
    };
  }, [clearSilenceTimer]);

  return {
    isListening,
    isSupported,
    error,
    interimText,
    startListening,
    stopListening,
    toggleListening,
  };
}
