'use client';

import { useEffect, useRef, useState } from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import { stringifyExact } from '@/lib/exactJson';
import { decodeJwt, describeTimeClaims } from './utils/jwt';

function inspect(token: string) {
  if (!token.trim()) return null;
  try {
    const { header, payload } = decodeJwt(token);
    return { header: stringifyExact(header, 2), payload: stringifyExact(payload, 2), times: describeTimeClaims(payload) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Unable to decode this token.' };
  }
}

export default function JwtDecoder() {
  const input = useRef<HTMLTextAreaElement>(null);
  const [token, setToken] = useState('');
  const [, setTick] = useState(0);
  const result = inspect(token);
  const showsTimes = Boolean(result?.times?.length);

  // Keeps "expires 5 minutes from now" true while the page stays open.
  useEffect(() => {
    if (!showsTimes) return;
    const id = setInterval(() => setTick(tick => tick + 1), 1000);
    return () => clearInterval(id);
  }, [showsTimes]);

  return (
    <section className="tool-page min-h-[var(--tool-content-height)] p-3 sm:p-4">
      <div className="mx-auto grid min-w-0 max-w-6xl gap-4">
        <p id="jwt-warning" className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          <strong>Decoding does not verify the signature or establish trust.</strong>{' '}
          Anyone can fabricate claims. Never use this output to authenticate a user or grant access.
        </p>
        <section className="tool-panel min-w-0 space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="jwt" className="text-sm font-semibold">Compact JWT</label>
            <button type="button" className="tool-secondary" disabled={!token}
              onClick={() => { setToken(''); input.current?.focus(); }}>
              Clear
            </button>
          </div>
          <textarea id="jwt" ref={input} rows={4} className="tool-field block w-full resize-y break-all font-mono"
            placeholder="header.payload.signature" autoComplete="off" autoCapitalize="none" autoCorrect="off"
            spellCheck={false} value={token} onChange={event => setToken(event.target.value)}
            aria-invalid={Boolean(result?.error)} aria-describedby="jwt-warning jwt-status" />
          <p id="jwt-status" role="status" className={result?.error ? 'text-sm text-red-700 dark:text-red-300' : 'text-sm'}>
            {result?.error ?? 'Decoded locally in this tab. This tool never saves or sends your token.'}
          </p>
        </section>
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          {(['header', 'payload'] as const).map(part => (
            <section key={part} className="tool-panel min-w-0">
              <PanelHeader title={part === 'header' ? 'Header (unverified)' : 'Payload (unverified)'} />
              <pre className="max-h-[60vh] min-h-32 overflow-auto whitespace-pre-wrap break-all p-4 text-sm">
                {result?.[part] ?? '—'}
              </pre>
              {part === 'payload' && showsTimes && (
                <dl className="space-y-1 border-t border-slate-200 p-4 text-sm dark:border-slate-700">
                  {result?.times?.map(({ claim, text }) => (
                    <div key={claim} className="flex gap-2">
                      <dt className="font-mono">{claim}</dt>
                      <dd className="min-w-0 break-words">{text}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
