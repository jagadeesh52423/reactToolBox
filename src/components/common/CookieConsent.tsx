'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { bootstrapProviders, getEnabledProviders } from '@/lib/analytics/registry';

const STORAGE_KEY = 'cookie-consent';
const CONSENT_EVENT = 'consent-changed';
const REOPEN_EVENT = 'consent-reopen';

type ConsentValue = 'accepted' | 'declined';

export function CookieSettingsButton({ className }: { className: string }) {
  const [configured, setConfigured] = useState(false);

  useEffect(() => {
    bootstrapProviders();
    setConfigured(getEnabledProviders().length > 0);
  }, []);

  if (!configured) return null;

  return (
    <button
      type="button"
      className={className}
      // The button travels with the event so focus can return to it: Safari does not focus clicked buttons.
      onClick={(e) =>
        window.dispatchEvent(new CustomEvent(REOPEN_EVENT, { detail: e.currentTarget }))
      }
    >
      Cookie settings
    </button>
  );
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const declineRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Without analytics there is nothing to consent to.
    bootstrapProviders();
    if (!getEnabledProviders().length) return;

    const reopen = (event: Event) => {
      openerRef.current = (event as CustomEvent<HTMLElement>).detail;
      flushSync(() => setVisible(true));
      declineRef.current?.focus();
    };
    window.addEventListener(REOPEN_EVENT, reopen);

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY) as ConsentValue | null;
      if (stored !== 'accepted' && stored !== 'declined') {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }

    return () => window.removeEventListener(REOPEN_EVENT, reopen);
  }, []);

  const persist = (value: ConsentValue) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Ignore storage failures (private mode, etc.)
    }
    window.dispatchEvent(new Event(CONSENT_EVENT));
    setVisible(false);
    openerRef.current?.focus({ preventScroll: true });
    openerRef.current = null;
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie consent"
      className="fixed bottom-0 inset-x-0 z-50 px-4 pb-4 sm:px-6 sm:pb-6"
    >
      <div className="max-w-3xl mx-auto rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
        <p className="text-sm text-gray-700 dark:text-gray-300 flex-1">
          We use cookies and local storage to remember your preferences. With your consent, we
          also load privacy-respecting analytics to understand which tools are useful. See our{' '}
          <a
            href="/privacy"
            className="underline text-blue-600 dark:text-blue-400 hover:no-underline"
          >
            Privacy Policy
          </a>
          .
        </p>
        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <button
            ref={declineRef}
            type="button"
            onClick={() => persist('declined')}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => persist('accepted')}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
