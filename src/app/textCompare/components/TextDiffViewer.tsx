'use client';
import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useTextCompare } from '../hooks/useTextCompare';
import { CompareMode, DiffType } from '../models/DiffModels';
import { useFileIO } from '@/hooks/useFileIO';
import { TextInputPanel } from './TextInputPanel';
import { CompareControls } from './CompareControls';
import { DiffStatisticsDisplay } from './DiffStatisticsDisplay';
import { DiffResultDisplay } from './DiffResultDisplay';
import { DownloadIcon } from '@/components/shared/Icons';

const DEFAULT_TEXT_LEFT = `This is a sample text.
It has multiple lines.
We will compare this with another text.
This line will be removed.
This line will stay the same.`;

const DEFAULT_TEXT_RIGHT = `This is a sample text.
It has multiple lines with some changes.
We will compare this with another text.
This line will stay the same.
This is a new line added to the right text.`;

const TextDiffViewer: React.FC = () => {
  const [wrapLines, setWrapLines] = useState(false);
  const [compareMode, setCompareMode] = useState(CompareMode.SMART);
  const {
    leftText,
    rightText,
    diffResult,
    statistics,
    showDiff,
    options,
    setLeftText,
    setRightText,
    computeDiff,
    resetTexts,
    updateOptions,
    swapTexts,
    compareService,
  } = useTextCompare(DEFAULT_TEXT_LEFT, DEFAULT_TEXT_RIGHT);

  const { downloadFile } = useFileIO();
  const [resultsFocused, setResultsFocused] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  const inputActionsRef = useRef<HTMLDivElement>(null);
  const focusRequest = useRef<'inputs' | 'result' | null>(null);

  useLayoutEffect(() => {
    const target = focusRequest.current === 'inputs' ? inputActionsRef.current
      : focusRequest.current === 'result' && diffResult ? resultRef.current
      : null;

    if (target) {
      focusRequest.current = null;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    }
  }, [diffResult, resultsFocused]);

  const handleDownloadDiff = useCallback(() => {
    if (!statistics || !diffResult) return;
    const leftLines = diffResult.left
      .filter((l) => l.type !== DiffType.PLACEHOLDER)
      .map((l) => {
        const prefix = l.type === DiffType.REMOVED ? '-' : l.type === DiffType.CHANGED ? '~' : ' ';
        return `${prefix} ${l.text}`;
      });
    const rightLines = diffResult.right
      .filter((l) => l.type !== DiffType.PLACEHOLDER)
      .map((l) => {
        const prefix = l.type === DiffType.ADDED ? '+' : l.type === DiffType.CHANGED ? '~' : ' ';
        return `${prefix} ${l.text}`;
      });
    const report = [
      '=== Text Compare Report ===',
      `Date: ${new Date().toISOString()}`,
      `Similarity: ${statistics.similarity.toFixed(1)}%`,
      `Added: ${statistics.changes.added}, Removed: ${statistics.changes.removed}, Modified: ${statistics.changes.modified}`,
      '',
      '--- Original ---',
      ...leftLines,
      '',
      '--- Modified ---',
      ...rightLines,
    ].join('\n');
    downloadFile(report, 'text-compare-report.txt');
  }, [statistics, diffResult, downloadFile]);

  const canCompare = Boolean(leftText || rightText);

  const handleCompare = () => {
    focusRequest.current = 'result';
    setResultsFocused(true);
    computeDiff();
  };

  const showInputs = () => {
    if (resultsFocused) {
      focusRequest.current = 'inputs';
      setResultsFocused(false);
    } else {
      inputActionsRef.current?.focus({ preventScroll: true });
      inputActionsRef.current?.scrollIntoView({ block: 'start' });
    }
  };

  const handleCompareShortcut = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!canCompare || event.defaultPrevented || event.nativeEvent.isComposing
      || event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey
      || (event.target instanceof Element && event.target.closest('dialog, [role="dialog"], .find-widget'))) return;

    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) handleCompare();
  };

  return (
    <section
      aria-label="Text comparison workspace"
      onKeyDownCapture={handleCompareShortcut}
      className="tool-page flex min-w-0 flex-col gap-4 p-3 sm:p-4 lg:min-h-[var(--tool-content-height)]"
    >
      <div
        ref={inputActionsRef}
        tabIndex={-1}
        hidden={resultsFocused}
        className={resultsFocused ? 'hidden' : 'flex min-w-0 scroll-mt-[calc(var(--tool-header-height)+0.75rem)] flex-col gap-4'}
        role="group"
        aria-label="Comparison inputs"
      >
        <CompareControls
          wrapLines={wrapLines}
          onWrap={setWrapLines}
          onCompare={handleCompare}
          onSwap={swapTexts}
          onReset={resetTexts}
          options={options}
          compareMode={compareMode}
          onCompareModeChange={setCompareMode}
          onOptionsChange={updateOptions}
          disabled={!canCompare}
        />
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <TextInputPanel
            wrapLines={wrapLines}
            title="Original Text"
            value={leftText}
            onChange={setLeftText}
            placeholder="Enter original text here..."
          />
          <TextInputPanel
            wrapLines={wrapLines}
            title="Modified Text"
            value={rightText}
            onChange={setRightText}
            placeholder="Enter modified text here..."
          />
        </div>
      </div>

      {showDiff && statistics && diffResult && (
        <section
          ref={resultRef}
          tabIndex={-1}
          className="tool-panel min-w-0 scroll-mt-[calc(var(--tool-header-height)+0.75rem)]"
          aria-label="Text comparison result"
        >
          <div className="tool-toolbar justify-between gap-1 rounded-t-[inherit]">
            <h2 className="text-xs font-semibold text-slate-800 dark:text-slate-200 sm:text-sm">Comparison result</h2>
            <div className="flex flex-wrap items-center gap-1 sm:gap-2">
              <button type="button" className="tool-secondary px-2 text-xs sm:px-3 sm:text-sm" onClick={showInputs}>Back to inputs</button>
              {!resultsFocused && (
                <button type="button" className="tool-secondary px-2 text-xs sm:px-3 sm:text-sm" onClick={() => {
                  focusRequest.current = 'result';
                  setResultsFocused(true);
                }}>Focus results</button>
              )}
              <button
                type="button"
                onClick={handleDownloadDiff}
                className="tool-secondary w-9 px-0 sm:w-auto sm:px-3"
                aria-label="Export"
                title="Download diff report"
              >
                <span aria-hidden="true"><DownloadIcon size={16} /></span>
                <span className="hidden sm:inline">Export</span>
              </button>
            </div>
          </div>
          <DiffStatisticsDisplay statistics={statistics} identical={leftText === rightText} />
          <DiffResultDisplay
            diffResult={diffResult}
            compareService={compareService}
            compareMode={compareMode}
            options={options}
            settings={{ onCompareModeChange: setCompareMode, onOptionsChange: updateOptions }}
          />
        </section>
      )}
    </section>
  );
};

export default TextDiffViewer;
