import { useState, useCallback, useEffect } from 'react';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';

export const JSON_SEARCH_SHORTCUT = 'Ctrl/⌘+Shift+K';

export interface UseCommandPaletteReturn {
  isOpen: boolean;
  mode: 'search' | 'filter' | 'navigate';
  navigateText: string;
  setNavigateText: (text: string) => void;
  open: (mode?: 'search' | 'filter' | 'navigate') => void;
  close: () => void;
  toggle: () => void;
  setMode: (mode: 'search' | 'filter' | 'navigate') => void;
}

export function useCommandPalette(): UseCommandPaletteReturn {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setModeInternal] = useState<'search' | 'filter' | 'navigate'>('search');
  const [navigateText, setNavigateText] = useState('');

  const setMode = useCallback((newMode: 'search' | 'filter' | 'navigate') => {
    setModeInternal(newMode);
    if (newMode !== 'navigate') {
      setNavigateText('');
    }
  }, []);

  const open = useCallback((newMode?: 'search' | 'filter' | 'navigate') => {
    setIsOpen(true);
    if (newMode) setMode(newMode);
  }, [setMode]);

  const close = useCallback(() => {
    setIsOpen(false);
    setNavigateText('');
  }, []);

  const toggle = useCallback(() => {
    setIsOpen(prev => !prev);
  }, []);

  useKeyboardShortcut('k', toggle, { ctrl: true, shift: true });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, close]);

  return { isOpen, mode, navigateText, setNavigateText, open, close, toggle, setMode };
}
