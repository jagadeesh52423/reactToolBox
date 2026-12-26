'use client';
import React, { useState, useCallback, useRef, useMemo } from 'react';
import CopyButton from '@/components/common/CopyButton';
import CodeEditor from '@/components/common/CodeEditor';
import PanelHeader from '@/components/common/PanelHeader';
import {
  TrashIcon,
  SparklesIcon,
} from '@/components/shared/Icons';
import { parseTokenFile, serializeTokenFile, type TokenFormat } from '../utils/tokenFile';
import { looksLikeRegex, replaceAll } from '../utils/replace';

// File System Access API types
interface FilePickerAcceptType {
  description?: string;
  accept: Record<string, string[]>;
}

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: FilePickerAcceptType[];
}

interface ReplacementPair {
  id: string;
  search: string;
  replace: string;
  enabled: boolean;
}

interface ReplacerProps {
  inputText: string;
  onInputChange: (value: string) => void;
}

const DEFAULT_TOKENS = `name=>John Doe
company=>Acme Inc.
orderId=>12345
address=>123 Main Street
days=>3-5`;

const TextReplacer: React.FC<ReplacerProps> = ({ inputText, onInputChange }) => {
  const [result, setResult] = useState<{ source: string; text: string; count: number; unmatched: string[] } | null>(null);
  const currentResult = result?.source === inputText ? result : null;
  const outputText = currentResult?.text ?? '';
  const matchCount = currentResult?.count ?? 0;

  const updateInput = useCallback((value: string) => {
    setResult(null);
    onInputChange(value);
  }, [onInputChange]);
  const [replacementPairs, setReplacementPairs] = useState<ReplacementPair[]>([]);
  const [tokenFileContent, setTokenFileContent] = useState(DEFAULT_TOKENS);
  const [caseSensitive, setCaseSensitive] = useState(true);
  const [useRegex, setUseRegex] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [tokenFileName, setTokenFileName] = useState<string | null>(null);
  const [tokenFormat, setTokenFormat] = useState<'keyValue' | 'json' | 'csv'>('keyValue');

  const sourceFileRef = useRef<HTMLInputElement>(null);
  const tokenFileRef = useRef<HTMLInputElement>(null);

  // Parse token file content into replacement pairs
  const parseTokens = useCallback((content: string, format: TokenFormat): ReplacementPair[] => {
    const pairs: ReplacementPair[] = [];
    setError(null);

    try {
      parseTokenFile(content, format).forEach((token, index) => {
        pairs.push({ id: `pair-${index}`, ...token, enabled: true });
      });
    } catch (err) {
      setError(`Failed to parse tokens: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }

    return pairs;
  }, []);

  // Load tokens from content
  const loadTokensFromContent = useCallback((content: string) => {
    const pairs = parseTokens(content, tokenFormat);
    setReplacementPairs(pairs);
    setResult(null);
  }, [parseTokens, tokenFormat]);

  // Handle source file upload
  const handleSourceFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      updateInput(content);
      setSourceFileName(file.name);
      setError(null);
    };
    reader.onerror = () => {
      setError('Failed to read source file');
    };
    reader.readAsText(file);

    if (sourceFileRef.current) {
      sourceFileRef.current.value = '';
    }
  }, [updateInput]);

  // Handle token file upload
  const handleTokenFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setTokenFileContent(content);
      setTokenFileName(file.name);

      // Auto-detect format based on file extension or content
      let detectedFormat: 'keyValue' | 'json' | 'csv' = tokenFormat;
      if (file.name.endsWith('.json')) {
        detectedFormat = 'json';
        setTokenFormat('json');
      } else if (file.name.endsWith('.csv')) {
        detectedFormat = 'csv';
        setTokenFormat('csv');
      }

      const pairs = parseTokens(content, detectedFormat);
      setReplacementPairs(pairs);
      setResult(null);
    };
    reader.onerror = () => {
      setError('Failed to read token file');
    };
    reader.readAsText(file);

    if (tokenFileRef.current) {
      tokenFileRef.current.value = '';
    }
  }, [parseTokens, tokenFormat]);

  // Perform replacement
  const performReplacement = useCallback(() => {
    setResult(null);
    setError(null);

    const enabledPairs = replacementPairs.filter(pair => pair.enabled && pair.search);

    try {
      const replaced = replaceAll(inputText, enabledPairs, { caseSensitive, useRegex });
      if ('error' in replaced) {
        setError(replaced.error);
        return;
      }
      setResult({ source: inputText, ...replaced });
    } catch (err) {
      setError(`Replacement failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  }, [inputText, replacementPairs, caseSensitive, useRegex]);

  // Add manual replacement pair
  const addReplacementPair = useCallback(() => {
    setResult(null);
    setReplacementPairs(prev => [
      ...prev,
      {
        id: `pair-${Date.now()}`,
        search: '',
        replace: '',
        enabled: true,
      },
    ]);
  }, []);

  // Update a replacement pair
  const updateReplacementPair = useCallback((id: string, field: keyof ReplacementPair, value: string | boolean) => {
    setResult(null);
    setReplacementPairs(prev =>
      prev.map(pair =>
        pair.id === id ? { ...pair, [field]: value } : pair
      )
    );
  }, []);

  // Remove a replacement pair
  const removeReplacementPair = useCallback((id: string) => {
    setResult(null);
    setReplacementPairs(prev => prev.filter(pair => pair.id !== id));
  }, []);

  // Clear all
  const handleClear = useCallback(() => {
    updateInput('');
    setReplacementPairs([]);
    setTokenFileContent('');
    setSourceFileName(null);
    setTokenFileName(null);
    setError(null);
  }, [updateInput]);

  // Download output with Save As dialog
  const handleDownload = useCallback(async () => {
    if (!outputText) return;

    const defaultName = sourceFileName
      ? `replaced-${sourceFileName}`
      : 'replaced-output.txt';

    try {
      // Use File System Access API if available (Chrome/Edge)
      if ('showSaveFilePicker' in window) {
        const handle = await (window as Window & { showSaveFilePicker: (options?: SaveFilePickerOptions) => Promise<FileSystemFileHandle> }).showSaveFilePicker({
          suggestedName: defaultName,
          types: [{
            description: 'Text Files',
            accept: { 'text/plain': ['.txt'] },
          }],
        });
        const writable = await handle.createWritable();
        await writable.write(outputText);
        await writable.close();
      } else {
        // Fallback for browsers without File System Access API
        const blob = new Blob([outputText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = defaultName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      // User cancelled or error occurred
      if ((err as Error).name !== 'AbortError') {
        console.error('Save failed:', err);
      }
    }
  }, [outputText, sourceFileName]);

  // Save/export replacement pairs to file with Save As dialog
  const handleSaveTokens = useCallback(async () => {
    if (replacementPairs.length === 0) return;

    const content = serializeTokenFile(replacementPairs, tokenFormat);
    const [extension, mimeType] = {
      json: ['json', 'application/json'],
      csv: ['csv', 'text/csv'],
      keyValue: ['txt', 'text/plain'],
    }[tokenFormat];

    const defaultName = tokenFileName || `tokens.${extension}`;

    try {
      // Use File System Access API if available (Chrome/Edge)
      if ('showSaveFilePicker' in window) {
        const handle = await (window as Window & { showSaveFilePicker: (options?: SaveFilePickerOptions) => Promise<FileSystemFileHandle> }).showSaveFilePicker({
          suggestedName: defaultName,
          types: [{
            description: tokenFormat === 'json' ? 'JSON Files' : tokenFormat === 'csv' ? 'CSV Files' : 'Text Files',
            accept: { [mimeType]: [`.${extension}`] },
          }],
        });
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
      } else {
        // Fallback for browsers without File System Access API
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = defaultName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      // User cancelled or error occurred
      if ((err as Error).name !== 'AbortError') {
        console.error('Save failed:', err);
      }
    }
  }, [replacementPairs, tokenFormat, tokenFileName]);

  // Stats
  const stats = useMemo(() => ({
    inputChars: inputText.length,
    outputChars: outputText.length,
    pairsCount: replacementPairs.filter(p => p.enabled).length,
    matchCount,
  }), [inputText, outputText, replacementPairs, matchCount]);

  const missedPatterns = useRegex ? [] : (currentResult?.unmatched ?? []).filter(looksLikeRegex);

  return (
    <div className="min-w-0 space-y-4">
      {/* Error Display */}
      {error && (
        <div role="status" className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200/50 dark:border-red-500/30 text-red-600 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Top Controls */}
      <div className="tool-panel flex flex-wrap items-center gap-3 p-3">
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={caseSensitive}
            onChange={(e) => {
              setCaseSensitive(e.target.checked);
              setResult(null);
            }}
            className="w-4 h-4 rounded border-gray-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Case Sensitive</span>
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={useRegex}
            onChange={(e) => {
              setUseRegex(e.target.checked);
              setResult(null);
              setError(null);
            }}
            className="w-4 h-4 rounded border-gray-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Regular expression</span>
        </label>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600 dark:text-slate-300">Token Format:</span>
          <select
            aria-label="Token format"
            value={tokenFormat}
            onChange={(e) => setTokenFormat(e.target.value as 'keyValue' | 'json' | 'csv')}
            className="tool-field"
          >
            <option value="keyValue">Key=&gt;Value</option>
            <option value="json">JSON</option>
            <option value="csv">CSV</option>
          </select>
        </div>
        <div className="text-xs text-gray-500 dark:text-slate-400 bg-gray-100 dark:bg-slate-800 px-2 py-1 rounded">
          {useRegex
            ? 'Searches are regular expressions. Use $1 or $2 to insert captured groups.'
            : 'Searches and replacements are plain text, used exactly as typed.'}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left Column - Input & Tokens */}
        <div className="min-w-0 space-y-4">
          {/* Source Text Panel */}
          <div className="tool-panel flex min-w-0 flex-col overflow-hidden">
            <PanelHeader title={sourceFileName ? `Source - ${sourceFileName}` : 'Source Text'}>
              <input
                ref={sourceFileRef}
                type="file"
                accept=".txt,.html,.xml,.json,.md,.csv,*"
                onChange={handleSourceFileUpload}
                className="hidden"
              />
              <button
                onClick={() => sourceFileRef.current?.click()}
                className="tool-secondary"
              >
                <UploadIcon size={14} />
                <span>Load File</span>
              </button>
              <CopyButton text={inputText} ariaLabel="Copy source text" />
              <button
                onClick={handleClear}
                className="tool-secondary"
              >
                <TrashIcon size={14} />
                <span>Clear All</span>
              </button>
            </PanelHeader>
            <div className="h-56">
              <CodeEditor
                value={inputText}
                ariaLabel="Source text"
                onChange={updateInput}
                placeholder="Enter or paste your source text here, or load from file..."
              />
            </div>
          </div>

          {/* Token File Panel */}
          <div className="tool-panel flex min-w-0 flex-col overflow-hidden">
            <PanelHeader title={tokenFileName ? `Tokens - ${tokenFileName}` : 'Replacement Tokens'}>
              <input
                ref={tokenFileRef}
                type="file"
                accept=".txt,.json,.csv,*"
                onChange={handleTokenFileUpload}
                className="hidden"
              />
              <button
                onClick={() => tokenFileRef.current?.click()}
                className="tool-secondary"
              >
                <UploadIcon size={14} />
                <span>Load Tokens</span>
              </button>
              <button
                onClick={() => loadTokensFromContent(tokenFileContent)}
                className="tool-secondary"
              >
                <SparklesIcon size={14} />
                <span>Parse Tokens</span>
              </button>
            </PanelHeader>
            <div className="h-32">
              <CodeEditor
                value={tokenFileContent}
                ariaLabel="Replacement tokens"
                onChange={setTokenFileContent}
                placeholder={`Enter replacement tokens (${tokenFormat === 'keyValue' ? 'key=>value per line' : tokenFormat === 'json' ? '{"key": "value"}' : 'search,replace per line'})...`}
              />
            </div>
          </div>
        </div>

        {/* Right Column - Pairs & Output */}
        <div className="min-w-0 space-y-4">
          {/* Replacement Pairs Panel */}
          <div className="tool-panel flex min-w-0 flex-col overflow-hidden">
            <PanelHeader title={`Replacement Pairs (${replacementPairs.length})`}>
              <button
                onClick={handleSaveTokens}
                disabled={replacementPairs.length === 0}
                className="tool-secondary"
              >
                <SaveIcon size={14} />
                <span>Save Tokens</span>
              </button>
              <button
                onClick={addReplacementPair}
                className="tool-secondary"
              >
                <PlusIcon size={14} />
                <span>Add Pair</span>
              </button>
            </PanelHeader>
            <div className="p-4 max-h-64 overflow-auto">
              {replacementPairs.length === 0 ? (
                <div className="text-center py-6 text-slate-600 dark:text-slate-400 text-sm">
                  No replacement pairs. Load from token file or add manually.
                </div>
              ) : (
                <div className="space-y-2">
                  {replacementPairs.map((pair) => (
                    <div
                      key={pair.id}
                      className={`flex items-center gap-2 p-2 rounded-lg ${
                        pair.enabled
                          ? 'bg-gray-50 dark:bg-slate-800/50'
                          : 'bg-gray-100/50 dark:bg-slate-800/30 opacity-60'
                      } border border-gray-200/50 dark:border-slate-700/50`}
                    >
                      <input
                        type="checkbox"
                        checked={pair.enabled}
                        aria-label="Enable replacement pair"
                        onChange={(e) => updateReplacementPair(pair.id, 'enabled', e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
                      />
                      <input
                        type="text"
                        value={pair.search}
                        onChange={(e) => updateReplacementPair(pair.id, 'search', e.target.value)}
                        placeholder="Search"
                        aria-label="Search text"
                        className="tool-field min-w-0 flex-1 font-mono"
                      />
                      <ArrowRightIcon size={14} className="text-gray-400 dark:text-slate-500 flex-shrink-0" />
                      <input
                        type="text"
                        value={pair.replace}
                        onChange={(e) => updateReplacementPair(pair.id, 'replace', e.target.value)}
                        placeholder="Replacement"
                        aria-label="Replacement text"
                        className="tool-field min-w-0 flex-1 font-mono"
                      />
                      <button
                        onClick={() => removeReplacementPair(pair.id)}
                        type="button"
                        aria-label="Remove replacement pair"
                        className="tool-secondary"
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Replace Button */}
          <button
            onClick={performReplacement}
            disabled={!inputText || !replacementPairs.some(pair => pair.enabled && pair.search)}
            className="tool-primary w-full"
          >
            <ReplaceIcon size={18} />
            <span>Replace All</span>
          </button>

          {/* Output Panel */}
          <div className="tool-panel flex min-w-0 flex-col overflow-hidden">
            <PanelHeader title={`Output ${matchCount > 0 ? `(${matchCount} replacements)` : ''}`}>
              {currentResult && (
                <>
                  <button type="button" onClick={() => updateInput(outputText)} className="tool-secondary">
                    Use as input
                  </button>
                  <CopyButton text={outputText} ariaLabel="Copy replaced text" />
                  <button
                    onClick={handleDownload}
                    disabled={!outputText}
                    className="tool-secondary"
                  >
                    <DownloadIcon size={14} />
                    <span>Download</span>
                  </button>
                </>
              )}
            </PanelHeader>
            {missedPatterns.length > 0 && (
              <p role="status" className="break-words px-3 pt-2 text-sm text-amber-700 dark:text-amber-300">
                No matches for {missedPatterns[0]}{missedPatterns.length > 1 && ` and ${missedPatterns.length - 1} more`}, read as plain text. Turn on &quot;Regular expression&quot; to use patterns.
              </p>
            )}
            <div className="h-56">
              <CodeEditor
                value={outputText}
                ariaLabel="Replaced output"
                placeholder={currentResult ? "The result is empty" : "Replaced output will appear here…"}
                readOnly
              />
            </div>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="flex flex-wrap items-center justify-center gap-6 px-4 py-3 rounded-xl bg-gray-50/50 dark:bg-slate-800/30 border border-gray-200/50 dark:border-slate-700/50 text-sm">
        <div className="flex items-center gap-2 text-gray-600 dark:text-slate-400">
          <span className="font-medium">Input:</span>
          <span>{stats.inputChars.toLocaleString('en-US')} chars</span>
        </div>
        <div className="flex items-center gap-2 text-gray-600 dark:text-slate-400">
          <span className="font-medium">Output:</span>
          <span>{stats.outputChars.toLocaleString('en-US')} chars</span>
        </div>
        <div className="flex items-center gap-2 text-gray-600 dark:text-slate-400">
          <span className="font-medium">Pairs:</span>
          <span>{stats.pairsCount}</span>
        </div>
        <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
          <span className="font-medium">Matches:</span>
          <span>{stats.matchCount}</span>
        </div>
      </div>
    </div>
  );
};

// Additional icons needed for this component
const UploadIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const DownloadIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

const PlusIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const ArrowRightIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const ReplaceIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M11 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6" />
    <path d="M9.5 11.5L11 13L21 3" />
  </svg>
);

const SaveIcon: React.FC<{ size?: number; className?: string }> = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
);

export default TextReplacer;
