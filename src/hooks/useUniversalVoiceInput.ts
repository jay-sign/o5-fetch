import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface UseUniversalVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  language?: string;
  silenceTimeout?: number;
}

type NativeSpeechApi = 'SpeechRecognition' | 'webkitSpeechRecognition';

export type VoiceSupportReport = {
  native: {
    supported: boolean;
    api: NativeSpeechApi | null;
    reason: string;
  };
  cloud: {
    supported: boolean;
    reason: string;
  };
};

interface UseUniversalVoiceInputReturn {
  isListening: boolean;
  isStopping: boolean;
  isSupported: boolean;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  mode: 'native' | 'cloud' | null;
  support: VoiceSupportReport;
}

type ListeningState = 'idle' | 'listening' | 'stopping' | 'processing';

const SENTENCE_END_PATTERN = /[.!?。？！][\s]*$/;

/**
 * Universal voice input that works on ALL devices.
 * Uses native Web Speech API where available, falls back to cloud transcription.
 */
export function useUniversalVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 1500,
}: UseUniversalVoiceInputOptions): UseUniversalVoiceInputReturn {
  const [state, setState] = useState<ListeningState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'native' | 'cloud' | null>(null);
  
  // Refs for native speech recognition
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopRequestedRef = useRef(false);
  const stateRef = useRef<ListeningState>('idle');
  const prevIsListeningRef = useRef(false);
  const lastInterimRef = useRef('');
  
  // Refs for cloud-based recording
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingStartRef = useRef<number>(0);
  const silenceDetectorRef = useRef<{
    audioContext: AudioContext | null;
    analyser: AnalyserNode | null;
    checkInterval: ReturnType<typeof setInterval> | null;
  }>({ audioContext: null, analyser: null, checkInterval: null });
  
  // Callbacks ref
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);

  // Check native support - more thorough check
  const getNativeSupport = useCallback((): VoiceSupportReport['native'] => {
    if (typeof window === 'undefined') {
      return {
        supported: false,
        api: null,
        reason: 'Not running in a browser environment.',
      };
    }
    
    // Check if SpeechRecognition exists
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const api: NativeSpeechApi | null = (window as any).SpeechRecognition
      ? 'SpeechRecognition'
      : (window as any).webkitSpeechRecognition
      ? 'webkitSpeechRecognition'
      : null;

    if (!SpeechRecognition) {
      return {
        supported: false,
        api: null,
        reason: 'Web Speech API is not available in this browser.',
      };
    }
    
    // iOS Safari and many mobile browsers claim support but don't work reliably
    const ua = navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const isAndroid = /android/.test(ua);
    const isChrome = /chrome/.test(ua) && !/edge|edg/.test(ua);
    const isSafari = /safari/.test(ua) && !/chrome/.test(ua);
    const isFirefox = /firefox/.test(ua);
    
    // Only trust Chrome on desktop and Android
    if (isIOS) {
      return {
        supported: false,
        api,
        reason: 'iOS browsers don\'t support the Web Speech API reliably.',
      };
    }
    if (isFirefox) {
      return {
        supported: false,
        api,
        reason: 'Firefox does not support the Web Speech API speech recognition feature.',
      };
    }
    if (isSafari && !isIOS) {
      return {
        supported: false,
        api,
        reason: 'Safari has limited/unreliable Web Speech API support.',
      };
    }
    
    // Chrome on desktop or Android should work
    if (isChrome) {
      return {
        supported: true,
        api,
        reason: isAndroid ? 'Supported (Chrome on Android).' : 'Supported (Chrome).',
      };
    }
    
    // For other browsers, try to test it
    try {
      const testRecognition = new SpeechRecognition();
      testRecognition.abort();
      return {
        supported: true,
        api,
        reason: 'Supported (API detected and constructible).',
      };
    } catch {
      return {
        supported: false,
        api,
        reason: 'Web Speech API exists but failed to initialize in this browser.',
      };
    }
  }, []);

  const nativeSupport = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        supported: false,
        api: null,
        reason: 'Not running in a browser environment.',
      } satisfies VoiceSupportReport['native'];
    }
    return getNativeSupport();
  }, [getNativeSupport]);
  
  const isNativeSupported = nativeSupport.supported;
  
  // Cloud recording is supported if we have MediaRecorder
  const cloudSupport = useMemo((): VoiceSupportReport['cloud'] => {
    if (typeof window === 'undefined') {
      return { supported: false, reason: 'Not running in a browser environment.' };
    }
    if (!globalThis.isSecureContext) {
      return { supported: false, reason: 'Microphone APIs require a secure (HTTPS) context.' };
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      return { supported: false, reason: 'Microphone capture (getUserMedia) is not available.' };
    }
    if (!('MediaRecorder' in window)) {
      return { supported: false, reason: 'MediaRecorder is not supported in this browser.' };
    }
    return { supported: true, reason: 'Supported (recording + transcription fallback).' };
  }, []);

  const isCloudSupported = cloudSupport.supported;
  
  const isSupported = isNativeSupported || isCloudSupported;

  // Sync state ref and notify listener
  useEffect(() => {
    stateRef.current = state;
    const nextIsListening = state !== 'idle';
    if (prevIsListeningRef.current !== nextIsListening) {
      prevIsListeningRef.current = nextIsListening;
      callbacksRef.current.onListeningChange?.(nextIsListening);
    }
  }, [state]);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  // Cleanup cloud recording resources
  const cleanupCloudRecording = useCallback(() => {
    if (silenceDetectorRef.current.checkInterval) {
      clearInterval(silenceDetectorRef.current.checkInterval);
      silenceDetectorRef.current.checkInterval = null;
    }
    
    try {
      silenceDetectorRef.current.analyser?.disconnect();
      silenceDetectorRef.current.audioContext?.close();
    } catch {}
    
    silenceDetectorRef.current.audioContext = null;
    silenceDetectorRef.current.analyser = null;
    
    try {
      mediaRecorderRef.current?.stop();
    } catch {}
    
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
  }, []);

  // Send audio to cloud for transcription
  const transcribeAudio = useCallback(async (audioBlob: Blob): Promise<string> => {
    try {
      // Convert blob to base64 in chunks to avoid call stack issues with large files
      const arrayBuffer = await audioBlob.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      
      // Process in chunks of 8KB to avoid stack overflow
      const CHUNK_SIZE = 8192;
      let base64 = '';
      for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
        const chunk = bytes.slice(i, i + CHUNK_SIZE);
        base64 += String.fromCharCode.apply(null, Array.from(chunk));
      }
      base64 = btoa(base64);
      
      const { data, error } = await supabase.functions.invoke('transcribe-audio', {
        body: {
          audio: base64,
          mimeType: audioBlob.type || 'audio/webm',
          language: language.split('-')[0], // Use just language code
        },
      });
      
      if (error) {
        // Handle specific error codes
        if (error.message?.includes('429') || error.message?.includes('RATE_LIMITED')) {
          throw new Error('Voice service busy. Please wait a moment and try again.');
        }
        throw error;
      }
      
      if (data?.error) {
        throw new Error(data.error);
      }
      
      return data?.text || '';
    } catch (err) {
      console.error('Cloud transcription failed:', err);
      throw err;
    }
  }, [language]);

  // Stop cloud recording and transcribe
  const stopCloudRecording = useCallback(async () => {
    if (stateRef.current !== 'listening') return;
    
    setState('processing');
    callbacksRef.current.onInterimTranscript?.('Transcribing...');
    
    return new Promise<void>((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === 'inactive') {
        cleanupCloudRecording();
        setState('idle');
        callbacksRef.current.onInterimTranscript?.('');
        resolve();
        return;
      }
      
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };
      
      recorder.onstop = async () => {
        const chunks = audioChunksRef.current;
        cleanupCloudRecording();
        
        if (chunks.length === 0) {
          setState('idle');
          callbacksRef.current.onInterimTranscript?.('');
          resolve();
          return;
        }
        
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        
        // Only transcribe if recording was long enough (at least 500ms)
        const recordingDuration = Date.now() - recordingStartRef.current;
        if (recordingDuration < 500) {
          setState('idle');
          callbacksRef.current.onInterimTranscript?.('');
          resolve();
          return;
        }
        
        try {
          const text = await transcribeAudio(audioBlob);
          if (text.trim()) {
            callbacksRef.current.onTranscript(text.trim());
          }
        } catch (err: any) {
          const errorMessage = err?.message || 'Transcription failed';
          setError(errorMessage);
          console.error('Transcription error:', err);
        }
        
        callbacksRef.current.onInterimTranscript?.('');
        setState('idle');
        resolve();
      };
      
      recorder.stop();
    });
  }, [cleanupCloudRecording, transcribeAudio]);

  // Start cloud-based recording
  const startCloudRecording = useCallback(async () => {
    setError(null);
    audioChunksRef.current = [];
    recordingStartRef.current = Date.now();
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      
      streamRef.current = stream;
      
      // Determine best supported format
      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      
      let selectedMimeType = '';
      for (const type of mimeTypes) {
        if (MediaRecorder.isTypeSupported(type)) {
          selectedMimeType = type;
          break;
        }
      }
      
      const recorder = new MediaRecorder(stream, {
        mimeType: selectedMimeType || undefined,
      });
      
      mediaRecorderRef.current = recorder;
      
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };
      
      recorder.onerror = () => {
        setError('Recording failed');
        cleanupCloudRecording();
        setState('idle');
      };
      
      // Setup silence detection
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      
      silenceDetectorRef.current.audioContext = audioContext;
      silenceDetectorRef.current.analyser = analyser;
      
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let silenceStart = 0;
      let hasSpeech = false;
      
      // Show interim indicator
      callbacksRef.current.onInterimTranscript?.('Listening...');
      
      silenceDetectorRef.current.checkInterval = setInterval(() => {
        if (stateRef.current !== 'listening') return;
        
        analyser.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        
        // Threshold for detecting speech (adjust as needed)
        const speechThreshold = 15;
        
        if (average > speechThreshold) {
          hasSpeech = true;
          silenceStart = 0;
          callbacksRef.current.onInterimTranscript?.('Listening...');
        } else if (hasSpeech) {
          if (!silenceStart) {
            silenceStart = Date.now();
          } else if (Date.now() - silenceStart > silenceTimeout) {
            // Auto-stop after silence
            stopCloudRecording();
          }
        }
        
        // Max recording time of 30 seconds
        if (Date.now() - recordingStartRef.current > 30000) {
          stopCloudRecording();
        }
      }, 100);
      
      recorder.start(1000); // Collect data every second
      setState('listening');
      setMode('cloud');
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        setError('Microphone access denied');
      } else {
        setError('Failed to start recording');
      }
      cleanupCloudRecording();
      setState('idle');
    }
  }, [cleanupCloudRecording, silenceTimeout, stopCloudRecording]);

  // Native speech recognition stop
  const stopNativeRecognition = useCallback(() => {
    if (!recognitionRef.current) {
      setState('idle');
      return;
    }
    
    if (stopRequestedRef.current) return;
    stopRequestedRef.current = true;
    
    clearSilenceTimer();
    
    // Commit pending interim
    const pending = lastInterimRef.current.trim();
    if (pending) {
      callbacksRef.current.onTranscript(pending);
      lastInterimRef.current = '';
    }
    callbacksRef.current.onInterimTranscript?.('');
    
    setState('stopping');
    
    try {
      recognitionRef.current.stop();
    } catch {}
    
    // Force cleanup after timeout
    setTimeout(() => {
      try { recognitionRef.current?.abort(); } catch {}
      recognitionRef.current = null;
      stopRequestedRef.current = false;
      lastInterimRef.current = '';
      callbacksRef.current.onInterimTranscript?.('');
      setState('idle');
    }, 1500);
  }, [clearSilenceTimer]);

  // Start native speech recognition
  const startNativeRecognition = useCallback(() => {
    setError(null);
    stopRequestedRef.current = false;
    lastInterimRef.current = '';
    clearSilenceTimer();
    
    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      
      recognition.onstart = () => {
        setState('listening');
        setMode('native');
      };
      
      recognition.onend = () => {
        clearSilenceTimer();
        stopRequestedRef.current = false;
        lastInterimRef.current = '';
        callbacksRef.current.onInterimTranscript?.('');
        setState('idle');
        recognitionRef.current = null;
      };
      
      recognition.onerror = (e: any) => {
        clearSilenceTimer();
        stopRequestedRef.current = false;
        lastInterimRef.current = '';
        
        if (e.error === 'not-allowed') {
          setError('Microphone access denied');
        } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
          // Fall back to cloud if native fails
          if (isCloudSupported) {
            startCloudRecording();
            return;
          }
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
        
        const startIndex = event.resultIndex || 0;
        for (let i = startIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          
          if (result.isFinal) {
            finalText += transcript + ' ';
          } else {
            interimText += transcript;
          }
        }
        
        if (finalText.trim()) {
          callbacksRef.current.onTranscript(finalText.trim());
        }
        
        lastInterimRef.current = interimText;
        callbacksRef.current.onInterimTranscript?.(interimText || '');
        
        // Dynamic timeout
        const combined = (finalText + interimText).trim();
        let timeout = silenceTimeout;
        
        if (SENTENCE_END_PATTERN.test(combined)) {
          timeout = 500;
        } else if (combined.length > 100) {
          timeout = silenceTimeout;
        } else {
          timeout = Math.max(800, silenceTimeout * 0.8);
        }
        
        silenceTimerRef.current = setTimeout(() => {
          if (!recognitionRef.current) return;
          if (stopRequestedRef.current) return;
          if (stateRef.current !== 'listening') return;
          stopNativeRecognition();
        }, timeout);
      };
      
      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      // Fall back to cloud if native fails
      if (isCloudSupported) {
        startCloudRecording();
      } else {
        setError('Voice input not available');
        setState('idle');
      }
    }
  }, [language, silenceTimeout, clearSilenceTimer, stopNativeRecognition, isCloudSupported, startCloudRecording]);

  const startListening = useCallback(() => {
    if (stateRef.current !== 'idle') return;
    
    if (isNativeSupported) {
      startNativeRecognition();
    } else if (isCloudSupported) {
      startCloudRecording();
    } else {
      setError('Voice input not supported on this device');
    }
  }, [isNativeSupported, isCloudSupported, startNativeRecognition, startCloudRecording]);

  const stopListening = useCallback(() => {
    if (stateRef.current === 'idle') return;
    
    if (mode === 'native') {
      stopNativeRecognition();
    } else if (mode === 'cloud') {
      stopCloudRecording();
    }
  }, [mode, stopNativeRecognition, stopCloudRecording]);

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
      stopRequestedRef.current = true;
      
      try { recognitionRef.current?.abort(); } catch {}
      recognitionRef.current = null;
      
      cleanupCloudRecording();
    };
  }, [clearSilenceTimer, cleanupCloudRecording]);

  const isListening = state === 'listening' || state === 'processing';
  const isStopping = state === 'stopping' || state === 'processing';

  return {
    isListening,
    isStopping,
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening,
    mode,
    support: {
      native: nativeSupport,
      cloud: cloudSupport,
    },
  };
}
