/**
 * Voice Activity Detection (VAD) utilities for smart auto-stop.
 * Analyzes audio levels to determine when user has stopped speaking.
 */

export interface VADConfig {
  /** Minimum RMS threshold to consider as speech (0-1) */
  speechThreshold: number;
  /** How many consecutive silent frames to trigger stop */
  silentFramesRequired: number;
  /** Frame analysis rate in ms */
  frameRate: number;
  /** Minimum speech duration before allowing auto-stop (ms) */
  minSpeechDuration: number;
}

export const DEFAULT_VAD_CONFIG: VADConfig = {
  speechThreshold: 0.015,      // Low threshold for sensitivity
  silentFramesRequired: 12,    // ~600ms of silence at 50ms frame rate
  frameRate: 50,               // Analyze every 50ms
  minSpeechDuration: 500,      // Must have 500ms of speech before auto-stop
};

export interface VADState {
  isSpeaking: boolean;
  silentFrameCount: number;
  speechFrameCount: number;
  speechStartTime: number | null;
  lastLevel: number;
}

export function createInitialVADState(): VADState {
  return {
    isSpeaking: false,
    silentFrameCount: 0,
    speechFrameCount: 0,
    speechStartTime: null,
    lastLevel: 0,
  };
}

/**
 * Analyzes an audio level and updates VAD state.
 * Returns true if auto-stop should be triggered.
 */
export function analyzeFrame(
  level: number,
  state: VADState,
  config: VADConfig,
  hasContent: boolean
): { shouldStop: boolean; newState: VADState } {
  const now = Date.now();
  const isSpeechLevel = level > config.speechThreshold;
  
  let newState = { ...state, lastLevel: level };
  
  if (isSpeechLevel) {
    // User is speaking
    newState.isSpeaking = true;
    newState.silentFrameCount = 0;
    newState.speechFrameCount++;
    
    if (!newState.speechStartTime) {
      newState.speechStartTime = now;
    }
  } else {
    // Silence detected
    newState.silentFrameCount++;
    
    // Only check for auto-stop if we've had meaningful speech
    if (hasContent && newState.speechStartTime) {
      const speechDuration = now - newState.speechStartTime;
      const hasEnoughSpeech = speechDuration >= config.minSpeechDuration;
      const enoughSilence = newState.silentFrameCount >= config.silentFramesRequired;
      
      if (hasEnoughSpeech && enoughSilence) {
        return { shouldStop: true, newState };
      }
    }
  }
  
  return { shouldStop: false, newState };
}

/**
 * Creates a VAD analyzer that tracks audio levels.
 */
export function createVADAnalyzer(
  config: Partial<VADConfig> = {}
): {
  state: VADState;
  config: VADConfig;
  analyze: (level: number, hasContent: boolean) => boolean;
  reset: () => void;
} {
  const finalConfig = { ...DEFAULT_VAD_CONFIG, ...config };
  let state = createInitialVADState();
  
  return {
    get state() { return state; },
    config: finalConfig,
    analyze(level: number, hasContent: boolean): boolean {
      const result = analyzeFrame(level, state, finalConfig, hasContent);
      state = result.newState;
      return result.shouldStop;
    },
    reset() {
      state = createInitialVADState();
    },
  };
}
