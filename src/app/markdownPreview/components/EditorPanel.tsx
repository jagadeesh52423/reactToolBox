'use client';

import React from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import CodeEditor from '@/components/common/CodeEditor';

interface EditorPanelProps {
    markdown: string;
    onMarkdownChange: (value: string) => void;
    isPreviewVisible: boolean;
    onTogglePreview: () => void;
    onHideEditor: () => void;
    onClear: () => void;
    onLoadExample: () => void;
}

/**
 * EditorPanel Component
 *
 * Left panel containing the markdown editor with CodeEditor,
 * a toggle visibility button, and a clear button in the header.
 */
export default function EditorPanel({
    markdown,
    onMarkdownChange,
    isPreviewVisible,
    onTogglePreview,
    onHideEditor,
    onClear,
    onLoadExample,
}: EditorPanelProps) {
    return (
        <div className="tool-panel flex min-h-0 min-w-0 flex-col overflow-hidden">
            <PanelHeader title="Markdown Editor">
                {!markdown && (
                    <button type="button" onClick={onLoadExample} className="tool-secondary">Load example</button>
                )}
                <button
                    type="button"
                    onClick={onClear}
                    disabled={!markdown}
                    title="Clear editor"
                    aria-label="Clear editor"
                    className="tool-secondary"
                >
                    Clear
                </button>
                <button type="button" onClick={onTogglePreview} className="tool-secondary">
                    {isPreviewVisible ? 'Hide Preview' : 'Show Preview'}
                </button>
                {isPreviewVisible && (
                    <button
                        type="button"
                        onClick={onHideEditor}
                        aria-label="Hide editor"
                        className="tool-secondary"
                    >
                        Hide Editor
                    </button>
                )}
            </PanelHeader>

            <div className={`overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1 ${isPreviewVisible ? "h-56" : "h-[max(22rem,calc(var(--tool-content-height)-7rem))]"}`}>
                <CodeEditor
                    value={markdown}
                    ariaLabel="Markdown editor"
                    onChange={onMarkdownChange}
                    placeholder="Enter markdown here..."
                />
            </div>
        </div>
    );
}
