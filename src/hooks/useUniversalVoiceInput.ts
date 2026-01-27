import { useState, useCallback, useRef, useEffect } from 'react';
import { 
  mergeTranscriptParts, 
  computeDelta, 
  shouldCommitInterim, 
  normalizeWhitespace 
} from './voice/transcriptUtils';
import { 
  getDeviceInfo, 
  isSpeechRecognitionSupported, 
  getSpeechRecognitionAPI 
} from './voice/deviceDetection';

interface UseUniversalVoiceInputOptions {
  onTranscript: (text: string) => void;
  onInterimTranscript?: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  language?: string;
  silenceTimeout?: number;
}

interface UseUniversalVoiceInputReturn {
  isListening: boolean;
  isStopping: boolean;
  isSupported: boolean;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  mode: 'native' | null;
}

type ListeningState = 'idle' | 'listening' | 'stopping';

// Detect natural sentence endings
const SENTENCE_END_PATTERN = /[.!?。？！][\s]*$/;
// Detect question patterns that suggest user is done
const QUESTION_WORDS = /^(what|who|where|when|why|how|is|are|was|were|can|could|would|should|do|does|did)\s/i;

/**
 * Universal voice input using the native Web Speech API.
 * Optimized for low latency, high accuracy, and smart auto-stop detection.
 */
export function useUniversalVoiceInput({
  onTranscript,
  onInterimTranscript,
  onListeningChange,
  language = 'en-US',
  silenceTimeout = 1800,
}: UseUniversalVoiceInputOptions): UseUniversalVoiceInputReturn {
  const [state, setState] = useState<ListeningState>('idle');
  const [error, setError] = useState<string | null>(null);
  
  // All refs consolidated for performance
  const refs = useRef({
    recognition: null as any,
    silenceTimer: null as ReturnType<typeof setTimeout> | null,
    restartTimer: null as ReturnType<typeof setTimeout> | null,
    stopFallbackTimer: null as ReturnType<typeof setTimeout> | null,
    forceIdleTimer: null as ReturnType<typeof setTimeout> | null,
    noSpeechHintTimer: null as ReturnType<typeof setTimeout> | null,
    stopRequested: false,
    // True while we are in the async permission/start pipeline (before onstart fires)
    starting: false,
    // Monotonic token to invalidate in-flight starts
    startToken: 0,
    state: 'idle' as ListeningState,
    prevIsListening: false,
    lastInterim: '',
    lastFinal: '',
    hasContent: false,
    restartCount: 0,
    maxRestarts: 3,
    shouldRestart: false,
    noSpeechCount: 0,
    pendingUpdate: null as { final: string; interim: string } | null,
    rafId: null as number | null,
    permissionChecked: false,
    lastSpeechTime: 0,
    speechStartTime: 0,
    wordCount: 0,
  });

  // Callbacks ref for fresh references without causing re-renders
  const callbacksRef = useRef({ onTranscript, onInterimTranscript, onListeningChange });
  useEffect(() => {
    callbacksRef.current = { onTranscript, onInterimTranscript, onListeningChange };
  }, [onTranscript, onInterimTranscript, onListeningChange]);
  
  // Check support synchronously - never changes
  const isSupported = isSpeechRecognitionSupported();

  // Sync state ref and notify listener
  useEffect(() => {
    refs.current.state = state;
    const nextIsListening = state !== 'idle';
    if (refs.current.prevIsListening !== nextIsListening) {
      refs.current.prevIsListening = nextIsListening;
      callbacksRef.current.onListeningChange?.(nextIsListening);
    }
  }, [state]);

  // Batched UI update using RAF for smoothness
  const flushPendingUpdate = useCallback(() => {
    const r = refs.current;
    if (r.rafId) {
      cancelAnimationFrame(r.rafId);
      r.rafId = null;
    }
    
    if (!r.pendingUpdate) return;
    
    // CRITICAL: Don't process updates if stop was requested - prevents late writes
    if (r.stopRequested || r.state === 'idle') {
      r.pendingUpdate = null;
      return;
    }
    
    const { final, interim } = r.pendingUpdate;
    r.pendingUpdate = null;
    
    // Process final transcript delta
    if (final && normalizeWhitespace(final) !== normalizeWhitespace(r.lastFinal)) {
      const delta = computeDelta(r.lastFinal, final);
      r.lastFinal = final;
      if (delta) callbacksRef.current.onTranscript(delta);
    }
    
    // Update interim immediately for low latency
    r.lastInterim = interim;
    callbacksRef.current.onInterimTranscript?.(interim || '');
  }, []);

  const scheduleUpdate = useCallback((final: string, interim: string) => {
    refs.current.pendingUpdate = { final, interim };
    if (!refs.current.rafId) {
      refs.current.rafId = requestAnimationFrame(flushPendingUpdate);
    }
  }, [flushPendingUpdate]);

  // Timer helpers
  const clearTimers = useCallback(() => {
    const r = refs.current;
    if (r.silenceTimer) { clearTimeout(r.silenceTimer); r.silenceTimer = null; }
    if (r.restartTimer) { clearTimeout(r.restartTimer); r.restartTimer = null; }
    if (r.stopFallbackTimer) { clearTimeout(r.stopFallbackTimer); r.stopFallbackTimer = null; }
    if (r.forceIdleTimer) { clearTimeout(r.forceIdleTimer); r.forceIdleTimer = null; }
    if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
    if (r.rafId) { cancelAnimationFrame(r.rafId); r.rafId = null; }
  }, []);

  const detachRecognitionHandlers = useCallback((recognition: any) => {
    if (!recognition) return;
    try {
      recognition.onstart = null;
      recognition.onend = null;
      recognition.onerror = null;
      recognition.onresult = null;
      recognition.onsoundstart = null;
      recognition.onspeechstart = null;
    } catch {
      // ignore
    }
  }, []);

  const commitPendingInterim = useCallback(() => {
    const r = refs.current;
    const pending = normalizeWhitespace(r.lastInterim);
    if (pending && shouldCommitInterim(r.lastFinal, pending)) {
      callbacksRef.current.onTranscript(pending);
    }
    r.lastInterim = '';
    callbacksRef.current.onInterimTranscript?.('');
  }, []);

  const cleanupRecognition = useCallback((opts?: { abort?: boolean }) => {
    const r = refs.current;
    const recognition = r.recognition;
    clearTimers();
    r.lastInterim = '';
    r.lastFinal = '';
    r.hasContent = false;
    r.pendingUpdate = null;
    r.wordCount = 0;
    r.shouldRestart = false;
    r.starting = false;
    callbacksRef.current.onInterimTranscript?.('');
    
    // Prevent re-entrant onend/onerror chains from calling back into this hook.
    detachRecognitionHandlers(recognition);

    if (opts?.abort) {
      try { recognition?.abort(); } catch {}
    }

    r.recognition = null;
  }, [clearTimers, detachRecognitionHandlers]);

  const requestStop = useCallback((commitInterim = true) => {
    const r = refs.current;
    
    // CRITICAL: Set stopRequested FIRST to block any pending RAF updates
    r.stopRequested = true;
    r.shouldRestart = false;
    r.starting = false; // cancels any in-flight async start
    r.startToken += 1; // invalidate any awaited permission/start continuation
    
    // Cancel any pending RAF update immediately
    if (r.rafId) {
      cancelAnimationFrame(r.rafId);
      r.rafId = null;
    }
    r.pendingUpdate = null;
    
    if (!r.recognition) {
      setState('idle');
      return;
    }

    clearTimers();

    if (commitInterim) {
      // Commit any pending interim text synchronously (not via RAF)
      const pending = normalizeWhitespace(r.lastInterim);
      if (pending && shouldCommitInterim(r.lastFinal, pending)) {
        callbacksRef.current.onTranscript(pending);
      }
    }
    
    // Clear interim state
    r.lastInterim = '';
    callbacksRef.current.onInterimTranscript?.('');

    setState('stopping');

    try { r.recognition.stop(); } catch {}

    // Force abort fallback
    r.stopFallbackTimer = setTimeout(() => {
      try { r.recognition?.abort(); } catch {}
    }, 300);

    // Ultimate fallback
    r.forceIdleTimer = setTimeout(() => {
      cleanupRecognition({ abort: true });
      setState('idle');
    }, 800);
  }, [clearTimers, cleanupRecognition]);

  const stopListening = useCallback(() => requestStop(true), [requestStop]);

  /**
   * Calculate smart silence timeout based on speech context.
   * Shorter timeouts after complete thoughts, longer while mid-sentence.
   */
  const calculateSilenceTimeout = useCallback((text: string, baseTimeout: number): number => {
    const r = refs.current;
    const trimmed = text.trim();
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    r.wordCount = wordCount;
    
    // Very short input - user might still be thinking
    if (wordCount <= 2) {
      return Math.max(2200, baseTimeout);
    }
    
    // Natural sentence ending detected
    if (SENTENCE_END_PATTERN.test(trimmed)) {
      // Question with ending punctuation - likely done
      if (QUESTION_WORDS.test(trimmed)) {
        return 1200;
      }
      return 1400;
    }
    
    // Question pattern without ending - give a bit more time
    if (QUESTION_WORDS.test(trimmed) && wordCount >= 3) {
      return 1600;
    }
    
    // Medium length phrase - standard timeout
    if (wordCount >= 5 && wordCount <= 15) {
      return baseTimeout;
    }
    
    // Long input - user is dictating, give more time
    if (wordCount > 15) {
      return Math.max(2000, baseTimeout);
    }
    
    return baseTimeout;
  }, []);

  const startListening = useCallback(async () => {
    if (refs.current.state !== 'idle') return;

    const r = refs.current;
    if (r.starting) return;

    // Mark "starting" immediately so rapid taps (esp. Android Chrome) can't queue multiple starts.
    r.starting = true;
    const token = r.startToken + 1;
    r.startToken = token;

    setError(null);
    r.stopRequested = false;
    r.shouldRestart = true;
    r.hasContent = false;
    r.lastInterim = '';
    r.lastFinal = '';
    r.restartCount = 0;
    r.noSpeechCount = 0;
    r.pendingUpdate = null;
    r.permissionChecked = false;
    r.lastSpeechTime = 0;
    r.speechStartTime = 0;
    r.wordCount = 0;
    clearTimers();

    // Treat "starting" as listening for UI purposes (and to allow immediate stop).
    setState('listening');

    // Request microphone permission - MUST be in user gesture context
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        }
      });
      stream.getTracks().forEach(t => t.stop());
      r.permissionChecked = true;
    } catch (e: any) {
      const name = e?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError('Microphone access denied. Enable it in browser settings.');
        setState('idle');
        return;
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('No microphone found.');
        setState('idle');
        return;
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setError('Microphone in use by another app.');
        setState('idle');
        return;
      } else {
        // Try minimal constraints
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach(t => t.stop());
          r.permissionChecked = true;
        } catch {
          setError('Could not access microphone.');
          setState('idle');
          return;
        }
      }
    }

    // If user stopped while we were awaiting permission, abort cleanly.
    if (r.stopRequested || !r.starting || r.startToken !== token) {
      r.starting = false;
      setState('idle');
      return;
    }

    const SpeechRecognitionAPI = getSpeechRecognitionAPI();
    if (!SpeechRecognitionAPI) {
      setError('Speech recognition not available. Try Chrome or Safari.');
      r.starting = false;
      setState('idle');
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      const deviceInfo = getDeviceInfo();
      
      // Always use continuous mode for seamless experience
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      recognition.maxAlternatives = 1;
      
      r.maxRestarts = deviceInfo.needsManualRestart ? 20 : 5;
      
      recognition.onstart = () => {
        // Ignore stale callbacks (can happen after abort/replace)
        if (r.recognition !== recognition) return;
        r.starting = false;
        r.speechStartTime = Date.now();
        setState('listening');
        r.restartCount = 0;

        // No-speech warning after 5s
        r.noSpeechHintTimer = setTimeout(() => {
          if (r.state !== 'listening' || r.hasContent) return;
          setError("Can't hear you — check your microphone.");
        }, 5000);
      };
      
      recognition.onend = () => {
        // Ignore stale callbacks
        if (r.recognition !== recognition) return;

        // If stop was requested, just cleanup - don't commit anything more
        if (r.stopRequested) {
          cleanupRecognition({ abort: false });
          setState('idle');
          return;
        }
        
        // Auto-restart logic
        const shouldAutoRestart = 
            r.shouldRestart && 
            r.state === 'listening' &&
            r.restartCount < r.maxRestarts;
            
        if (shouldAutoRestart) {
          r.restartCount++;
          
          // Commit pending interim before restart (only if not stopping)
          const pendingInterim = normalizeWhitespace(r.lastInterim);
          if (pendingInterim && shouldCommitInterim(r.lastFinal, pendingInterim)) {
            callbacksRef.current.onTranscript(pendingInterim);
          }
          
          r.restartTimer = setTimeout(() => {
            r.restartTimer = null;

            // Ignore stale callbacks
            if (r.recognition !== recognition) return;

            // Re-check stop state before restarting
            if (r.stopRequested) {
              cleanupRecognition({ abort: false });
              setState('idle');
              return;
            }
            if (r.shouldRestart && r.state === 'listening') {
              try {
                r.lastFinal = '';
                r.lastInterim = '';
                callbacksRef.current.onInterimTranscript?.('');
                recognition.start();
                return;
              } catch (e) {
                console.warn('Voice restart failed:', e);
              }
            }
            cleanupRecognition({ abort: false });
            setState('idle');
          }, 120);
          return;
        }
        
        // Normal end - commit any remaining interim
        const pendingInterim = normalizeWhitespace(r.lastInterim);
        if (pendingInterim && shouldCommitInterim(r.lastFinal, pendingInterim)) {
          callbacksRef.current.onTranscript(pendingInterim);
        }
        cleanupRecognition({ abort: false });
        setState('idle');
      };
      
      recognition.onerror = (e: any) => {
        // Ignore stale callbacks
        if (r.recognition !== recognition) return;

        r.starting = false;
        const errorType = e.error;
        
        switch (errorType) {
          case 'not-allowed':
            setError('Microphone access denied.');
            r.shouldRestart = false;
            break;
          case 'no-speech':
            r.noSpeechCount += 1;
            if (!r.hasContent && r.noSpeechCount >= 2) {
              setError("Can't hear you — check your microphone.");
            }
            return;
          case 'audio-capture':
            setError('No microphone found.');
            r.shouldRestart = false;
            break;
          case 'network':
            setError('Network error. Check your connection.');
            r.shouldRestart = false;
            break;
          case 'aborted':
            return;
          case 'service-not-allowed':
            setError('Speech service unavailable.');
            r.shouldRestart = false;
            break;
          default:
            if (r.restartCount < r.maxRestarts) return;
            setError(`Voice error: ${errorType || 'unknown'}`);
            r.shouldRestart = false;
        }
      };
      
      recognition.onresult = (event: any) => {
        // Ignore stale callbacks
        if (r.recognition !== recognition) return;

        // CRITICAL: Double-check stop state to prevent race conditions
        if (r.stopRequested) return;
        if (r.state !== 'listening') return;

        // Clear timers on any speech
        if (r.silenceTimer) { clearTimeout(r.silenceTimer); r.silenceTimer = null; }
        if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
        r.noSpeechCount = 0;
        r.lastSpeechTime = Date.now();
        setError(prev => prev ? null : prev);
        
        const finalParts: string[] = [];
        const interimParts: string[] = [];
        
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          if (result.isFinal) {
            finalParts.push(transcript);
          } else {
            interimParts.push(transcript);
          }
        }

        const mergedFinal = mergeTranscriptParts(finalParts);
        const mergedInterim = normalizeWhitespace(interimParts.join(' '));
        
        if (mergedFinal || mergedInterim) {
          r.hasContent = true;
        }
        
        // CRITICAL: Check again before scheduling - stop may have been requested during processing
        if (r.stopRequested) return;
        
        // Schedule batched update for smooth UI
        scheduleUpdate(mergedFinal, mergedInterim);
        
        // Smart silence detection for auto-stop
        const combined = normalizeWhitespace(`${mergedFinal} ${mergedInterim}`);
        const dynamicTimeout = calculateSilenceTimeout(combined, silenceTimeout);
        
        r.silenceTimer = setTimeout(() => {
          if (!r.recognition || r.stopRequested || r.state !== 'listening') return;
          requestStop(true);
        }, dynamicTimeout);
      };
      
      recognition.onsoundstart = () => {
        if (r.recognition !== recognition) return;
        if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
      };
      
      recognition.onspeechstart = () => {
        if (r.recognition !== recognition) return;
        r.hasContent = true;
        r.lastSpeechTime = Date.now();
        if (r.noSpeechHintTimer) { clearTimeout(r.noSpeechHintTimer); r.noSpeechHintTimer = null; }
      };
      
      r.recognition = recognition;
      recognition.start();
    } catch {
      setError('Failed to start voice input.');
      r.starting = false;
      setState('idle');
    }
  }, [language, silenceTimeout, clearTimers, requestStop, cleanupRecognition, scheduleUpdate, calculateSilenceTimeout, commitPendingInterim]);

  const toggleListening = useCallback(() => {
    // Treat the async "starting" phase as listening so a second tap cancels cleanly.
    if (refs.current.state !== 'idle' || refs.current.starting) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      refs.current.shouldRestart = false;
      refs.current.stopRequested = true;
      cleanupRecognition({ abort: true });
    };
  }, [cleanupRecognition]);

  return {
    isListening: state !== 'idle',
    isStopping: state === 'stopping',
    isSupported,
    error,
    startListening,
    stopListening,
    toggleListening,
    mode: state !== 'idle' ? 'native' : null,
  };
}
