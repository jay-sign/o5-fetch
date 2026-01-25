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
 */
export const isSpeechRecognitionSupported = (): boolean => {
  return typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
};

/**
 * Gets the SpeechRecognition constructor.
 */
export const getSpeechRecognitionAPI = (): any => {
  if (!isSpeechRecognitionSupported()) return null;
  // @ts-ignore - Standard API with webkit prefix fallback
  return window.SpeechRecognition || window.webkitSpeechRecognition;
};
