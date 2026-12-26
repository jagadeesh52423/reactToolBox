'use client';

import { useState } from 'react';
import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';
import { compareChecksum, maxFileMiB, sha256 } from './utils/checksum';

const field = 'tool-field w-full min-w-0 font-mono';

export default function Checksum() {
  const [fileMode, setFileMode] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [expected, setExpected] = useState('');
  const [digest, setDigest] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function invalidate() {
    setDigest('');
    setError('');
  }

  async function calculate() {
    const source = fileMode ? file : text;
    if (source === null) return;
    invalidate();
    setBusy(true);
    try {
      setDigest(await sha256(source));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not calculate the checksum.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tool-page min-h-[var(--tool-content-height)] p-3 sm:p-4">
      <div className="mx-auto grid min-w-0 max-w-6xl gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Calculate SHA-256 in this tab. Text and files stay on your device.
        </p>
        <fieldset disabled={busy} className="tool-panel min-w-0 space-y-3 p-3 sm:p-4">
          <legend className="sr-only">Checksum input</legend>
          <div className="flex gap-2">
            {['Text', 'File'].map(mode => {
              const selected = fileMode === (mode === 'File');
              return (
                <button key={mode} aria-pressed={selected} className={selected ? 'tool-primary' : 'tool-secondary'}
                  onClick={() => {
                    if (selected) return;
                    setFileMode(!fileMode);
                    setFile(null);
                    invalidate();
                  }}>
                  {mode}
                </button>
              );
            })}
          </div>
          {fileMode ? (
            <label className="block space-y-2 text-sm">
              <span>Raw file bytes · Up to {maxFileMiB} MiB</span>
              <input type="file" className={field} onChange={event => {
                setFile(event.target.files?.[0] ?? null);
                invalidate();
              }} />
            </label>
          ) : (
            <label className="block space-y-2 text-sm">
              <span>UTF-8 text · Whitespace included, line endings normalized to LF</span>
              <textarea className={field} rows={6} value={text} spellCheck={false}
                placeholder="Enter text or leave blank to hash an empty string"
                onChange={event => {
                  setText(event.target.value);
                  invalidate();
                }} />
            </label>
          )}
          <button className="tool-primary" disabled={fileMode && !file} onClick={calculate}>
            {busy ? 'Calculating…' : 'Calculate SHA-256'}
          </button>
        </fieldset>
        <section className="tool-panel min-w-0">
          <PanelHeader title="SHA-256 checksum">
            <CopyButton text={digest} disabled={!digest} label="Copy checksum" />
          </PanelHeader>
          <div className="space-y-3 p-3 sm:p-4">
            <p role="status" className="break-all font-mono text-sm">
              {error || digest || (busy ? 'Calculating…' : '—')}
            </p>
            <label className="block space-y-2 text-sm">
              <span>Expected checksum (optional)</span>
              <input className={field} value={expected} spellCheck={false} autoComplete="off"
                placeholder="Paste a SHA-256 hex digest" onChange={event => setExpected(event.target.value)} />
            </label>
            <p role="status" className="text-sm font-semibold">{compareChecksum(expected, digest)}</p>
          </div>
        </section>
      </div>
    </section>
  );
}
