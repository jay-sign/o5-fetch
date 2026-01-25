import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  language?: string;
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
 * Works in Chrome, Edge, Safari, and other modern browsers
 */
export function useVoiceInput({
  onTranscript,
  onInterimTranscript,
  language = 'en-US',
}: UseVoiceInputOptions): UseVoiceInputReturn {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interimText, setInterimText] = useState('');
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);
  const callbacksRef = useRef({ onTranscript, onInterimTranscript });
  
  // Update callbacks ref without triggering re-initialization
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript };
  }, [onTranscript, onInterimTranscript]);
  
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  // Initialize speech recognition only once
  useEffect(() => {
    if (!isSupported) return;

    // @ts-ignore - SpeechRecognition API varies by browser
    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognitionAPI();
    
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;
    recognition.maxAlternatives = 1;
    
    recognition.onstart = () => {
      isListeningRef.current = true;
      setIsListening(true);
      setError(null);
      setInterimText('');
    };
    
    recognition.onend = () => {
      // Only restart if we're supposed to be listening (auto-restart for continuous)
      if (isListeningRef.current) {
        try {
          recognition.start();
        } catch (err) {
          // Already started or other error
          isListeningRef.current = false;
          setIsListening(false);
        }
      } else {
        setIsListening(false);
        setInterimText('');
      }
    };
    
    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      
      switch (event.error) {
        case 'not-allowed':
          setError('Microphone access denied. Please enable it in your browser settings.');
          isListeningRef.current = false;
          setIsListening(false);
          break;
        case 'no-speech':
          // Don't stop on no-speech, just continue listening
          break;
        case 'network':
          setError('Network error. Please check your connection.');
          isListeningRef.current = false;
          setIsListening(false);
          break;
        case 'aborted':
          // User cancelled, don't show error
          break;
        case 'audio-capture':
          setError('No microphone found. Please connect a microphone.');
          isListeningRef.current = false;
          setIsListening(false);
          break;
        default:
          // Don't stop for other errors
          break;
      }
    };
    
    recognition.onresult = (event: any) => {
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
      
      setInterimText(interimTranscript);
      
      if (finalTranscript) {
        callbacksRef.current.onTranscript(finalTranscript.trim());
        setInterimText('');
      }
      
      if (interimTranscript && callbacksRef.current.onInterimTranscript) {
        callbacksRef.current.onInterimTranscript(interimTranscript);
      }
    };
    
    recognitionRef.current = recognition;
    
    return () => {
      isListeningRef.current = false;
      recognition.abort();
    };
  }, [isSupported, language]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current || isListeningRef.current) return;
    
    setError(null);
    isListeningRef.current = true;
    
    try {
      recognitionRef.current.start();
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      setError('Failed to start voice input. Please try again.');
      isListeningRef.current = false;
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    
    isListeningRef.current = false;
    setInterimText('');
    
    try {
      recognitionRef.current.stop();
    } catch (err) {
      // Ignore errors when stopping
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (isListeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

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
