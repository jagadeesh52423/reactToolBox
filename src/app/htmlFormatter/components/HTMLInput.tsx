'use client';

import React, { useLayoutEffect, useRef } from 'react';
import CodeEditor from '@/components/common/CodeEditor';
import PanelHeader from '@/components/common/PanelHeader';
import { FolderOpenIcon, SparklesIcon, TrashIcon } from '@/components/shared/Icons';
import { isValidHTMLFilename } from '../utils/fileUtils';

interface HTMLInputProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  onLoadExample: () => void;
  onFileLoad: (content: string, filename: string) => void;
  onFileError: (message: string) => void;
  onFormat: () => void;
  indentSize: number;
  onIndentSizeChange: (size: number) => void;
  currentFilename: string;
  error: string;
}

const INDENT_SIZES = [2, 4, 6, 8];

export function HTMLInput({
  value,
  onChange,
  onClear,
  onLoadExample,
  onFileLoad,
  onFileError,
  onFormat,
  indentSize,
  onIndentSizeChange,
  currentFilename,
  error,
}: HTMLInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileReadRevision = useRef(0);

  // A newer source, including reused output, supersedes a pending file read.
  useLayoutEffect(() => () => { fileReadRevision.current += 1; }, [value]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const revision = ++fileReadRevision.current;
    if (!isValidHTMLFilename(file.name)) {
      onFileError('Choose an HTML file with an .html or .htm extension.');
      return;
    }
    try {
      const content = await file.text();
      if (revision === fileReadRevision.current) onFileLoad(content, file.name);
    } catch {
      if (revision === fileReadRevision.current) onFileError('Could not read the HTML file.');
    }
  };

  return (
    <div className="tool-panel flex min-w-0 flex-col overflow-hidden">
      <PanelHeader title={currentFilename ? `HTML Input · ${currentFilename}` : 'HTML Input'}>
        <input
          type="file"
          ref={fileInputRef}
          accept=".html,.htm"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="tool-secondary"
          aria-label="Import HTML file"
          title="Import HTML file"
        >
          <FolderOpenIcon size={16} />
        </button>
        <button
          type="button"
          disabled={!value}
          onClick={onClear}
          className="tool-secondary"
          aria-label="Clear input"
          title="Clear input"
        >
          <TrashIcon size={16} />
        </button>
        {!value && (
          <button
            type="button"
            onClick={onLoadExample}
            className="tool-secondary"
          >
            Load example
          </button>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          Indent
          <select
            value={indentSize}
            onChange={(event) => onIndentSizeChange(Number(event.target.value))}
            className="tool-field"
          >
            {INDENT_SIZES.map((size) => <option key={size} value={size}>{size} spaces</option>)}
          </select>
        </label>
        <button
          type="button"
          onClick={onFormat}
          disabled={!value.trim()}
          className="tool-primary"
          title="Format HTML"
          aria-keyshortcuts="Control+Enter Meta+Enter"
        >
          <SparklesIcon size={16} />
          Format HTML
        </button>
        <kbd className="hidden text-xs text-slate-600 dark:text-slate-400 sm:inline">Ctrl / ⌘ + Enter</kbd>
      </PanelHeader>

      <div
        className="h-56 lg:h-auto lg:min-h-56 lg:flex-1"
        onKeyDown={(event) => {
          if (
            event.defaultPrevented || event.nativeEvent.isComposing || event.repeat
            || event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)
            || event.altKey || event.shiftKey || !value.trim()
          ) return;
          event.preventDefault();
          onFormat();
        }}
      >
        <CodeEditor
          value={value}
          ariaLabel="HTML input"
          onChange={onChange}
          placeholder="Paste your HTML code here..."
        />
      </div>

      {error && (
        <p role="status" className="border-t border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
