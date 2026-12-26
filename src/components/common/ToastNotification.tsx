'use client';

import { useEffect, useState } from 'react';
import { CheckIcon, AlertCircleIcon, InfoIcon, XIcon } from '@/components/shared/Icons';

export interface ToastConfig {
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  duration?: number;
}

interface ToastNotificationProps {
  toast: ToastConfig | null;
  onClose: () => void;
  action?: { label: string; onClick: () => void };
}

export default function ToastNotification({ toast, onClose, action }: ToastNotificationProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    if (toast) {
      setIsVisible(true);
      setIsLeaving(false);
    } else {
      setIsLeaving(true);
      const timer = setTimeout(() => {
        setIsVisible(false);
        setIsLeaving(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  if (!isVisible && !toast) return null;

  const getStyles = () => {
    switch (toast?.type) {
      case 'success':
        return {
          bg: 'bg-emerald-50 dark:bg-slate-900 border-emerald-300 dark:border-emerald-500/40',
          icon: 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/20',
          text: 'text-emerald-800 dark:text-emerald-300',
        };
      case 'error':
        return {
          bg: 'bg-red-50 dark:bg-slate-900 border-red-300 dark:border-red-500/40',
          icon: 'text-red-700 dark:text-red-400 bg-red-500/20',
          text: 'text-red-800 dark:text-red-300',
        };
      case 'warning':
        return {
          bg: 'bg-amber-50 dark:bg-slate-900 border-amber-300 dark:border-amber-500/40',
          icon: 'text-amber-700 dark:text-amber-400 bg-amber-500/20',
          text: 'text-amber-800 dark:text-amber-300',
        };
      case 'info':
      default:
        return {
          bg: 'bg-blue-50 dark:bg-slate-900 border-blue-300 dark:border-blue-500/40',
          icon: 'text-blue-700 dark:text-blue-400 bg-blue-500/20',
          text: 'text-blue-800 dark:text-blue-300',
        };
    }
  };

  const getIcon = () => {
    switch (toast?.type) {
      case 'success':
        return <CheckIcon size={16} />;
      case 'error':
        return <AlertCircleIcon size={16} />;
      case 'warning':
        return <AlertCircleIcon size={16} />;
      case 'info':
      default:
        return <InfoIcon size={16} />;
    }
  };

  const styles = getStyles();

  return (
    <div
      role={toast?.type === 'error' ? 'alert' : 'status'}
      aria-atomic="true"
      className={`
        fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 sm:max-w-md z-50
        flex items-center gap-3 px-4 py-3 rounded-xl
        border backdrop-blur-sm shadow-2xl
        transform transition-all duration-300 ease-out
        ${styles.bg}
        ${toast && !isLeaving
          ? 'translate-y-0 opacity-100 scale-100'
          : 'translate-y-4 opacity-0 scale-95'
        }
      `}
    >
      <div className={`p-2 rounded-lg ${styles.icon}`}>
        {getIcon()}
      </div>
      <span className={`min-w-0 break-words font-medium text-sm ${styles.text}`}>
        {toast?.message}
      </span>
      {toast && action && (
        <button type="button" className="tool-secondary shrink-0" onClick={action.onClick}>{action.label}</button>
      )}
      <button
        onClick={onClose}
        className="ml-2 p-1 rounded-lg text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 hover:bg-gray-200/50 dark:hover:bg-slate-700/50 transition-colors"
        aria-label="Close notification"
      >
        <XIcon size={14} />
      </button>
    </div>
  );
}
