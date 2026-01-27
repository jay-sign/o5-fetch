/**
 * Device detection utilities for voice input optimization.
 */

export interface DeviceInfo {
  isIOS: boolean;
  isAndroid: boolean;
  isSafari: boolean;
  needsManualRestart: boolean;
}

let cachedDeviceInfo: DeviceInfo | null = null;

/**
 * Detects device/browser for optimal speech recognition settings.
 * Results are cached for performance.
 */
export const getDeviceInfo = (): DeviceInfo => {
  if (cachedDeviceInfo) return cachedDeviceInfo;
  
  if (typeof navigator === 'undefined') {
    return { isIOS: false, isAndroid: false, isSafari: false, needsManualRestart: false };
  }

  const ua = navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isAndroid = /android/.test(ua);
  const isSafari = !isIOS && !isAndroid && /safari/.test(ua) && !/(chrome|crios|edg|opr)/.test(ua);
  
  // iOS Safari and desktop Safari need manual restart; others handle continuous mode well
  const needsManualRestart = isIOS || isSafari;

  cachedDeviceInfo = { isIOS, isAndroid, isSafari, needsManualRestart };
  return cachedDeviceInfo;
};

/**
 * Checks if Web Speech API is available.
 * This check is synchronous and safe to call anytime.
 */
export const isSpeechRecognitionSupported = (): boolean => {
  if (typeof window === 'undefined') return false;
  // @ts-ignore - Standard API with webkit prefix fallback
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
};

/**
 * Gets the SpeechRecognition constructor.
 */
export const getSpeechRecognitionAPI = (): any => {
  if (typeof window === 'undefined') return null;
  // @ts-ignore - Standard API with webkit prefix fallback
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
};

/**
 * Check microphone permission state without triggering prompt.
 * Returns 'granted', 'denied', 'prompt', or 'unknown'.
 */
export const checkMicrophonePermission = async (): Promise<'granted' | 'denied' | 'prompt' | 'unknown'> => {
  try {
    if (!navigator.permissions?.query) {
      return 'unknown'; // Browser doesn't support permissions API
    }
    const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return result.state as 'granted' | 'denied' | 'prompt';
  } catch {
    // Safari and some browsers don't support microphone permission query
    return 'unknown';
  }
};
