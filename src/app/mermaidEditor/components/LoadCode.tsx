'use client';

import { useId, useRef, useState } from 'react';

export default function LoadCode({ onLoad }: { onLoad: (source: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const readId = useRef(0);
  const id = useId();

  const readFile = async (file: File) => {
    const read = ++readId.current;
    setError('');
    setReading(true);
    try {
      const source = await file.text();
      if (readId.current === read) setDraft(source);
    } catch {
      if (readId.current === read) setError('Could not read this file. Choose another file or paste the code.');
    } finally {
      if (readId.current === read) setReading(false);
    }
  };

  return (
    <>
      <button type="button" className="tool-secondary" onClick={() => {
        dialog.current?.showModal();
        input.current?.focus();
      }}>Load</button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        className="m-auto w-[min(36rem,94vw)] rounded-xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/50 dark:bg-slate-900 dark:text-slate-100"
        onClose={() => {
          readId.current++;
          setDraft('');
          setError('');
          setReading(false);
        }}
      >
        <form className="flex flex-col gap-3" onSubmit={event => {
          event.preventDefault();
          if (reading || !draft.trim()) return;
          onLoad(draft);
          dialog.current?.close();
        }}>
          <h2 id={`${id}-title`} className="font-semibold">Load Mermaid code</h2>
          <label htmlFor={`${id}-file`} className="text-sm">Choose a file or paste your code below.</label>
          <input id={`${id}-file`} type="file" accept=".mmd,.mermaid,.txt,.md" className="min-w-0 text-sm"
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void readFile(file);
            }}
          />
          <textarea ref={input} aria-label="Code to load" className="tool-field h-[min(40vh,18rem)] w-full font-mono"
            placeholder={'flowchart LR\n  A --> B'} spellCheck={false} disabled={reading}
            value={draft} onChange={event => { setDraft(event.target.value); setError(''); }}
          />
          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
          <p className="text-sm">Loading replaces the current code and updates the preview.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="tool-secondary" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" className="tool-primary" disabled={reading || !!error || !draft.trim()}>Load</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
