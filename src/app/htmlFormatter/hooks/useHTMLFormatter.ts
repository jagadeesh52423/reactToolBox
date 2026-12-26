import { useState, useCallback, useMemo } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { HTMLFormattingService } from '../services/HTMLFormattingService';
import { FormatOptions } from '../models/HTMLToken';
import { ValidationResult } from '../validators/HTMLValidator';
import { downloadFile, generateFilename } from '../utils/fileUtils';

/**
 * Custom hook for HTML formatting logic
 * Separates business logic from UI components
 */
export const useHTMLFormatter = (defaultHTML: string = '') => {
  const [inputHTML, setInputHTML] = useLocalStorage<string>('reactToolBox_htmlFormatter_input', defaultHTML);
  const [formattedHTML, setFormattedHTML] = useState<string>('');
  const [highlightedHTML, setHighlightedHTML] = useState<string>('');
  const [indentSize, setIndentSize] = useState<number>(2);
  const [error, setError] = useState<string>('');
  const [showOutput, setShowOutput] = useState<boolean>(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [currentFilename, setCurrentFilename] = useState<string>('');

  // Create service instance once
  const formattingService = useMemo(() => new HTMLFormattingService(), []);

  // Format options
  const formatOptions = useMemo(
    (): FormatOptions => ({
      indentSize,
      preserveInlineContent: true,
    }),
    [indentSize]
  );

  // Input statistics
  const inputStats = useMemo(() => {
    if (!inputHTML) {
      return { characters: 0, lines: 0, tags: 0, tokens: 0 };
    }
    try {
      return formattingService.getStatistics(inputHTML);
    } catch {
      return { characters: inputHTML.length, lines: 1, tags: 0, tokens: 0 };
    }
  }, [inputHTML, formattingService]);

  // Output statistics
  const outputStats = useMemo(() => {
    if (!formattedHTML) {
      return { characters: 0, lines: 0, tags: 0, tokens: 0 };
    }
    try {
      return formattingService.getStatistics(formattedHTML);
    } catch {
      return { characters: formattedHTML.length, lines: 1, tags: 0, tokens: 0 };
    }
  }, [formattedHTML, formattingService]);

  const clearResult = useCallback(() => {
    setFormattedHTML('');
    setHighlightedHTML('');
    setError('');
    setShowOutput(false);
    setValidationResult(null);
  }, []);

  const formatHTML = useCallback((): boolean => {
    clearResult();
    try {
      const validation = formattingService.validateHTML(inputHTML);
      const result = formattingService.formatAndHighlight(inputHTML, formatOptions);
      setFormattedHTML(result.formatted);
      setHighlightedHTML(result.highlighted);
      setValidationResult(validation);
      setShowOutput(true);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown formatting error');
      return false;
    }
  }, [clearResult, inputHTML, formatOptions, formattingService]);

  const updateInput = useCallback((html: string) => {
    setInputHTML(html);
    clearResult();
  }, [setInputHTML, clearResult]);

  const clearInput = useCallback(() => {
    updateInput('');
    setCurrentFilename('');
  }, [updateInput]);

  const loadFile = useCallback((content: string, filename: string) => {
    updateInput(content);
    setCurrentFilename(filename);
  }, [updateInput]);

  const downloadFormattedHTML = useCallback(() => {
    if (!showOutput || !formattedHTML) return false;

    const filename = currentFilename
      ? currentFilename.replace(/\.html?$/i, '-formatted.html')
      : generateFilename('formatted-html');

    downloadFile(formattedHTML, filename, 'text/html');
    return true;
  }, [formattedHTML, currentFilename, showOutput]);

  const updateIndentSize = useCallback((size: number) => {
    if (size === indentSize) return;
    setIndentSize(size);
    clearResult();
  }, [indentSize, clearResult]);

  return {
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
  };
};
