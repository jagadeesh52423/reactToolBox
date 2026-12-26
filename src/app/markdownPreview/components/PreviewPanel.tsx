'use client';

import React from 'react';
import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';

interface PreviewPanelProps {
    renderedHtml: string;
    isEditorVisible: boolean;
    onToggleEditorVisibility: () => void;
    onExportHtml: () => void;
}

/**
 * PreviewPanel Component
 *
 * Right panel that renders the parsed HTML output with Tailwind prose styling.
 * Includes a "Show Editor" button when the editor is hidden and an "Export HTML" button.
 */
export default function PreviewPanel({
    renderedHtml,
    isEditorVisible,
    onToggleEditorVisibility,
    onExportHtml,
}: PreviewPanelProps) {
    return (
        <div className="tool-panel flex min-h-0 min-w-0 flex-col overflow-hidden">
            <PanelHeader title="Preview">
                {!isEditorVisible && (
                    <button
                        type="button"
                        onClick={onToggleEditorVisibility}
                        title="Show editor"
                        aria-label="Show editor"
                        className="tool-secondary"
                    >
                        Show Editor
                    </button>
                )}
                <CopyButton text={renderedHtml} label="Copy HTML" />
                <button
                    type="button"
                    disabled={!renderedHtml}
                    onClick={onExportHtml}
                    title="Export as HTML file"
                    aria-label="Export HTML"
                    className="tool-primary"
                >
                    Export HTML
                </button>
            </PanelHeader>
            <p className="border-b border-slate-200 px-4 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
                Pictures from other websites are not loaded here; an exported file still links to them.
            </p>

            <div className="min-h-56 flex-1 overflow-auto lg:min-h-0">
                {renderedHtml ? (
                    <div
                        className="prose dark:prose-invert max-w-none overflow-auto break-words p-4 sm:p-5"
                        dangerouslySetInnerHTML={{ __html: renderedHtml }}
                    />
                ) : (
                    <div className="flex items-center justify-center min-h-56 p-4 text-center text-sm text-slate-500 dark:text-slate-400">
                        Start typing markdown to see a live preview
                    </div>
                )}
            </div>
        </div>
    );
}
