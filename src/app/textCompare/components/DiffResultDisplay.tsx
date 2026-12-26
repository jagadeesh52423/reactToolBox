'use client';

import React, { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CompareMode, DiffLine, DiffOptions, DiffResult, DiffType, WordDiffResult } from '../models/DiffModels';
import { TextCompareService } from '../services/TextCompareService';
import { CompareSettings, type CompareSettingsProps } from './CompareControls';
import { DiffLineDisplay, lineNumberClass } from './DiffLineDisplay';

interface DiffResultDisplayProps {
  diffResult: DiffResult;
  compareService: TextCompareService;
  compareMode: CompareMode;
  options?: DiffOptions;
  settings?: Pick<CompareSettingsProps, 'onOptionsChange' | 'onCompareModeChange'>;
}

type View = 'split' | 'unified';

interface DisplayRow {
  index: number;
  side?: 'left' | 'right';
}

interface ChangeRange {
  start: number;
  end: number;
}

interface Navigation {
  result: DiffResult;
  page: number;
  change?: number;
  followChange?: boolean;
}

const PAGE_SIZE = 100;
const DEFAULT_OPTIONS: DiffOptions = {};
const VIEWS: View[] = ['split', 'unified'];
const SIDES = ['left', 'right'] as const;
const CHEVRON = 'size-2 border-b-2 border-r-2 border-current';

export function DiffResultDisplay({ diffResult, compareService, compareMode, options = DEFAULT_OPTIONS, settings }: DiffResultDisplayProps) {
  const [view, setView] = useState<View>('split');
  const [changesOnly, setChangesOnly] = useState(false);
  const [wrapLines, setWrapLines] = useState(true);
  const [showWhitespace, setShowWhitespace] = useState(false);
  const [navigation, setNavigation] = useState<Navigation>();
  const scrollRequest = useRef(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const targetRowRef = useRef<HTMLDivElement>(null);

  const projection = useMemo(() => projectRows(diffResult, view, changesOnly), [diffResult, view, changesOnly]);
  const gutterWidth = useMemo(() => {
    const lastLine = Math.max(lastLineNumber(diffResult.left), lastLineNumber(diffResult.right));
    return `${Math.max(3, String(lastLine).length) + 2}ch`;
  }, [diffResult]);
  const cursor = navigation?.result === diffResult ? navigation : undefined;
  const selected = cursor?.change === undefined ? undefined : projection.changes[cursor.change];
  const pageCount = Math.ceil(projection.rows.length / PAGE_SIZE);
  const requestedPage = cursor?.followChange && selected ? Math.floor(selected.start / PAGE_SIZE) : cursor?.page ?? 0;
  const page = Math.min(requestedPage, Math.max(0, pageCount - 1));
  const start = page * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, projection.rows.length);
  const selectedOnPage = selected && selected.start < end && selected.end > start;
  const scrollTarget = selectedOnPage ? Math.max(start, selected.start) : start;
  const firstChange = changeAtOrAfter(projection.changes, start);
  const previousChange = (cursor?.change ?? firstChange) - 1;
  const nextChange = cursor?.change === undefined ? firstChange : cursor.change + 1;

  const rows = useMemo(() => projection.rows.slice(start, end), [projection, start, end]);
  const inlineDiffs = useMemo(() => {
    const results = new Map<number, WordDiffResult>();
    if (compareMode === CompareMode.LINE) return results;

    for (const { index } of rows) {
      const left = diffResult.left[index];
      if (left.type !== DiffType.CHANGED || results.has(index)) continue;
      const right = diffResult.right[index];
      if (compareMode === CompareMode.CHAR) {
        results.set(index, compareService.compareChars(left.text, right.text, options));
      } else if (compareMode === CompareMode.WORD) {
        results.set(index, compareService.compareWords(left.text, right.text, options));
      } else {
        results.set(index, compareService.compareSmart(left.text, right.text, options));
      }
    }
    return results;
  }, [rows, diffResult, compareMode, compareService, options]);

  useLayoutEffect(() => {
    if (!scrollRequest.current) return;
    scrollRequest.current = false;
    const target = targetRowRef.current;
    if (target && toolbarRef.current) {
      target.style.scrollMarginTop = `calc(var(--tool-header-height) + ${toolbarRef.current.offsetHeight}px + 0.5rem)`;
      target.scrollIntoView({ block: 'start' });
    }
  });

  function changePresentation() {
    scrollRequest.current = cursor?.change !== undefined;
    setNavigation({ result: diffResult, page: 0, change: cursor?.change, followChange: true });
  }

  function jumpToChange(change: number) {
    scrollRequest.current = true;
    setNavigation({ result: diffResult, page: 0, change, followChange: true });
  }

  function goToPage(nextPage: number) {
    const nextStart = nextPage * PAGE_SIZE;
    const nextEnd = nextStart + PAGE_SIZE;
    const change = selected && selected.start < nextEnd && selected.end > nextStart
      ? cursor?.change
      : changeAtOrAfter(projection.changes, nextStart);
    scrollRequest.current = true;
    setNavigation({
      result: diffResult,
      page: nextPage,
      change: change !== undefined && projection.changes[change]?.start < nextEnd ? change : undefined,
    });
  }

  return (
    <div className="min-w-0">
      <div ref={toolbarRef} className="tool-toolbar sticky top-[var(--tool-header-height)] z-20 justify-between gap-x-3 gap-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-blue-600" checked={wrapLines} onChange={event => setWrapLines(event.target.checked)} />
            Wrap results
          </label>
          <div role="group" aria-label="Diff view" className="flex items-center gap-1">
            {VIEWS.map((layout) => (
              <button
                key={layout}
                type="button"
                className={`${view === layout ? 'tool-primary' : 'tool-secondary'} px-2 text-xs sm:px-3 sm:text-sm`}
                aria-pressed={view === layout}
                onClick={() => {
                  if (layout === view) return;
                  setView(layout);
                  changePresentation();
                }}
              >
                {layout === 'split' ? 'Split' : 'Unified'}
              </button>
            ))}
          </div>
          <label className="flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs sm:gap-2 sm:text-sm">
            <input
              type="checkbox"
              className="size-4 accent-blue-600"
              checked={changesOnly}
              onChange={(event) => {
                setChangesOnly(event.target.checked);
                changePresentation();
              }}
            />
            Changes only
          </label>
          <details
            className="group sm:relative"
            onKeyDown={(event) => {
              const disclosure = event.currentTarget;
              if (event.key !== 'Escape' || !disclosure.open) return;
              disclosure.open = false;
              disclosure.querySelector('summary')?.focus();
            }}
          >
            <summary
              className="tool-secondary flex cursor-pointer list-none px-2 text-xs sm:px-3 sm:text-sm [&::-webkit-details-marker]:hidden"
              aria-label="Settings"
            >
              Settings
              <span className={`hidden rotate-45 group-open:-rotate-[135deg] sm:block ${CHEVRON}`} aria-hidden="true" />
            </summary>
            <div className="absolute right-3 top-full z-30 mt-1 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900 sm:right-0">
              {settings && <CompareSettings options={options} compareMode={compareMode} {...settings} />}
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm" title="Mark spaces with dots and tabs with arrows">
                <input
                  type="checkbox"
                  className="size-4 accent-blue-600"
                  checked={showWhitespace}
                  onChange={(event) => setShowWhitespace(event.target.checked)}
                />
                Show whitespace
              </label>
            </div>
          </details>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1" role="group" aria-label="Diff navigation">
          {projection.changes.length > 0 && (
            <div className="flex items-center gap-1">
              <NavigationButton label="First change" icon="first" onClick={() => jumpToChange(0)} />
              <NavigationButton label="Previous change" icon="up" disabled={previousChange < 0} onClick={() => jumpToChange(previousChange)} />
              <NavigationButton label="Next change" icon="down" disabled={nextChange >= projection.changes.length} onClick={() => jumpToChange(nextChange)} />
            </div>
          )}
          {pageCount > 1 && (
            <div className="flex items-center gap-1">
              <NavigationButton label="Previous page" icon="left" disabled={page === 0} onClick={() => goToPage(page - 1)} />
              <NavigationButton label="Next page" icon="right" disabled={page === pageCount - 1} onClick={() => goToPage(page + 1)} />
            </div>
          )}
          <span role="status" className="text-xs tabular-nums text-slate-600 dark:text-slate-400 sm:text-sm">
            {projection.rows.length > 0 && `Rows ${start + 1}–${end} of ${projection.rows.length}`}
            {pageCount > 1 && ` · Page ${page + 1} of ${pageCount}`}
            {selectedOnPage && cursor?.change !== undefined && ` · Change ${cursor.change + 1} of ${projection.changes.length}`}
          </span>
        </div>
      </div>

      <div className="min-w-0 p-3 sm:p-4">
        {rows.length === 0 ? (
          <p className="rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300">
            {changesOnly ? 'No changed lines' : 'Both texts are empty'}
          </p>
        ) : (
          <div
            className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
            style={{ '--diff-line-number-width': gutterWidth } as CSSProperties}
            role="group"
            aria-label={view === 'split' ? 'Split diff' : 'Unified diff'}
          >
            {view === 'split' ? (
              <div className="grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50 text-xs font-semibold dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-800 sm:text-sm">
                <div className="px-3 py-2">Original Text</div>
                <div className="px-3 py-2">Modified Text</div>
              </div>
            ) : (
              <div className="flex items-center border-b border-slate-200 bg-slate-50 py-2 font-mono dark:border-slate-700 dark:bg-slate-800">
                <span className={lineNumberClass} title="Original line number">Old</span>
                <span className={lineNumberClass} title="Modified line number">New</span>
                <span className="sr-only">Compared text</span>
              </div>
            )}
            {rows.map(({ index, side }, offset) => {
              const left = diffResult.left[index];
              const right = diffResult.right[index];
              const inline = inlineDiffs.get(index);
              const position = start + offset;
              const active = selectedOnPage && position === scrollTarget;
              return (
                <div
                  key={`${index}-${side ?? 'split'}`}
                  ref={position === scrollTarget ? targetRowRef : undefined}
                  aria-current={active ? 'true' : undefined}
                  className={`border-b border-slate-200 last:border-b-0 dark:border-slate-700 ${side ? '' : 'grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-700'} ${active ? 'relative z-10 outline outline-2 -outline-offset-2 outline-blue-500' : ''}`}
                >
                  {side ? (
                    <DiffLineDisplay
                      line={diffResult[side][index]}
                      lineNumbers={[side === 'left' ? left.lineNumber : 0, side === 'right' || right.type === DiffType.UNCHANGED ? right.lineNumber : 0]}
                      side={side}
                      inlineDiff={inline?.[side]}
                      wrapLines={wrapLines} showWhitespace={showWhitespace}
                    />
                  ) : (
                    <>
                      <DiffLineDisplay line={left} side="left" inlineDiff={inline?.left} wrapLines={wrapLines} showWhitespace={showWhitespace} />
                      <DiffLineDisplay line={right} side="right" inlineDiff={inline?.right} wrapLines={wrapLines} showWhitespace={showWhitespace} />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface NavigationButtonProps {
  label: string;
  icon: keyof typeof CHEVRON_ROTATION;
  disabled?: boolean;
  onClick: () => void;
}

const CHEVRON_ROTATION = {
  first: '-rotate-[135deg]',
  up: '-rotate-[135deg]',
  down: 'rotate-45',
  left: 'rotate-[135deg]',
  right: '-rotate-45',
};

function NavigationButton({ label, icon, disabled, onClick }: NavigationButtonProps) {
  return (
    <button
      type="button"
      className="tool-secondary w-9 px-0 sm:w-auto sm:px-2.5"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="flex flex-col items-center sm:hidden" aria-hidden="true">
        <span className={`${CHEVRON} ${CHEVRON_ROTATION[icon]}`} />
        {icon === 'first' && <span className={`${CHEVRON} ${CHEVRON_ROTATION.first} -mt-1`} />}
      </span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function lastLineNumber(lines: DiffLine[]): number {
  for (let index = lines.length - 1; index >= 0; index--) {
    if (lines[index].type !== DiffType.PLACEHOLDER) return lines[index].lineNumber;
  }
  return 0;
}

function projectRows(diffResult: DiffResult, view: View, changesOnly: boolean) {
  const rows: DisplayRow[] = [];
  const changes: ChangeRange[] = [];
  const { left, right } = diffResult;
  const unchangedRow = (index: number) => left[index].type === DiffType.UNCHANGED && right[index].type === DiffType.UNCHANGED;
  let index = 0;

  while (index < left.length) {
    if (unchangedRow(index)) {
      if (!changesOnly) rows.push({ index, side: view === 'unified' ? 'left' : undefined });
      index++;
      continue;
    }

    const first = index;
    while (index < left.length && !unchangedRow(index)) index++;
    const start = rows.length;
    if (view === 'split') {
      for (let line = first; line < index; line++) rows.push({ index: line });
    } else {
      for (const side of SIDES) {
        for (let line = first; line < index; line++) {
          if (diffResult[side][line].type !== DiffType.PLACEHOLDER) rows.push({ index: line, side });
        }
      }
    }
    changes.push({ start, end: rows.length });
  }
  return { rows, changes };
}

function changeAtOrAfter(changes: ChangeRange[], position: number): number {
  let low = 0;
  let high = changes.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (changes[middle].end <= position) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}
