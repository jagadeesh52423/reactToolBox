'use client';
import React, { useState, useCallback, useLayoutEffect, useRef } from 'react';
import DiffViewer from './DiffViewer';
import StructuredDiffViewer from './StructuredDiffViewer';
import JsonEditor from './JsonEditor';
import { compareJson } from '../utils/compareJson';
import { fixCommonJsonIssues } from '../utils/fixJson';
import { parseExact, stringifyExact } from '@/lib/exactJson';
import CompareStatusBar from './CompareStatusBar';
import PanelHeader from '@/components/common/PanelHeader';
import { useFileIO } from '@/hooks/useFileIO';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import {
  ArrowsRightLeftIcon,
  GitCompareIcon,
  SparklesIcon,
  TableIcon,
  TreeIcon,
  AlertCircleIcon,
  DownloadIcon,
} from '@/components/shared/Icons';

const MIN_EDITOR_SHARE = 0.15;
const MAX_EDITOR_SHARE = 0.85;
const RESIZE_STEP = 0.05;

function clampEditorShare(value: number) {
  return Math.max(MIN_EDITOR_SHARE, Math.min(MAX_EDITOR_SHARE, value));
}

const DEFAULT_LEFT = { name: "John", age: 30, address: { city: "New York", zip: 10001 } };
const DEFAULT_RIGHT = { name: "John", age: 31, address: { city: "Boston", zip: "02108" } };

function JsonInputHeader({ title, onFormat, disabled }: { title: string; onFormat: () => void; disabled: boolean }) {
  return (
    <PanelHeader title={title}>
      <button
        onClick={onFormat}
        disabled={disabled}
        className="tool-secondary"
        title="Fix common JSON issues and format"
      >
        <SparklesIcon size={16} />
        <span>Format & Fix</span>
      </button>
    </PanelHeader>
  );
}

const JsonComparer: React.FC = () => {
  const [leftJson, setLeftJson] = useLocalStorage<string>('reactToolBox_jsonCompare_left', JSON.stringify(DEFAULT_LEFT, null, 2));
  const [rightJson, setRightJson] = useLocalStorage<string>('reactToolBox_jsonCompare_right', JSON.stringify(DEFAULT_RIGHT, null, 2));
  const [error, setError] = useState<string>('');
  const [comparison, setComparison] = useState<ReturnType<typeof compareJson> | null>(null);
  const showDiff = comparison !== null;
  const canCompare = Boolean(leftJson.trim() && rightJson.trim());
  const hasInput = Boolean(leftJson || rightJson);
  const stats = comparison?.stats ?? null;
  const [viewMode, setViewMode] = useState<'table' | 'structured'>('structured');
  const [fixedLeftJson, setFixedLeftJson] = useState<string>('');
  const [fixedRightJson, setFixedRightJson] = useState<string>('');
  const [editorsPct, setEditorsPct] = useState<number>(0.4);
  const containerRef = useRef<HTMLElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const inputActionsRef = useRef<HTMLDivElement>(null);
  const focusRequest = useRef<'inputs' | 'result' | null>(null);
  const [resultsFocused, setResultsFocused] = useState(false);
  const { downloadFile } = useFileIO();

  useLayoutEffect(() => {
    const target = focusRequest.current === 'inputs' ? inputActionsRef.current
      : focusRequest.current === 'result' && comparison ? resultRef.current
      : null;

    if (target) {
      focusRequest.current = null;
      target.focus({ preventScroll: true });
      const desktopResult = target === resultRef.current && window.matchMedia('(min-width: 1024px)').matches;
      target.scrollIntoView({ block: desktopResult ? 'nearest' : 'start' });
    }
  }, [comparison, resultsFocused]);

  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const containerEl = containerRef.current;
    if (!containerEl) return;
    const startY = e.clientY;
    const containerHeight = containerEl.getBoundingClientRect().height;
    const startPct = editorsPct;

    const onMove = (ev: MouseEvent) => {
      const deltaPct = (ev.clientY - startY) / containerHeight;
      setEditorsPct(clampEditorShare(startPct + deltaPct));
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
  }, [editorsPct]);

  const handleDownloadDiff = useCallback(() => {
    if (!stats || !fixedLeftJson || !fixedRightJson) return;
    const report = [
      '=== JSON Compare Report ===',
      `Date: ${new Date().toISOString()}`,
      '',
      `Additions: ${stats.additions}`,
      `Deletions: ${stats.deletions}`,
      `Modifications: ${stats.modifications}`,
      `Unchanged: ${stats.unchanged}`,
      '',
      '--- Left JSON ---',
      fixedLeftJson,
      '',
      '--- Right JSON ---',
      fixedRightJson,
    ].join('\n');
    downloadFile(report, 'json-compare-report.txt');
  }, [stats, fixedLeftJson, fixedRightJson, downloadFile]);

  const handleCompare = () => {
    if (!canCompare) return;
    let side = 'Left';
    try {
      const left = fixCommonJsonIssues(leftJson);
      const leftValue = parseExact(left);
      side = 'Right';
      const right = fixCommonJsonIssues(rightJson);
      const rightValue = parseExact(right);
      const nextComparison = compareJson(leftValue, rightValue);
      focusRequest.current = 'result';
      setResultsFocused(true);
      setComparison(nextComparison);
      setFixedLeftJson(left);
      setFixedRightJson(right);
      setError('');
    } catch (error) {
      resetComparison();
      const message = error instanceof Error ? error.message : String(error);
      setError(error instanceof SyntaxError ? `${side} JSON: ${message}` : `Comparison failed: ${message}`);
    }
  };

  const fixAndFormatJson = (side: 'left' | 'right') => {
    try {
      const json = side === 'left' ? leftJson : rightJson;
      const fixed = fixCommonJsonIssues(json);
      const formatted = stringifyExact(parseExact(fixed), 2);
      updateInput(side, formatted);
    } catch (e) {
      const error = e as Error;
      setError(`Cannot fix and format ${side} JSON: ${error.message}. Try fixing the JSON manually.`);
    }
  };

  const resetComparison = () => {
    setError('');
    focusRequest.current = null;
    setResultsFocused(false);
    setComparison(null);
    setFixedLeftJson('');
    setFixedRightJson('');
  };

  const updateInput = (side: 'left' | 'right', value: string) => {
    if (side === 'left') setLeftJson(value);
    else setRightJson(value);
    resetComparison();
  };

  const clearAll = () => {
    setLeftJson('');
    setRightJson('');
    resetComparison();
  };

  const swapJsonContents = () => {
    setLeftJson(rightJson);
    setRightJson(leftJson);
    resetComparison();
  };

  const handleCompareShortcut = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!canCompare || event.defaultPrevented || event.nativeEvent.isComposing
      || event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey
      || (event.target instanceof Element && event.target.closest('dialog, [role="dialog"], .find-widget'))) return;

    // Monaco binds the same chord to Insert Line Below.
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) handleCompare();
  };

  const resizeWithKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const delta = event.key === 'ArrowUp' ? -RESIZE_STEP : RESIZE_STEP;
    setEditorsPct((current) => clampEditorShare(current + delta));
  };

  return (
    <section
      aria-label="JSON comparison workspace"
      ref={containerRef}
      onKeyDownCapture={handleCompareShortcut}
      className="tool-page flex min-w-0 flex-col gap-4 p-3 sm:p-4 lg:h-[var(--tool-content-height)] lg:overflow-y-auto"
    >
      <div
        ref={inputActionsRef}
        hidden={resultsFocused}
        tabIndex={-1}
        className={resultsFocused ? 'hidden' : 'tool-toolbar tool-panel shrink-0 scroll-mt-[calc(var(--tool-header-height)+0.75rem)]'}
        role="group"
        aria-label="Comparison actions"
      >
        <button type="button" onClick={handleCompare} disabled={!canCompare} className="tool-primary" aria-keyshortcuts="Control+Enter Meta+Enter">
          <GitCompareIcon size={16} />
          Compare JSON
        </button>
        <button type="button" onClick={swapJsonContents} disabled={!hasInput} className="tool-secondary">
          <ArrowsRightLeftIcon size={16} />
          Swap
        </button>
        <button type="button" onClick={clearAll} disabled={!hasInput} className="tool-secondary">
          Clear
        </button>
        <kbd className="text-xs text-slate-600 dark:text-slate-400">Ctrl/⌘ + Enter</kbd>
      </div>

      {!resultsFocused && error && (
        <div role="alert" className="flex shrink-0 items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          <AlertCircleIcon size={18} className="shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </div>
      )}

      <div
        id="json-compare-editors"
        hidden={resultsFocused}
        className={resultsFocused ? 'hidden' : `grid grid-cols-1 gap-4 lg:min-h-52 lg:grid-cols-2 ${showDiff ? 'lg:shrink-0 lg:basis-[var(--compare-editors-basis)]' : 'lg:flex-1'}`}
        style={showDiff ? { '--compare-editors-basis': `${editorsPct * 100}%` } as React.CSSProperties : undefined}
      >
        <div className="tool-panel flex h-56 min-w-0 flex-col overflow-hidden lg:h-auto lg:min-h-0">
          <JsonInputHeader title="Left JSON" onFormat={() => fixAndFormatJson('left')} disabled={!leftJson.trim()} />
          <JsonEditor label="Left JSON" value={leftJson} onChange={(value) => updateInput('left', value)} className="flex-1" />
        </div>
        <div className="tool-panel flex h-56 min-w-0 flex-col overflow-hidden lg:h-auto lg:min-h-0">
          <JsonInputHeader title="Right JSON" onFormat={() => fixAndFormatJson('right')} disabled={!rightJson.trim()} />
          <JsonEditor label="Right JSON" value={rightJson} onChange={(value) => updateInput('right', value)} className="flex-1" />
        </div>
      </div>

      {comparison && (
        <>
          {!resultsFocused && (
            <div
              role="separator"
              aria-label="Editor height"
              aria-orientation="horizontal"
              aria-controls="json-compare-editors"
              aria-valuenow={Math.round(editorsPct * 100)}
              aria-valuemin={MIN_EDITOR_SHARE * 100}
              aria-valuemax={MAX_EDITOR_SHARE * 100}
              tabIndex={0}
              onMouseDown={handleResizeStart}
              onKeyDown={resizeWithKeyboard}
              className="group hidden h-2 shrink-0 cursor-row-resize items-center justify-center rounded-full bg-slate-200 hover:bg-blue-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:bg-slate-700 dark:hover:bg-blue-500 lg:flex"
              title="Resize editors with the mouse or arrow keys"
            >
              <div className="h-0.5 w-10 rounded-full bg-slate-400 group-hover:bg-white" />
            </div>
          )}
          <section
            ref={resultRef}
            tabIndex={-1}
            className="tool-panel flex min-h-96 min-w-0 flex-1 scroll-mt-[calc(var(--tool-header-height)+0.75rem)] flex-col overflow-hidden lg:min-h-80 lg:scroll-mt-0"
            aria-label="JSON comparison result"
          >
            <PanelHeader title="Comparison result">
              <button type="button" className="tool-secondary" onClick={() => {
                if (resultsFocused) {
                  focusRequest.current = 'inputs';
                  setResultsFocused(false);
                } else {
                  inputActionsRef.current?.focus({ preventScroll: true });
                  inputActionsRef.current?.scrollIntoView({ block: 'start' });
                }
              }}>Back to inputs</button>
              {!resultsFocused && (
                <button type="button" className="tool-secondary" onClick={() => {
                  focusRequest.current = 'result';
                  setResultsFocused(true);
                }}>Focus results</button>
              )}
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={viewMode === 'table' ? 'tool-primary' : 'tool-secondary'}
              >
                <TableIcon size={16} />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('structured')}
                aria-pressed={viewMode === 'structured'}
                className={viewMode === 'structured' ? 'tool-primary' : 'tool-secondary'}
              >
                <TreeIcon size={16} />
                Tree
              </button>
              <button type="button" onClick={handleDownloadDiff} className="tool-secondary" title="Download diff report">
                <DownloadIcon size={16} />
                Export
              </button>
            </PanelHeader>
            <CompareStatusBar stats={comparison.stats} identical={!comparison.tree.hasChanges} />
            <div className="min-h-0 min-w-0 flex-1 overflow-auto p-3 sm:p-4">
              {viewMode === 'table' ? (
                <DiffViewer differences={comparison.differences} />
              ) : (
                <StructuredDiffViewer diffTree={comparison.tree} />
              )}
            </div>
          </section>
        </>
      )}
    </section>
  );
};

export default JsonComparer;
