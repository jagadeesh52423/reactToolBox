'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import EditorPanel from './EditorPanel';
import PreviewPanel from './PreviewPanel';
import { parseMarkdown, buildHtmlDocument } from '../utils/markdownParser';

const DEFAULT_MARKDOWN = `# Welcome to Markdown Preview

Start typing your markdown here to see a **live preview**.

## Features

- GitHub Flavored Markdown (GFM)
- Tables, task lists, and strikethrough
- Code blocks with syntax highlighting
- Export to HTML

## Example Table

| Feature | Supported |
|---------|-----------|
| Headings | Yes |
| Bold/Italic | Yes |
| Tables | Yes |
| Task Lists | Yes |

## Code Block

\`\`\`javascript
function greet(name) {
    return \`Hello, \${name}!\`;
}
\`\`\`

## Task List

- [x] Write markdown
- [x] See live preview
- [ ] Export to HTML

> This is a blockquote. You can write notes or quotes here.

---

*Happy writing!*
`;

/**
 * MarkdownPreviewTool Component
 *
 * Main orchestrator for the Markdown Preview tool.
 * Manages markdown state, editor visibility toggle, and HTML export.
 */
export default function MarkdownPreviewTool() {
    const [markdown, setMarkdown] = useLocalStorage<string>('reactToolBox_markdownPreview_content', DEFAULT_MARKDOWN);
    const [layout, setLayout] = useState<'split' | 'editor' | 'preview'>('split');
    const isEditorVisible = layout !== 'preview';
    const isPreviewVisible = layout !== 'editor';

    const [preview, setPreview] = useState({ source: '', html: '' });
    const renderedHtml = preview.source === markdown ? preview.html : '';
    useEffect(() => {
        if (isPreviewVisible) setPreview({ source: markdown, html: parseMarkdown(markdown) });
    }, [isPreviewVisible, markdown]);

    const handleClear = useCallback(() => {
        setMarkdown('');
    }, [setMarkdown]);

    const handleExportHtml = useCallback(() => {
        if (!renderedHtml) return;
        const htmlDocument = buildHtmlDocument(renderedHtml);
        const blob = new Blob([htmlDocument], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'markdown-export.html';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
    }, [renderedHtml]);

    return (
        <section className={`tool-page grid min-h-[var(--tool-content-height)] min-w-0 gap-4 p-3 sm:p-4 lg:h-[var(--tool-content-height)] ${layout === 'split' ? 'lg:grid-cols-2' : ''}`}>
            <div className={isEditorVisible ? 'contents' : 'hidden'}>
                <EditorPanel
                    markdown={markdown}
                    onMarkdownChange={setMarkdown}
                    isPreviewVisible={isPreviewVisible}
                    onTogglePreview={() => setLayout(isPreviewVisible ? 'editor' : 'split')}
                    onHideEditor={() => setLayout('preview')}
                    onClear={handleClear}
                    onLoadExample={() => setMarkdown(DEFAULT_MARKDOWN)}
                />
            </div>

            <div className={isPreviewVisible ? 'contents' : 'hidden'}>
                <PreviewPanel
                    renderedHtml={renderedHtml}
                    isEditorVisible={isEditorVisible}
                    onToggleEditorVisibility={() => setLayout('split')}
                    onExportHtml={handleExportHtml}
                />
            </div>
        </section>
    );
}
