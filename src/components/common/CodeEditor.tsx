'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

interface CodeEditorBaseProps {
  value: string;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  wrapLines?: boolean;
}

type CodeEditorProps = CodeEditorBaseProps & (
  | { readOnly: true; onChange?: (value: string) => void }
  | { readOnly?: boolean; onChange: (value: string) => void }
);

const LINE_HEIGHT = 24;
const GUTTER_PADDING = 16;
const OVERSCAN_LINES = 2;

export function countEditorLines(value: string): number {
  let count = 1;
  for (let index = value.indexOf('\n'); index !== -1; index = value.indexOf('\n', index + 1)) {
    count++;
  }
  return count;
}

export default function CodeEditor({
  value,
  onChange,
  placeholder = 'Enter code here...',
  ariaLabel = placeholder,
  className = '',
  readOnly = false,
  wrapLines = false,
}: CodeEditorProps) {
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [firstVisibleLine, setFirstVisibleLine] = useState(0);
  const [visibleLines, setVisibleLines] = useState(1);
  const lineCount = useMemo(() => countEditorLines(value), [value]);
  const firstLine = Math.min(Math.max(0, firstVisibleLine - OVERSCAN_LINES), lineCount - 1);
  const numberOfLines = Math.min(visibleLines + OVERSCAN_LINES * 2, lineCount - firstLine);
  const gutterLines = useMemo(
    () => Array.from({ length: numberOfLines }, (_, offset) => firstLine + offset + 1).join('\n'),
    [firstLine, numberOfLines],
  );

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const measure = () => setVisibleLines(Math.ceil(editor.clientHeight / LINE_HEIGHT));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(editor);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={`flex h-full min-h-0 w-full min-w-0 overflow-hidden ${className}`}>
      <div
        hidden={wrapLines}
        aria-hidden="true"
        className="relative min-w-[3rem] shrink-0 overflow-hidden border-r border-slate-200 bg-slate-50 text-right dark:border-slate-700 dark:bg-slate-900"
        style={{ width: `${String(lineCount).length + 3}ch` }}
      >
        <div
          className="absolute right-3 select-none whitespace-pre font-mono text-xs text-slate-600 dark:text-slate-400"
          style={{ top: GUTTER_PADDING + firstLine * LINE_HEIGHT - scrollTop, lineHeight: `${LINE_HEIGHT}px` }}
        >
          {gutterLines}
        </div>
      </div>
      <textarea
        ref={editorRef}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onScroll={(event) => {
          const offset = event.currentTarget.scrollTop;
          setScrollTop(offset);
          setFirstVisibleLine(Math.floor(offset / LINE_HEIGHT));
        }}
        readOnly={readOnly}
        aria-label={ariaLabel}
        wrap={wrapLines ? 'soft' : 'off'}
        className="h-full min-w-0 flex-1 resize-none overflow-auto bg-transparent px-3 font-mono text-base text-slate-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 sm:px-4 sm:text-sm dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus-visible:ring-blue-400"
        placeholder={placeholder}
        spellCheck={false}
        style={{ whiteSpace: wrapLines ? 'pre-wrap' : 'pre', overflowWrap: wrapLines ? 'anywhere' : 'normal', tabSize: 2, paddingBlock: GUTTER_PADDING, lineHeight: `${LINE_HEIGHT}px` }}
      />
    </div>
  );
}
