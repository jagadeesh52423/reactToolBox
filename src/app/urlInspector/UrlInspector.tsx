'use client';

import { useMemo, useRef, useState } from 'react';
import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';
import { TrashIcon } from '@/components/shared/Icons';
import { inspectUrl, isTracker, rebuildUrl, type Parameter } from './utils/url';

const example = 'https://example.com/search?q=React+hooks&tag=ui&tag=typescript&utm_source=newsletter#results';
const field = 'tool-field w-full min-w-0 font-mono';

export default function UrlInspector() {
  const [source, setSource] = useState('');
  const [undo, setUndo] = useState<{ source: string; label: string } | null>(null);
  const inspected = useMemo(() => inspectUrl(source), [source]);
  const input = useRef<HTMLTextAreaElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const rows = inspected?.parameters ?? [];
  const trackerCount = rows.filter(isTracker).length;

  function changeSource(value: string) {
    setUndo(null);
    setSource(value);
  }

  function update(parameters: Parameter[], options?: { undoLabel: string; focusIndex?: number }) {
    if (!inspected) return;
    const next = rebuildUrl(inspected.base, inspected.fragment, parameters);
    if (next === source) return;
    setUndo(options ? { source, label: options.undoLabel } : null);
    setSource(next);
    if (options) requestAnimationFrame(() => {
      const target = options.focusIndex === undefined
        ? undoButton.current
        : document.getElementById('key-' + options.focusIndex) ?? document.getElementById('add-parameter');
      target?.focus();
    });
  }

  function undoQueryChange() {
    if (!undo) return;
    changeSource(undo.source);
    document.getElementById('add-parameter')?.focus();
  }

  const components = inspected ? [
    { label: 'Protocol', value: inspected.url.protocol.slice(0, -1) },
    { label: 'Hostname', value: inspected.url.hostname, copyable: true },
    { label: 'Port', value: inspected.url.port || 'Default' },
    { label: 'Path', value: inspected.url.pathname, copyable: true },
    { label: 'Fragment', value: inspected.fragment.slice(1) || '—', copyable: inspected.fragment.length > 1 },
  ] : [];

  return (
    <section className="tool-page min-h-[var(--tool-content-height)] p-3 sm:p-4">
      <div className="mx-auto grid min-w-0 max-w-6xl gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Edit query parameters in place. The URL stays in this tab and is never opened or saved.
        </p>
        <section className="tool-panel min-w-0 space-y-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="source-url" className="text-sm font-semibold">URL</label>
            <div className="flex flex-wrap gap-2">
              {!source && (
                <button type="button" className="tool-primary" onClick={() => changeSource(example)}>Try example</button>
              )}
              <button
                type="button"
                className="tool-secondary"
                disabled={!source}
                onClick={() => { changeSource(''); input.current?.focus(); }}
              >
                Clear
              </button>
              <CopyButton text={source.trim()} label="Copy URL" disabled={!inspected} />
            </div>
          </div>
          <textarea
            id="source-url"
            ref={input}
            className={`${field} block resize-y`}
            value={source}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            onChange={(event) => changeSource(event.target.value)}
            rows={3}
            placeholder="https://example.com/search?q=hello+world"
            aria-invalid={Boolean(source && !inspected)}
            aria-describedby="source-url-status"
          />
          <p id="source-url-status" role="status" className="text-sm text-slate-600 dark:text-slate-300">
            {source && !inspected
              ? 'Enter a full URL starting with https:// or http://.'
              : inspected
                ? 'Changes below update this URL automatically.'
                : 'Paste a URL or try the example.'}
          </p>
        </section>

        {inspected && (
          <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,30%)]">
            <section className="tool-panel min-w-0">
              <PanelHeader title={`Query parameters (${rows.length})`}>
                {trackerCount > 0 && (
                  <button
                    type="button"
                    className="tool-secondary"
                    onClick={() => update(rows.filter(row => !isTracker(row)), { undoLabel: 'Undo tracking removal' })}
                  >
                    Remove tracking tags ({trackerCount})
                  </button>
                )}
                {undo && (
                  <button ref={undoButton} type="button" className="tool-secondary" onClick={undoQueryChange}>
                    {undo.label}
                  </button>
                )}
              </PanelHeader>
              <div className="space-y-3 p-3 sm:p-4">
                {rows.length > 0 ? (
                  <>
                    <div aria-hidden="true" className="hidden grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.25rem] gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 sm:grid">
                      <span>Key</span>
                      <span>Decoded value</span>
                    </div>
                    {rows.map((row, index) => (
                      <div key={index} className="grid grid-cols-[minmax(0,1fr)_2.25rem] gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.25rem]">
                        {(['key', 'value'] as const).map(part => (
                          <input
                            key={part}
                            id={part + '-' + index}
                            className={field}
                            value={row[part]}
                            spellCheck={false}
                            autoCapitalize="none"
                            autoComplete="off"
                            aria-label={`Parameter ${index + 1} ${part}`}
                            placeholder={part === 'key' ? 'Key' : 'Value'}
                            onChange={(event) => update(rows.map((item, rowIndex) =>
                              rowIndex === index ? { key: item.key, value: item.value, [part]: event.target.value } : item
                            ))}
                          />
                        ))}
                        <button
                          type="button"
                          aria-label={`Remove parameter ${index + 1}`}
                          title="Remove parameter"
                          className="tool-secondary col-start-2 row-span-2 row-start-1 self-center px-0 sm:col-start-3 sm:row-span-1"
                          onClick={() => update(rows.filter((_, rowIndex) => index !== rowIndex), {
                            undoLabel: 'Undo parameter removal',
                            focusIndex: Math.min(index, rows.length - 2),
                          })}
                        >
                          <TrashIcon size={16} />
                        </button>
                      </div>
                    ))}
                  </>
                ) : <p className="text-sm text-slate-600 dark:text-slate-400">This URL has no query parameters.</p>}
                <button
                  id="add-parameter"
                  type="button"
                  className="tool-secondary"
                  onClick={() => update([...rows, { key: '', value: '' }], {
                    undoLabel: 'Undo added parameter',
                    focusIndex: rows.length,
                  })}
                >
                  Add parameter
                </button>
              </div>
            </section>
            <section className="tool-panel min-w-0">
              <PanelHeader title="URL components" />
              <dl className="divide-y divide-slate-200 px-3 dark:divide-slate-700 sm:px-4">
                {components.map(({ label, value, copyable }) => (
                  <div key={label} className="py-3">
                    <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</dt>
                    <dd className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 basis-20 break-all font-mono text-sm">{value}</span>
                      {copyable && <CopyButton text={value} ariaLabel={`Copy ${label.toLowerCase()}`} />}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        )}
      </div>
    </section>
  );
}
