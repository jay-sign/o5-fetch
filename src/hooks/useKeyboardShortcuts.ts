import { useEffect, useCallback } from 'react';

export interface KeyboardShortcut {
  key: string;
  ctrl?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
  action: () => void;
  description?: string;
}

/**
 * Global keyboard shortcuts hook
 */
export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[]) {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Don't trigger if user is typing in an input
    const target = e.target as HTMLElement;
    const isInput = target.tagName === 'INPUT' || 
                   target.tagName === 'TEXTAREA' || 
                   target.isContentEditable;
    
    for (const shortcut of shortcuts) {
      const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase();
      const ctrlMatch = shortcut.ctrl ? (e.ctrlKey || e.metaKey) : true;
      const metaMatch = shortcut.meta ? e.metaKey : true;
      const shiftMatch = shortcut.shift ? e.shiftKey : !e.shiftKey;
      const altMatch = shortcut.alt ? e.altKey : !e.altKey;
      
      // For shortcuts with modifiers, allow them even in inputs
      const hasModifier = shortcut.ctrl || shortcut.meta || shortcut.alt;
      
      if (keyMatch && ctrlMatch && metaMatch && shiftMatch && altMatch) {
        if (!isInput || hasModifier) {
          e.preventDefault();
          shortcut.action();
          return;
        }
      }
    }
  }, [shortcuts]);
  
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
}

/**
 * Common shortcut definitions
 */
export const SHORTCUT_KEYS = {
  NEW_CHAT: { key: 'n', ctrl: true, description: 'New chat' },
  STOP_GENERATION: { key: 'Escape', description: 'Stop generation' },
  FOCUS_INPUT: { key: '/', description: 'Focus input' },
  TOGGLE_SIDEBAR: { key: 'b', ctrl: true, description: 'Toggle sidebar' },
  SEARCH_CHATS: { key: 'k', ctrl: true, description: 'Search chats' },
} as const;
