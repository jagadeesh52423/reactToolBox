'use client';

import React, { useMemo, useState } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import PanelHeader from '@/components/common/PanelHeader';
import { parse, render, type OutputFormat, type Table } from '../utils/textTable';

const FORMAT_OPTIONS: { value: OutputFormat; label: string }[] = [
  { value: 'box', label: 'Box drawing' },
  { value: 'ascii', label: 'ASCII' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'csv', label: 'CSV' },
];

const PANEL = 'bg-gradient-to-br from-white to-gray-50 dark:from-slate-900 dark:to-slate-800 rounded-xl border border-gray-200/50 dark:border-slate-700/50 shadow-xl overflow-hidden flex flex-col min-h-0';
const BUTTON = 'px-3 py-1 text-xs font-medium rounded bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-600';
const ICON_BUTTON = 'px-1 text-[11px] leading-4 rounded text-gray-500 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-slate-600';
const CELL = 'w-full min-w-[6rem] px-2 py-1 text-sm font-mono bg-transparent border border-gray-200 dark:border-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:text-slate-100';

const insertAt = <T,>(list: T[], index: number, item: T) => [...list.slice(0, index), item, ...list.slice(index)];
const removeAt = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index);

export default function TextTableTool() {
  const [input, setInput] = useLocalStorage<string>('reactToolBox_textTable_input', '');
  const [format, setFormat] = useLocalStorage<OutputFormat>('reactToolBox_textTable_format', 'box');
  const [separatorEveryRow, setSeparatorEveryRow] = useLocalStorage<boolean>('reactToolBox_textTable_separators', true);
  const [table, setTable] = useState<Table>({ headers: [], rows: [] });
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => render(table, { format, separatorEveryRow }), [table, format, separatorEveryRow]);

  const updateHeader = (col: number, value: string) =>
    setTable((t) => ({ ...t, headers: t.headers.map((h, i) => (i === col ? value : h)) }));
  const updateCell = (row: number, col: number, value: string) =>
    setTable((t) => ({ ...t, rows: t.rows.map((r, i) => (i === row ? r.map((c, j) => (j === col ? value : c)) : r)) }));
  const insertRow = (index: number) => setTable((t) => ({ ...t, rows: insertAt(t.rows, index, t.headers.map(() => '')) }));
  const deleteRow = (index: number) => setTable((t) => ({ ...t, rows: removeAt(t.rows, index) }));
  const moveRow = (index: number, delta: number) =>
    setTable((t) => {
      const target = index + delta;
      if (target < 0 || target >= t.rows.length) return t;
      const rows = [...t.rows];
      [rows[index], rows[target]] = [rows[target], rows[index]];
      return { ...t, rows };
    });
  const insertColumn = (index: number) =>
    setTable((t) => ({ headers: insertAt(t.headers, index, `Column ${t.headers.length + 1}`), rows: t.rows.map((r) => insertAt(r, index, '')) }));
  const deleteColumn = (index: number) =>
    setTable((t) => ({ headers: removeAt(t.headers, index), rows: t.rows.map((r) => removeAt(r, index)) }));

  const handleParse = () => setTable(parse(input));
  const handleNew = () => setTable({ headers: ['Column 1', 'Column 2'], rows: [['', '']] });
  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {
      // Clipboard access denied — nothing to do.
    });
  };

  const hasTable = table.headers.length > 0;

  return (
    <div className="h-[var(--tool-content-height)] flex flex-col bg-gradient-to-br from-gray-50 via-gray-100 to-gray-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="px-6 py-3 flex items-center gap-4 border-b border-gray-200/50 dark:border-slate-700/50 bg-white/30 dark:bg-slate-900/30 flex-wrap">
        <button onClick={handleParse} className="px-4 py-1.5 text-sm font-medium rounded bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50" disabled={!input.trim()}>
          Parse input
        </button>
        <button onClick={handleNew} className={BUTTON}>New empty table</button>
        <div className="flex items-center gap-2">
          <label htmlFor="text-table-format" className="text-sm font-medium text-gray-600 dark:text-slate-400">Output</label>
          <select
            id="text-table-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as OutputFormat)}
            className="px-2 py-1 text-sm rounded border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 dark:text-slate-200"
          >
            {FORMAT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        {(format === 'box' || format === 'ascii') && (
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-400">
            <input type="checkbox" checked={separatorEveryRow} onChange={(e) => setSeparatorEveryRow(e.target.checked)} />
            Separator between every row
          </label>
        )}
      </div>

      <main className="flex-1 p-6 overflow-auto min-h-0 grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-6">
        <div className={PANEL}>
          <PanelHeader title="Input">
            <button onClick={() => setInput('')} className={BUTTON}>Clear</button>
          </PanelHeader>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste a box-drawing (┌─┬─┐), ASCII (+---+), or Markdown table, then click Parse input"
            spellCheck={false}
            aria-label="Table text input"
            className="flex-1 p-4 font-mono text-sm resize-none bg-transparent focus:outline-none dark:text-slate-100 whitespace-pre"
          />
        </div>

        <div className={PANEL}>
          <PanelHeader title="Output">
            <button onClick={handleCopy} disabled={!output} className={`${BUTTON} disabled:opacity-50`}>
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </PanelHeader>
          <pre className="flex-1 p-4 font-mono text-sm overflow-auto dark:text-slate-100">{output || 'Edited table appears here.'}</pre>
        </div>

        <div className={`${PANEL} lg:col-span-2`}>
          <PanelHeader title={hasTable ? `Editor — ${table.rows.length} rows × ${table.headers.length} columns` : 'Editor'}>
            {hasTable && <button onClick={() => insertRow(table.rows.length)} className={BUTTON}>+ Row</button>}
            {hasTable && <button onClick={() => insertColumn(table.headers.length)} className={BUTTON}>+ Column</button>}
          </PanelHeader>
          <div className="flex-1 overflow-auto p-4">
            {!hasTable ? (
              <p className="text-sm text-gray-500 dark:text-slate-400">Parse a table or start a new one to edit it here.</p>
            ) : (
              <table className="border-collapse">
                <thead>
                  <tr>
                    <th />
                    {table.headers.map((header, col) => (
                      <th key={col} className="align-bottom p-0">
                        <div className="flex justify-center gap-1 pb-1">
                          <button onClick={() => insertColumn(col)} className={ICON_BUTTON} title="Insert column left" aria-label="Insert column left">←+</button>
                          <button onClick={() => deleteColumn(col)} className={`${ICON_BUTTON} hover:text-red-500`} title="Delete column" aria-label="Delete column">✕</button>
                          <button onClick={() => insertColumn(col + 1)} className={ICON_BUTTON} title="Insert column right" aria-label="Insert column right">+→</button>
                        </div>
                        <input
                          value={header}
                          onChange={(e) => updateHeader(col, e.target.value)}
                          aria-label={`Header ${col + 1}`}
                          className={`${CELL} font-semibold bg-gray-100 dark:bg-slate-700`}
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      <td className="pr-2 whitespace-nowrap">
                        <button onClick={() => insertRow(rowIndex)} className={ICON_BUTTON} title="Insert row above" aria-label="Insert row above">↑+</button>
                        <button onClick={() => insertRow(rowIndex + 1)} className={ICON_BUTTON} title="Insert row below" aria-label="Insert row below">↓+</button>
                        <button onClick={() => moveRow(rowIndex, -1)} disabled={rowIndex === 0} className={`${ICON_BUTTON} disabled:opacity-30`} title="Move row up" aria-label="Move row up">▲</button>
                        <button onClick={() => moveRow(rowIndex, 1)} disabled={rowIndex === table.rows.length - 1} className={`${ICON_BUTTON} disabled:opacity-30`} title="Move row down" aria-label="Move row down">▼</button>
                        <button onClick={() => deleteRow(rowIndex)} className={`${ICON_BUTTON} hover:text-red-500`} title="Delete row" aria-label="Delete row">✕</button>
                      </td>
                      {row.map((cell, col) => (
                        <td key={col} className="p-0">
                          <input
                            value={cell}
                            onChange={(e) => updateCell(rowIndex, col, e.target.value)}
                            aria-label={`Row ${rowIndex + 1}, column ${col + 1}`}
                            className={CELL}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
