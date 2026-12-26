'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import type { ToastConfig } from '@/components/common/ToastNotification';

export type { ToastConfig };

export function useToast(defaultDuration = 3000) {
  const [toast, setToast] = useState<ToastConfig | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const showToast = useCallback((message: string, type: ToastConfig['type'] = 'success', duration?: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type });
    timerRef.current = setTimeout(() => {
      timerRef.current = undefined;
      setToast(null);
    }, duration ?? defaultDuration);
  }, [defaultDuration]);

  const clearToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = undefined;
    setToast(null);
  }, []);

  return { toast, showToast, clearToast };
}
