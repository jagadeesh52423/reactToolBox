'use client';
import React, { useMemo, useRef } from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import CodeEditor, { countEditorLines } from '@/components/common/CodeEditor';

interface TextInputPanelProps {
  title: string;
  wrapLines: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/**
 * Component for text input panel
 * Follows Single Responsibility Principle
 */
export const TextInputPanel: React.FC<TextInputPanelProps> = ({
  title,
  wrapLines,
  value,
  onChange,
  placeholder = 'Enter text here...',
}) => {
  const panel = useRef<HTMLDivElement>(null);
  const resize = (delta: number) => {
    const element = panel.current;
    if (element) element.style.height = Math.max(128, Math.min(1200, (element.offsetHeight || 224) + delta)) + 'px';
  };
  const lineCount = useMemo(() => countEditorLines(value), [value]);
  return (
    <div className="tool-panel min-w-0 overflow-hidden">
      <PanelHeader title={title}>
        <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
          {lineCount} lines · {value.length} characters
        </span>
        <button type="button" className="tool-secondary" aria-label={`Decrease ${title} height`} onClick={() => resize(-96)}>−</button>
        <button type="button" className="tool-secondary" aria-label={`Increase ${title} height`} onClick={() => resize(96)}>+</button>
      </PanelHeader>
      <div ref={panel} className="h-56 min-h-32 max-h-[1200px] resize-y overflow-hidden">
        <CodeEditor
          wrapLines={wrapLines}
          value={value}
          ariaLabel={title}
          onChange={onChange}
          placeholder={placeholder}
        />
      </div>
    </div>
  );
};
