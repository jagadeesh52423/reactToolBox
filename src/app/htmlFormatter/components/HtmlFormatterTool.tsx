'use client';
import React, { useState } from 'react';
import { useHTMLFormatter } from '../hooks/useHTMLFormatter';
import { HTMLInput } from './HTMLInput';
import { HTMLOutput } from './HTMLOutput';
import ToastNotification from '@/components/common/ToastNotification';
import { useToast } from '@/hooks/useToast';
import { ValidationResults } from './ValidationResults';
import { StatusBar } from './StatusBar';

const DEFAULT_HTML = `<!DOCTYPE html>
<html>
<head>
<title>Example Page</title>
<style>body { font-family: Arial; }</style>
</head>
<body>
<header><h1>Welcome</h1><nav><ul><li><a href="#">Home</a></li><li><a href="#">About</a></li></ul></nav></header>
<main>
<section><h2>Section Title</h2><p>This is a paragraph with <strong>bold</strong> and <em>italic</em> text.</p></section>
</main>
</body>
</html>`;

const HtmlFormatterTool: React.FC = () => {
  const {
    inputHTML,
    formattedHTML,
    highlightedHTML,
    indentSize,
    error,
    showOutput,
    inputStats,
    outputStats,
    validationResult,
    currentFilename,
    updateInput,
    updateIndentSize,
    formatHTML,
    clearInput,
    loadFile,
    downloadFormattedHTML,
  } = useHTMLFormatter(DEFAULT_HTML);

  const { toast, showToast, clearToast } = useToast();
  const [showValidation, setShowValidation] = useState(false);

  const handleFormat = () => {
    clearToast();
    if (formatHTML()) {
      showToast('HTML formatted');
      setShowValidation(true);
    }
  };

  const handleFileLoad = (content: string, filename: string) => {
    loadFile(content, filename);
    showToast(`Loaded ${filename}`);
  };

  const handleDownload = () => {
    try {
      if (downloadFormattedHTML()) showToast('Download started');
    } catch {
      showToast('Download failed', 'error');
    }
  };

  return (
    <section className="tool-page flex min-h-[var(--tool-content-height)] min-w-0 flex-col">
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4">
        <div className="grid min-w-0 gap-4 lg:flex-1 lg:grid-cols-2 lg:auto-rows-fr">
          <HTMLInput
            value={inputHTML}
            onChange={(value) => { clearToast(); updateInput(value); }}
            onClear={() => { clearToast(); clearInput(); }}
            onLoadExample={() => loadFile(DEFAULT_HTML, '')}
            onFileLoad={handleFileLoad}
            onFileError={(message) => showToast(message, 'error')}
            onFormat={handleFormat}
            indentSize={indentSize}
            onIndentSizeChange={(size) => { clearToast(); updateIndentSize(size); }}
            currentFilename={currentFilename}
            error={error}
          />

          <HTMLOutput
            highlightedHTML={highlightedHTML}
            formattedHTML={formattedHTML}
            onDownload={handleDownload}
            onReuse={() => {
              updateInput(formattedHTML);
              showToast('Formatted HTML moved to the input');
            }}
          />
        </div>

        {validationResult && (
          showValidation ? (
            <ValidationResults validationResult={validationResult} onClose={() => setShowValidation(false)} />
          ) : (
            <button type="button" onClick={() => setShowValidation(true)} className="tool-secondary self-start">
              Show validation
            </button>
          )
        )}
      </div>

      <StatusBar
        inputStats={inputStats}
        outputStats={outputStats}
        hasOutput={showOutput}
        error={error}
        valid={validationResult?.valid}
      />
      <ToastNotification toast={toast} onClose={clearToast} />
    </section>
  );
};

export default HtmlFormatterTool;
