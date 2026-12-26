'use client';

import React, { useRef } from 'react';
import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';
import CodeEditor from '@/components/common/CodeEditor';

interface OutputPanelProps {
    output: string;
    error: string | null;
    mode: 'encode' | 'decode';
    canReuse: boolean;
    onReuse: () => void;
    onUndoReuse?: () => void;
}

/**
 * OutputPanel Component
 *
 * Right panel displaying the encoded/decoded output.
 * Uses CodeEditor in readOnly mode with a copy button in the header.
 */
export default function OutputPanel({
    output,
    error,
    mode,
    canReuse,
    onReuse,
    onUndoReuse,
}: OutputPanelProps) {
    const reuseButton = useRef<HTMLButtonElement>(null);
    const title = mode === 'encode' ? 'Base64 Output' : 'Decoded Text Output';

    return (
        <div className="tool-panel flex min-h-0 min-w-0 flex-col overflow-hidden">
            <PanelHeader title={title}>
                <span className="whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                    {output.length} chars
                </span>
                <button ref={reuseButton} type="button" disabled={!canReuse} onClick={onReuse} className="tool-secondary">
                    Use as input
                </button>
                {onUndoReuse && (
                    <button
                        type="button"
                        className="tool-secondary"
                        onClick={() => {
                            onUndoReuse();
                            reuseButton.current?.focus();
                        }}
                    >
                        Undo use as input
                    </button>
                )}
                <CopyButton text={output} ariaLabel="Copy output" />
            </PanelHeader>
            <div className="h-56 shrink-0 overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1">
                {error ? (
                    <div role="status" className="p-4">
                        <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded border border-red-200 dark:border-red-500/30">
                            <p className="text-red-500 dark:text-red-400 text-sm">{error}</p>
                        </div>
                    </div>
                ) : output ? (
                    <CodeEditor
                        value={output}
                        ariaLabel={title}
                        readOnly
                        placeholder="Output will appear here..."
                    />
                ) : (
                    <div className="flex items-center justify-center h-full px-3 text-center text-slate-600 dark:text-slate-300 text-sm">
                        <p>Enter text in the input panel to see the result here</p>
                    </div>
                )}
            </div>
        </div>
    );
}
