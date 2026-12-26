'use client';

import { ArrowsRightLeftIcon, GitCompareIcon } from '@/components/shared/Icons';
import { DiffOptions, CompareMode } from '../models/DiffModels';

export interface CompareSettingsProps {
  options: DiffOptions;
  onOptionsChange: (options: Partial<DiffOptions>) => void;
  compareMode: CompareMode;
  onCompareModeChange: (mode: CompareMode) => void;
}

interface CompareControlsProps extends CompareSettingsProps {
  wrapLines: boolean;
  onWrap: (enabled: boolean) => void;
  onCompare: () => void;
  onSwap: () => void;
  onReset: () => void;
  disabled?: boolean;
}

export function CompareControls({
  wrapLines,
  onWrap,
  onCompare,
  onSwap,
  onReset,
  disabled = false,
  ...settings
}: CompareControlsProps) {
  return (
    <div className="tool-toolbar tool-panel" role="group" aria-label="Comparison controls">
      <button type="button" onClick={onCompare} disabled={disabled} className="tool-primary" aria-keyshortcuts="Control+Enter Meta+Enter">
        <GitCompareIcon size={16} />
        Compare Text
      </button>
      <button type="button" onClick={onSwap} disabled={disabled} className="tool-secondary">
        <ArrowsRightLeftIcon size={16} />
        Swap
      </button>
      <button type="button" onClick={onReset} disabled={disabled} className="tool-secondary">Clear</button>
      <kbd className="text-xs text-slate-600 dark:text-slate-400">Ctrl/⌘ + Enter</kbd>
      <label className="flex min-h-9 items-center gap-2 text-sm" title="Soft-wrap both inputs and hide the fixed line-number gutter">
        <input type="checkbox" className="size-4 accent-blue-600" checked={wrapLines} onChange={event => onWrap(event.target.checked)} />
        Wrap inputs
      </label>
      <CompareSettings {...settings} />
    </div>
  );
}

export function CompareSettings({
  options,
  onOptionsChange,
  compareMode,
  onCompareModeChange,
}: CompareSettingsProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:ml-auto" role="group" aria-label="Comparison settings">
      <label className="flex items-center gap-2 text-sm font-medium">
        Compare mode
        <select className="tool-field" value={compareMode} onChange={(event) => onCompareModeChange(event.target.value as CompareMode)}>
          <option value={CompareMode.SMART}>Smart</option>
          <option value={CompareMode.LINE}>Lines</option>
          <option value={CompareMode.WORD}>Words</option>
          <option value={CompareMode.CHAR}>Characters</option>
        </select>
      </label>
      <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={options.ignoreWhitespace ?? false} onChange={(event) => onOptionsChange({ ignoreWhitespace: event.target.checked })} className="size-4 accent-blue-600" />
        Ignore whitespace
      </label>
      <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={options.ignoreCase ?? false} onChange={(event) => onOptionsChange({ ignoreCase: event.target.checked })} className="size-4 accent-blue-600" />
        Ignore case
      </label>
    </div>
  );
}
