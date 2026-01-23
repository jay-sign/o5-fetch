import { useState, useCallback, useRef, useEffect } from 'react';

const STORAGE_QUOTA_ERROR = 'QuotaExceededError';

/**
 * Safe localStorage wrapper with quota handling and debounced writes
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  debounceMs: number = 500
): [T, (value: T | ((prev: T) => T)) => void, { error: Error | null; clear: () => void }] {
  const [error, setError] = useState<Error | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pendingValueRef = useRef<T | null>(null);
  
  // Initialize state from localStorage
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = localStorage.getItem(key);
      if (item) {
        return JSON.parse(item);
      }
    } catch (e) {
      console.warn(`Error reading localStorage key "${key}":`, e);
    }
    return initialValue;
  });
  
  // Debounced save to localStorage
  const saveToStorage = useCallback((value: T) => {
    try {
      const serialized = JSON.stringify(value);
      localStorage.setItem(key, serialized);
      setError(null);
    } catch (e) {
      const err = e as Error;
      console.error(`Error saving to localStorage key "${key}":`, err);
      setError(err);
      
      // If quota exceeded, try to clean up old data
      if (err.name === STORAGE_QUOTA_ERROR || err.message.includes('quota')) {
        console.warn('Storage quota exceeded. Consider cleaning up old conversations.');
      }
    }
  }, [key]);
  
  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        // Save any pending value before unmount
        if (pendingValueRef.current !== null) {
          saveToStorage(pendingValueRef.current);
        }
      }
    };
  }, [saveToStorage]);
  
  // Setter with debounced persistence
  const setValue = useCallback((value: T | ((prev: T) => T)) => {
    setStoredValue(prev => {
      const newValue = value instanceof Function ? value(prev) : value;
      
      // Store pending value
      pendingValueRef.current = newValue;
      
      // Debounce localStorage write
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      
      timeoutRef.current = setTimeout(() => {
        if (pendingValueRef.current !== null) {
          saveToStorage(pendingValueRef.current);
          pendingValueRef.current = null;
        }
      }, debounceMs);
      
      return newValue;
    });
  }, [debounceMs, saveToStorage]);
  
  // Clear storage
  const clear = useCallback(() => {
    try {
      localStorage.removeItem(key);
      setStoredValue(initialValue);
      setError(null);
    } catch (e) {
      console.error(`Error clearing localStorage key "${key}":`, e);
    }
  }, [key, initialValue]);
  
  return [storedValue, setValue, { error, clear }];
}

/**
 * Get storage usage info
 */
export function getStorageUsage(): { used: number; available: number; percentUsed: number } {
  try {
    let used = 0;
    for (let key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        used += localStorage.getItem(key)?.length || 0;
      }
    }
    // Estimate ~5MB limit
    const available = 5 * 1024 * 1024;
    return {
      used: used * 2, // UTF-16 characters
      available,
      percentUsed: (used * 2 / available) * 100,
    };
  } catch {
    return { used: 0, available: 0, percentUsed: 0 };
  }
}
