'use client';

import { useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import StepTabs from '@/components/common/StepTabs';
import { getConversionExample } from '@/app/csvConverter/utils/conversionExample';
import { cellText, detectSource, readSheet, type Delimiter, type Sheet, type SourceFormat, type TargetFormat } from '../utils/tableConversion';
import { hasLineBreaks } from '../utils/textTable';
import { DEFAULT_WIDTH } from '../utils/columnWidths';
import { moveItem, canReorder, reorderSheet, type ReorderAxis } from '../utils/reorderSheet';
import DelimiterSelect, { delimiterLabel } from './DelimiterSelect';
import TableGrid, { COLUMN_PAGE_SIZE, ROW_PAGE_SIZE } from './TableGrid';
import TableOutput from './TableOutput';

const PANEL = 'tool-panel flex min-w-0 flex-col overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';
const MARKDOWN_EXAMPLE = [
  '| Service | Environment | Status |',
  '| --- | --- | --- |',
  '| API | Production | Healthy |',
  '| Worker | Staging | Paused |',
].join('\n');
const STEPS = ['Editor', 'Table', 'Output'] as const;
const INPUT_FORMATS: Record<SourceFormat, string> = { auto: 'Auto detect', csv: 'CSV', json: 'JSON', yaml: 'YAML', text: 'Text table' };

type Step = typeof STEPS[number];
type InputDelimiter = Delimiter | 'auto';
type ConcreteSource = Exclude<SourceFormat, 'auto'>;
type Draft = { input: string; format: SourceFormat; delimiter: InputDelimiter };
type Source = { draft: Draft; format: ConcreteSource; delimiter: Delimiter };
type Work = { sheet: Sheet; source: Source | null; edited?: boolean };
type Previous = {
  draft: Draft;
  work: Work;
  format: TargetFormat | '';
  delimiter: Delimiter;
  rowPage: number;
  columnPage: number;
  widths: number[];
  scroll: { top: number; left: number };
};

// Outlives the component, so the table and the open step are still there after a visit to another tool.
let kept: { work: Work | null; step: Step } = { work: null, step: 'Editor' };
const warnBeforeUnload = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  event.returnValue = '';
};

// The warning stays on while another tool is open, because a reload there loses the edits too.
function keepWork(work: Work | null, step: Step) {
  kept = { work, step };
  window[work?.edited ? 'addEventListener' : 'removeEventListener']('beforeunload', warnBeforeUnload);
}

function resolvedSource(draft: Draft, detected: ReturnType<typeof detectSource>): Source {
  return {
    draft,
    format: draft.format === 'auto' ? detected.format : draft.format,
    delimiter: draft.delimiter === 'auto' ? detected.delimiter : draft.delimiter,
  };
}

function outputFormat(work: Work, preference: TargetFormat | ''): TargetFormat {
  if (work.sheet.shape === 'raw') {
    if (preference === 'json' || preference === 'yaml') return preference;
    return work.source?.format === 'json' ? 'yaml' : 'json';
  }
  if (preference) return preference;
  switch (work.source?.format) {
    case 'csv': return 'json';
    case 'json':
    case 'yaml': return 'csv';
    default: return 'box';
  }
}

function reverseTarget(source: Source | null): TargetFormat {
  if (!source) return 'box';
  if (source.format !== 'text') return source.format;
  const text = source.draft.input.trimStart();
  if (text.startsWith('+')) return 'ascii';
  if (/^[┌╔┏]/.test(text)) return 'box';
  return 'markdown';
}

function matchesTextTable(original: Sheet, parsed: Sheet) {
  return original.headers.length === parsed.headers.length
    && original.headers.every((header, index) => header === parsed.headers[index])
    && original.rows.length === parsed.rows.length
    && original.rows.every((row, i) => row.every((cell, j) => cellText(cell) === parsed.rows[i][j]));
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const insertAt = <T,>(list: T[], index: number, item: T) => [...list.slice(0, index), item, ...list.slice(index)];
const removeAt = <T,>(list: T[], index: number) => list.filter((_, position) => position !== index);
const clampPage = (page: number, count: number, size: number) => Math.min(page, Math.max(0, Math.ceil(count / size) - 1));

export default function TextTableTool() {
  const [input, setInput] = useLocalStorage<string>('reactToolBox_textTable_input', '');
  const [inputFormat, setInputFormat] = useLocalStorage<SourceFormat>('reactToolBox_textTable_inputFormat', 'auto');
  const [inputDelimiter, setInputDelimiter] = useLocalStorage<InputDelimiter>('reactToolBox_textTable_inputDelimiter', 'auto');
  const [format, setFormat] = useLocalStorage<TargetFormat | ''>('reactToolBox_textTable_format', '');
  const [delimiter, setDelimiter] = useLocalStorage<Delimiter>('reactToolBox_textTable_outputDelimiter', ',');
  const [separatorEveryRow, setSeparatorEveryRow] = useLocalStorage<boolean>('reactToolBox_textTable_separators', true);
  const [maxWidth, setMaxWidth] = useLocalStorage<number>('reactToolBox_textTable_maxWidth', 0);
  const [legacyInput] = useLocalStorage<string>('reactToolBox_csvConverter_input', '');
  const [legacyFormat] = useLocalStorage<'csv' | 'json' | 'yaml'>('reactToolBox_csvConverter_inputFmt', 'csv');
  const [legacyTarget] = useLocalStorage<'csv' | 'json' | 'yaml'>('reactToolBox_csvConverter_outputFmt', 'json');
  const [confirmLegacy, setConfirmLegacy] = useState(false);
  const [work, setWork] = useState<Work | null>(kept.work);
  const [outputWork, setOutputWork] = useState<Work | null>(kept.step === 'Output' ? kept.work : null);
  const [previous, setPrevious] = useState<Previous | null>(null);
  const [parseError, setParseError] = useState('');
  const [step, setStep] = useState<Step>(kept.step);
  const [rowPage, setRowPage] = useState(0);
  const [columnPage, setColumnPage] = useState(0);
  const [columnWidths, setColumnWidths] = useState<number[]>([]);
  const widths = work?.sheet.headers.map((_, index) => columnWidths[index] ?? DEFAULT_WIDTH) ?? [];
  const gridScroll = useRef({ top: 0, left: 0 });
  const workspaceId = useId();
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const panels = useRef<Partial<Record<Step, HTMLDivElement | null>>>({});
  const focusPanel = useRef(false);

  const hasInput = input.trim().length > 0;
  const hasTable = work !== null && work.sheet.shape !== 'raw';
  const hasTypedCells = useMemo(() => {
    if (work?.source?.format !== 'json' && work?.source?.format !== 'yaml') return false;
    return work.sheet.rows.some(row => row.some(value => value !== undefined && typeof value !== 'string'));
  }, [work]);
  const hasLegacyDraft = typeof legacyInput === 'string' && legacyInput.trim().length > 0 && legacyInput !== input;
  const draft = { input, format: inputFormat, delimiter: inputDelimiter };
  const processedDraft = work?.source?.draft;
  const sameDraft = processedDraft?.input === input && processedDraft.format === inputFormat && processedDraft.delimiter === inputDelimiter;
  const replacingWork = work !== null && hasInput && !sameDraft;
  const deferredInput = useDeferredValue(input);
  const detected = useMemo(() => detectSource(deferredInput), [deferredInput]);
  const sourcePreview = resolvedSource(draft, detected);
  const errorId = `${workspaceId}-parse-error`;

  useEffect(() => keepWork(work, step), [work, step]);

  useLayoutEffect(() => {
    if (focusPanel.current) {
      panels.current[step]?.focus();
      focusPanel.current = false;
    }
  }, [step]);

  const isEnabled = (name: Step) => name === 'Editor' || (name === 'Table' ? hasTable : work !== null);

  const openStep = (nextStep: Step, moveFocusToPanel = false, nextWork = work) => {
    if (nextStep === 'Output') setOutputWork(nextWork);
    setStep(nextStep);
    if (nextStep !== step) focusPanel.current = moveFocusToPanel;
  };

  const panelProps = (panel: Step) => ({
    id: `${workspaceId}-${panel}-panel`,
    role: 'tabpanel',
    'aria-labelledby': `${workspaceId}-${panel}-tab`,
    hidden: step !== panel,
    className: step === panel ? PANEL : 'hidden',
    tabIndex: 0,
    ref: (element: HTMLDivElement | null) => { panels.current[panel] = element; },
  });

  const resetGrid = () => {
    setColumnWidths([]);
    setRowPage(0);
    setColumnPage(0);
    gridScroll.current = { top: 0, left: 0 };
  };

  const applyDraft = (next: Draft) => {
    if (next.input !== input) setInput(next.input);
    if (next.format !== inputFormat) setInputFormat(next.format);
    if (next.delimiter !== inputDelimiter) setInputDelimiter(next.delimiter);
    setParseError('');
    setConfirmLegacy(false);
  };

  const changeDraft = (changes: Partial<Draft>) => {
    applyDraft({ ...draft, ...changes });
    setPrevious(null);
  };

  const loadLegacy = () => {
    changeDraft({ input: legacyInput, format: legacyFormat, delimiter: 'auto' });
    setFormat(legacyTarget);
    editorRef.current?.focus();
  };

  const process = (direct: boolean) => {
    try {
      let next = work;
      if (!sameDraft || !next) {
        const source = resolvedSource(draft, detectSource(input));
        next = { source, sheet: readSheet(input, source.format, source.delimiter) };
        setWork(next);
        setPrevious(null);
        resetGrid();
      }
      setParseError('');
      openStep(direct || next.sheet.shape === 'raw' ? 'Output' : 'Table', true, next);
    } catch (error) {
      setParseError(errorMessage(error, 'Could not read this input.'));
    }
  };

  const handleNew = () => {
    setParseError('');
    setPrevious(null);
    setWork({ sheet: { headers: ['Column 1', 'Column 2'], rows: [['', '']], shape: 'array' }, source: null });
    resetGrid();
    openStep('Table', true);
  };

  const updateSheet = (update: (sheet: Sheet) => Sheet) => {
    setPrevious(null);
    setWork((current) => {
      if (!current) return current;
      const sheet = update(current.sheet);
      return sheet === current.sheet ? current : { ...current, sheet, edited: true };
    });
  };

  const updateHeader = (column: number, value: string) =>
    updateSheet((sheet) => ({ ...sheet, headers: sheet.headers.map((header, index) => index === column ? value : header) }));
  const updateCell = (row: number, column: number, value: string) =>
    updateSheet((sheet) => ({ ...sheet, rows: sheet.rows.map((values, index) => index === row ? values.map((cell, position) => position === column ? value : cell) : values) }));
  const insertRow = (row: number) =>
    updateSheet((sheet) => ({ ...sheet, rows: insertAt(sheet.rows, row, sheet.headers.map(() => '')) }));
  const deleteRow = (row: number) =>
    updateSheet((sheet) => ({ ...sheet, rows: removeAt(sheet.rows, row) }));
  const move = (axis: ReorderAxis, from: number, delta: number) => {
    const target = from + delta;
    if (!work || !canReorder(work.sheet, axis, from, target)) return;

    updateSheet((sheet) => reorderSheet(sheet, axis, from, target));
    if (axis === 'row') setRowPage(Math.floor(target / ROW_PAGE_SIZE));
    else {
      setColumnWidths(moveItem(widths, from, target));
      setColumnPage(Math.floor(target / COLUMN_PAGE_SIZE));
    }
  };
  const insertColumn = (column: number) => {
    setColumnWidths(insertAt(widths, column, DEFAULT_WIDTH));
    updateSheet((sheet) => {
      let number = sheet.headers.length + 1;
      const headers = new Set(sheet.headers);
      while (headers.has(`Column ${number}`)) number += 1;
      return { ...sheet, headers: insertAt(sheet.headers, column, `Column ${number}`), rows: sheet.rows.map((row) => insertAt(row, column, '')) };
    });
  };
  const deleteColumn = (column: number) => {
    if (widths.length > 1) setColumnWidths(removeAt(widths, column));
    updateSheet((sheet) => sheet.headers.length === 1 ? sheet : {
      ...sheet, headers: removeAt(sheet.headers, column), rows: sheet.rows.map((row) => removeAt(row, column)),
    });
  };

  const reverse = (output: string) => {
    if (!outputWork) return;
    const target = outputFormat(outputWork, format);
    if (target === 'slack' || target === 'html') return;
    if ((target === 'box' || target === 'ascii' || target === 'markdown') && hasLineBreaks(outputWork.sheet)) {
      throw new Error('Cannot reliably restore the original line breaks. Reverse from CSV, JSON or YAML instead.');
    }
    const reversedFormat = target === 'csv' || target === 'json' || target === 'yaml' ? target : 'text';
    const reversedDraft: Draft = { input: output, format: reversedFormat, delimiter: target === 'csv' ? delimiter : 'auto' };
    const source = resolvedSource(reversedDraft, detectSource(output));
    const reversedWork = { sheet: readSheet(output, source.format, source.delimiter), source };
    if (source.format === 'text' && !matchesTextTable(outputWork.sheet, reversedWork.sheet)) {
      throw new Error('Reversing this text layout would change cell contents. Try CSV, JSON or YAML.');
    }
    setPrevious({ draft, work: outputWork, format, delimiter, rowPage, columnPage, widths, scroll: gridScroll.current });
    applyDraft(reversedDraft);
    setFormat(reverseTarget(outputWork.source));
    if (outputWork.source?.format === 'csv') setDelimiter(outputWork.source.delimiter);
    setWork(reversedWork);
    resetGrid();
    openStep('Editor', true);
  };

  const undoReverse = () => {
    if (!previous) return;
    applyDraft(previous.draft);
    setFormat(previous.format);
    setDelimiter(previous.delimiter);
    setWork(previous.work);
    setColumnWidths(previous.widths);
    setRowPage(previous.rowPage);
    setColumnPage(previous.columnPage);
    gridScroll.current = previous.scroll;
    setPrevious(null);
    openStep('Output', true, previous.work);
  };

  const loadExample = () => {
    const example = inputFormat === 'auto' || inputFormat === 'text'
      ? MARKDOWN_EXAMPLE
      : getConversionExample(inputFormat, inputDelimiter === 'auto' ? ',' : inputDelimiter);
    changeDraft({ input: example });
    editorRef.current?.focus();
  };

  return (
    <section aria-label="Text table workspace" className="tool-page flex min-w-0 flex-col gap-3 p-3 sm:gap-4 sm:p-4 lg:min-h-[var(--tool-content-height)]">
      <StepTabs label="Text table steps" steps={STEPS} current={step} idPrefix={workspaceId} isEnabled={isEnabled} onSelect={openStep} />

      <div {...panelProps('Editor')}>
        <div className="tool-toolbar shrink-0 rounded-t-[inherit]">
          <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
            Input format
            <select aria-label="Input format" value={inputFormat} onChange={(event) => changeDraft({ format: event.target.value as SourceFormat })} className="tool-field">
              {(Object.keys(INPUT_FORMATS) as SourceFormat[]).map((value) => <option key={value} value={value}>{INPUT_FORMATS[value]}</option>)}
            </select>
          </label>
          {sourcePreview.format === 'csv' && (
            <DelimiterSelect label="Input delimiter" value={inputDelimiter} auto onChange={(value) => changeDraft({ delimiter: value })} />
          )}
          {hasInput && inputFormat === 'auto' && (
            <span className="text-sm text-slate-600 dark:text-slate-300">
              Detected {INPUT_FORMATS[sourcePreview.format]}{sourcePreview.format === 'csv' && ` · ${delimiterLabel(sourcePreview.delimiter)}`}
            </span>
          )}
        </div>
        <div className="tool-toolbar shrink-0">
          <button type="button" onClick={() => process(false)} className="tool-primary" disabled={!hasInput}>{replacingWork ? 'Process and replace table' : 'Process'}</button>
          <button type="button" onClick={() => process(true)} className="tool-secondary" disabled={!hasInput}>{replacingWork ? 'Convert directly and replace table' : 'Convert directly'}</button>
          <button type="button" onClick={handleNew} className="tool-secondary">{work ? 'Replace with empty table' : 'New empty table'}</button>
          {hasInput ? (
            <button type="button" onClick={() => { changeDraft({ input: '' }); editorRef.current?.focus(); }} className="tool-secondary" aria-label="Clear input">Clear</button>
          ) : (
            <button type="button" onClick={loadExample} className="tool-secondary">Load example</button>
          )}
          {hasLegacyDraft && (
            <button type="button" onClick={() => hasInput ? setConfirmLegacy(true) : loadLegacy()} className="tool-secondary">Load saved CSV draft</button>
          )}
          {previous && <button type="button" onClick={undoReverse} className="tool-secondary">Undo reverse</button>}
        </div>
        {confirmLegacy && (
          <div className="tool-toolbar">
            <span className="text-sm">Replace the current editor draft with the saved CSV Converter draft?</span>
            <button type="button" onClick={loadLegacy} className="tool-primary">Replace editor draft</button>
            <button type="button" onClick={() => setConfirmLegacy(false)} className="tool-secondary">Cancel</button>
          </div>
        )}
        <textarea
          ref={editorRef}
          value={input}
          onChange={(event) => changeDraft({ input: event.target.value })}
          placeholder="Paste CSV, JSON, YAML, or a text table"
          spellCheck={false}
          aria-label="Table text input"
          aria-invalid={Boolean(parseError)}
          aria-describedby={parseError ? errorId : undefined}
          className="min-h-[min(50dvh,32rem)] w-full resize-y whitespace-pre bg-transparent p-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
        />
        {parseError && <p id={errorId} role="alert" className="px-3 pb-3 text-sm text-red-700 dark:text-red-300">{parseError}</p>}
      </div>

      <div {...panelProps('Table')}>
        {hasTypedCells && (
          <p className="px-3 pt-2 text-sm text-slate-600 dark:text-slate-300">
            Edited cells become text. Untouched values keep their original types.
          </p>
        )}
        {step === 'Table' && hasTable && work && (
          <TableGrid
            sheet={work.sheet}
            rowPage={{ index: clampPage(rowPage, work.sheet.rows.length, ROW_PAGE_SIZE), setIndex: setRowPage }}
            columnPage={{ index: clampPage(columnPage, work.sheet.headers.length, COLUMN_PAGE_SIZE), setIndex: setColumnPage }}
            widths={widths}
            onWidths={setColumnWidths}
            scroll={gridScroll}
            onHeader={updateHeader}
            onCell={updateCell}
            onInsertRow={insertRow}
            onDeleteRow={deleteRow}
            onMoveRow={(row, delta) => move('row', row, delta)}
            onInsertColumn={insertColumn}
            onDeleteColumn={deleteColumn}
            onMoveColumn={(column, delta) => move('column', column, delta)}
            onOutput={() => openStep('Output', true)}
          />
        )}
      </div>

      <div {...panelProps('Output')}>
        {outputWork && (
          <TableOutput
            panelId={workspaceId}
            sheet={outputWork.sheet}
            format={outputFormat(outputWork, format)}
            delimiter={delimiter}
            separatorEveryRow={separatorEveryRow}
            maxWidth={maxWidth}
            onFormat={setFormat}
            onDelimiter={setDelimiter}
            onSeparator={setSeparatorEveryRow}
            onMaxWidth={setMaxWidth}
            onReverse={reverse}
            onUndoReverse={previous ? undoReverse : undefined}
          />
        )}
      </div>
    </section>
  );
}
