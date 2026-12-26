import type { AnalyticsProvider } from '../types';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [disableFlag: `ga-disable-${string}`]: boolean | undefined;
  }
}

// GA4 sets its cookies on the highest domain it can, so try the host and every parent of it.
function deleteGaCookies(): void {
  const labels = window.location.hostname.split('.');
  const domains = ['', ...labels.map((_, i) => `; domain=${labels.slice(i).join('.')}`)];
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const domain of domains) document.cookie = `${name}=; max-age=0; path=/${domain}`;
  }
}

// Tools take input from the query (`/base64?input=`), so Google must never get the query or the hash.
function pageAddress(): string {
  return window.location.origin + window.location.pathname;
}

function cleanReferrer(): string {
  const { referrer } = document;
  return referrer.startsWith(`${window.location.origin}/`) ? referrer.split(/[?#]/)[0] : referrer;
}

export function createGa4Provider(measurementId: string): AnalyticsProvider {
  // Google's opt-out flag: gtag.js checks it before it sends a hit or sets a cookie.
  const disableFlag = `ga-disable-${measurementId}` as const;
  let loaded = false;
  let lastCounted: string | null = null;

  // `set` and not event parameters: the events that Google's script sends by itself use it too.
  const setPage = () =>
    window.gtag?.('set', {
      page_location: pageAddress(),
      page_referrer: lastCounted ?? cleanReferrer(),
    });

  return {
    name: 'ga4',

    load() {
      if (typeof window === 'undefined' || !measurementId) return;
      window[disableFlag] = false;
      if (loaded) return;

      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.appendChild(script);

      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        // Google's script ignores plain arrays: this must push `arguments`.
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer!.push(arguments);
      };
      setPage();
      window.gtag('js', new Date());
      window.gtag('config', measurementId, { anonymize_ip: true, send_page_view: false });

      loaded = true;
    },

    stop() {
      if (typeof window === 'undefined') return;
      window[disableFlag] = true;
      deleteGaCookies();
    },

    pageview() {
      if (typeof window === 'undefined' || !window.gtag || window[disableFlag]) return;
      setPage();
      window.gtag('event', 'page_view');
      lastCounted = pageAddress();
    },

    event(name: string, props?: Record<string, unknown>) {
      if (typeof window === 'undefined' || !window.gtag || window[disableFlag]) return;
      window.gtag('event', name, props ?? {});
    },
  };
}
