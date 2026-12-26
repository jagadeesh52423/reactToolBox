'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { bootstrapProviders, getEnabledProviders } from '@/lib/analytics/registry';

const STORAGE_KEY = 'cookie-consent';
const CONSENT_EVENT = 'consent-changed';

function readConsent(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export default function AnalyticsLoader() {
  const pathname = usePathname();

  // Runs again on every move to another page, so each page opened with consent is counted once.
  useEffect(() => {
    bootstrapProviders();
    let counted = false;

    const applyConsent = () => {
      if (readConsent() !== 'accepted') {
        // Also without a stored choice: it may have been cleared or blocked after the script loaded.
        getEnabledProviders().forEach((provider) => provider.stop());
        return;
      }
      for (const provider of getEnabledProviders()) {
        provider.load();
        if (!counted) provider.pageview();
      }
      counted = true;
    };

    applyConsent();
    // 'storage': the choice changed in another tab. 'pageshow': this page came back from the back/forward cache.
    const events = [CONSENT_EVENT, 'storage', 'pageshow'];
    // Capture, so that a withdrawal is applied before Google's own listeners run.
    events.forEach((name) => window.addEventListener(name, applyConsent, true));
    return () => events.forEach((name) => window.removeEventListener(name, applyConsent, true));
  }, [pathname]);

  return null;
}
