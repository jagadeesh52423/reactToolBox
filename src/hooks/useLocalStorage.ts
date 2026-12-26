'use client';

import { useState, useCallback, useEffect } from 'react';

const MAX_LENGTH = 1_048_576;
// Values the browser could not take. They last until a reload, also across a visit to another tool.
const unsaved = new Map<string, unknown>();
const NOTICE_ID = 'storage-notice';

function persist(key: string, value: unknown) {
  try {
    const serialized = JSON.stringify(value);
    if (serialized.length <= MAX_LENGTH) {
      window.localStorage.setItem(key, serialized);
      if (unsaved.delete(key) && !unsaved.size) document.getElementById(NOTICE_ID)?.remove();
      return;
    }
  } catch {
    // Quota exceeded or serialization error
  }
  if (!unsaved.has(key)) showNotSavedNotice();
  unsaved.set(key, value);
  // Every tool stores its input as a string. An older text would mislead after a reload; an older list or setting is nearly right.
  if (typeof value !== 'string') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage is blocked, so there is no older value either
  }
}

// Built by hand: the hook has about 16 callers and no component of its own to draw in.
function showNotSavedNotice() {
  if (document.getElementById(NOTICE_ID)) return;
  const notice = document.createElement('div');
  notice.id = NOTICE_ID;
  notice.setAttribute('role', 'alert');
  notice.style.cssText = 'position:fixed;top:4.5rem;right:1rem;left:1rem;margin-left:auto;max-width:26rem;z-index:60;display:flex;gap:0.75rem;align-items:center;padding:0.75rem 1rem;border:1px solid #d97706;border-radius:0.75rem;background:#fffbeb;color:#78350f;font-size:0.875rem;box-shadow:0 10px 25px rgb(0 0 0 / 0.2)';
  notice.textContent = 'This could not be saved in your browser: it is too large, or storage is full. It will not survive a reload.';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close notification');
  close.style.cssText = 'font-size:1.25rem;min-width:2rem;min-height:2rem';
  close.onclick = () => notice.remove();
  notice.append(close);
  document.body.append(notice);
}

export function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(initialValue);

  // Sync from localStorage after hydration to avoid SSR mismatch
  useEffect(() => {
    if (unsaved.has(key)) {
      setStoredValue(unsaved.get(key) as T);
      return;
    }
    try {
      const item = window.localStorage.getItem(key);
      if (item) {
        setStoredValue(JSON.parse(item) as T);
      }
    } catch {
      // Ignore parse errors
    }
  }, [key]);

  const setValue = useCallback((value: T | ((prev: T) => T)) => {
    setStoredValue(prev => {
      const valueToStore = value instanceof Function ? value(prev) : value;
      // React may run this updater twice; persist() gives the same result both times.
      persist(key, valueToStore);
      return valueToStore;
    });
  }, [key]);

  return [storedValue, setValue];
}
