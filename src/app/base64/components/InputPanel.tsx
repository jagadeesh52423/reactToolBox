'use client';

import React from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import CodeEditor from '@/components/common/CodeEditor';

interface InputPanelProps {
    input: string;
    fileName: string | null;
    mode: 'encode' | 'decode';
    onInputChange: (value: string) => void;
}

/**
 * InputPanel Component
 *
 * Left panel containing the text input area with PanelHeader.
 * Uses the common CodeEditor component for consistent editing experience.
 */
export default function InputPanel({
    input,
    fileName,
    mode,
    onInputChange,
}: InputPanelProps) {
    const title = fileName ? 'File Input' : mode === 'encode' ? 'Plain Text Input' : 'Base64 Input';
    const textPlaceholder = mode === 'encode'
        ? 'Enter text to encode to Base64...'
        : 'Enter Base64 string to decode...';
    const placeholder = fileName && mode === 'encode' ? 'Type to replace the uploaded file with text...' : textPlaceholder;

    return (
        <div className="tool-panel flex min-h-0 min-w-0 flex-col overflow-hidden">
            <PanelHeader title={title}>
                {fileName && (
                    <span className="min-w-0 max-w-[150px] truncate text-xs text-slate-600 dark:text-slate-300" title={`File: ${fileName}`}>
                        {fileName}
                    </span>
                )}
                {!fileName && (
                    <span className="whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                        {input.length} chars
                    </span>
                )}
            </PanelHeader>
            <div className="h-56 shrink-0 overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1">
                <CodeEditor
                    value={input}
                    ariaLabel={title}
                    onChange={onInputChange}
                    placeholder={placeholder}
                />
            </div>
        </div>
    );
}
