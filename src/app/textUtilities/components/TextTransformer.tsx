'use client';
import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import CopyButton from '@/components/common/CopyButton';
import CodeEditor from '@/components/common/CodeEditor';
import {
  toUpperCase, toLowerCase, toTitleCase, toSentenceCase,
  toCamelCase, toPascalCase, toSnakeCase, toKebabCase,
  toConstantCase, toDotCase, toPathCase, toAlternatingCase, toInverseCase,
  countCharacters, countWords, countLines,
  trimWhitespace, removeExtraSpaces, sortLines, removeDuplicateLines, removeEmptyLines,
  encodeURL, decodeURL
} from '../utils/textUtils';
import TextStatusBar from './TextStatusBar';
import {
  TrashIcon,
  CaseUpperIcon,
  WandIcon,
  LinkIcon,
  HashIcon,
  ReplaceIcon
} from '@/components/shared/Icons';
import TextReplacer from './TextReplacer';
import PanelHeader from '@/components/common/PanelHeader';

const DEFAULT_TEXT = `Hello World! This is some sample text.
It has multiple lines and some extra   spaces.
You can transform it using various text utilities.`;

type Category = 'case' | 'format' | 'encoding' | 'counting' | 'replace';

interface TransformOption {
  id: string;
  label: string;
  description: string;
  transform: (text: string) => string;
  category: Category;
}

const TRANSFORM_OPTIONS: TransformOption[] = [
  // Case transformations
  { id: 'uppercase', label: 'UPPERCASE', description: 'Convert all letters to uppercase', transform: toUpperCase, category: 'case' },
  { id: 'lowercase', label: 'lowercase', description: 'Convert all letters to lowercase', transform: toLowerCase, category: 'case' },
  { id: 'titlecase', label: 'Title Case', description: 'Capitalize the first letter of each word', transform: toTitleCase, category: 'case' },
  { id: 'sentencecase', label: 'Sentence case', description: 'Capitalize the first letter of sentence', transform: toSentenceCase, category: 'case' },
  { id: 'camelcase', label: 'camelCase', description: 'Join words with first word lowercase', transform: toCamelCase, category: 'case' },
  { id: 'pascalcase', label: 'PascalCase', description: 'Join words with each word capitalized', transform: toPascalCase, category: 'case' },
  { id: 'snakecase', label: 'snake_case', description: 'Join words with underscores', transform: toSnakeCase, category: 'case' },
  { id: 'kebabcase', label: 'kebab-case', description: 'Join words with hyphens', transform: toKebabCase, category: 'case' },
  { id: 'constantcase', label: 'CONSTANT_CASE', description: 'Uppercase with underscores', transform: toConstantCase, category: 'case' },
  { id: 'dotcase', label: 'dot.case', description: 'Join words with dots', transform: toDotCase, category: 'case' },
  { id: 'pathcase', label: 'path/case', description: 'Join words with forward slashes', transform: toPathCase, category: 'case' },
  { id: 'alternatingcase', label: 'aLtErNaTiNg', description: 'Alternate between lower and upper case', transform: toAlternatingCase, category: 'case' },
  { id: 'inversecase', label: 'Inverse Case', description: 'Swap uppercase and lowercase letters', transform: toInverseCase, category: 'case' },

  // Formatting
  { id: 'trim', label: 'Trim Whitespace', description: 'Remove leading and trailing whitespace', transform: trimWhitespace, category: 'format' },
  { id: 'singlespace', label: 'Remove Extra Spaces', description: 'Replace multiple spaces with single space', transform: removeExtraSpaces, category: 'format' },
  { id: 'sortlines', label: 'Sort lines', description: 'Sort lines A to Z, with item2 before item10', transform: sortLines, category: 'format' },
  { id: 'uniquelines', label: 'Remove duplicate lines', description: 'Keep the first of each identical line', transform: removeDuplicateLines, category: 'format' },
  { id: 'emptylines', label: 'Remove empty lines', description: 'Remove blank lines', transform: removeEmptyLines, category: 'format' },

  // Encoding
  { id: 'encodeurl', label: 'URL Encode', description: 'Encode special characters for URLs', transform: encodeURL, category: 'encoding' },
  { id: 'decodeurl', label: 'URL Decode', description: 'Decode URL-encoded characters', transform: decodeURL, category: 'encoding' },

  // Counting
  { id: 'countchars', label: 'Count Characters', description: 'Count total characters', transform: (t) => `Characters: ${countCharacters(t)}`, category: 'counting' },
  { id: 'countwords', label: 'Count Words', description: 'Count total words', transform: (t) => `Words: ${countWords(t)}`, category: 'counting' },
  { id: 'countlines', label: 'Count Lines', description: 'Count total lines', transform: (t) => `Lines: ${countLines(t)}`, category: 'counting' },
];

const CATEGORY_CONFIG: Record<Category, { label: string; icon: React.ReactNode }> = {
  case: { label: 'Case Conversion', icon: <CaseUpperIcon size={16} /> },
  format: { label: 'Formatting', icon: <WandIcon size={16} /> },
  encoding: { label: 'Encoding', icon: <LinkIcon size={16} /> },
  counting: { label: 'Counting', icon: <HashIcon size={16} /> },
  replace: { label: 'Find & Replace', icon: <ReplaceIcon size={16} /> },
};

const TextTransformer: React.FC = () => {
  const [inputText, setInputText] = useLocalStorage<string>('reactToolBox_textUtilities_input', DEFAULT_TEXT);
  const [result, setResult] = useState<{ text: string; label: string } | null>(null);
  const outputText = result?.text ?? '';
  const [activeCategory, setActiveCategory] = useState<Category>('case');
  const [hasOpenedReplacer, setHasOpenedReplacer] = useState(false);
  const [pasteError, setPasteError] = useState('');
  const inputRevision = useRef(0);

  const updateInput = useCallback((value: string) => {
    inputRevision.current += 1;
    setInputText(value);
    setResult(null);
    setPasteError('');
  }, [setInputText]);

  // Calculate text statistics
  const calculateStats = useCallback((text: string) => {
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
    return {
      characters: countCharacters(text),
      words: countWords(text),
      lines: countLines(text),
      sentences,
    };
  }, []);

  const inputStats = useMemo(() => calculateStats(inputText), [inputText, calculateStats]);
  const outputStats = useMemo(() => calculateStats(outputText), [outputText, calculateStats]);

  const handlePaste = async () => {
    const revision = ++inputRevision.current;
    setPasteError('');
    try {
      const text = await navigator.clipboard.readText();
      if (revision === inputRevision.current) updateInput(text);
    } catch {
      if (revision === inputRevision.current) {
        setPasteError('Clipboard access failed. Paste directly into the editor.');
      }
    }
  };

  const filteredOptions = TRANSFORM_OPTIONS.filter(option => option.category === activeCategory);

  return (
    <section className="tool-page flex min-h-[var(--tool-content-height)] min-w-0 flex-col">
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4">
        <div role="group" aria-label="Text operation categories" className="flex flex-wrap gap-2">
          {(Object.keys(CATEGORY_CONFIG) as Category[]).map((category) => {
            const config = CATEGORY_CONFIG[category];
            const selected = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  inputRevision.current += 1;
                  setPasteError('');
                  if (category === 'replace') setHasOpenedReplacer(true);
                  setActiveCategory(category);
                }}
                className={selected ? 'tool-primary' : 'tool-secondary'}
              >
                {config.icon}
                {config.label}
              </button>
            );
          })}
        </div>

        {hasOpenedReplacer && (
          <div hidden={activeCategory !== 'replace'}>
            <TextReplacer inputText={inputText} onInputChange={updateInput} />
          </div>
        )}

        {activeCategory !== 'replace' && (
          <div className="grid min-w-0 flex-1 content-start gap-4 lg:grid-cols-2 lg:grid-rows-[minmax(16rem,1fr)_auto]">
            <div className="tool-panel flex min-w-0 flex-col overflow-hidden">
              <PanelHeader title="Input Text">
                {!inputText && (
                  <button type="button" onClick={() => updateInput(DEFAULT_TEXT)} className="tool-secondary">
                    Load example
                  </button>
                )}
                <button type="button" onClick={handlePaste} className="tool-secondary">Paste</button>
                <CopyButton text={inputText} ariaLabel="Copy input" />
                <button type="button" onClick={() => updateInput('')} disabled={!inputText} className="tool-secondary">
                  <TrashIcon size={14} />
                  Clear
                </button>
              </PanelHeader>
              {pasteError && <p role="status" className="px-3 pt-2 text-sm text-red-700 dark:text-red-300">{pasteError}</p>}
              <div className="h-56 lg:h-auto lg:min-h-56 lg:flex-1">
                <CodeEditor
                  value={inputText}
                  ariaLabel="Input text"
                  onChange={updateInput}
                  placeholder="Enter or paste your text…"
                />
              </div>
            </div>
            <div className="tool-panel min-w-0 lg:col-start-1 lg:row-start-2">
              <div role="group" aria-label={CATEGORY_CONFIG[activeCategory].label} className="flex flex-wrap gap-2 p-3">
                {filteredOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    disabled={!inputText}
                    title={option.description}
                    className="tool-secondary"
                    onClick={() => setResult({ text: option.transform(inputText), label: option.label })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="tool-panel flex min-w-0 flex-col overflow-hidden lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <PanelHeader title={result ? `Output · ${result.label}` : 'Output'}>
                <button
                  type="button"
                  disabled={!result}
                  onClick={() => result && updateInput(result.text)}
                  className="tool-secondary"
                >
                  Use as input
                </button>
                <CopyButton text={outputText} ariaLabel="Copy output" />
              </PanelHeader>
              <div className="h-56 lg:h-auto lg:min-h-56 lg:flex-1">
                <CodeEditor
                  value={outputText}
                  ariaLabel="Transformed output"
                  placeholder={result ? 'The result is empty' : 'Transformed output will appear here…'}
                  readOnly
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {activeCategory !== 'replace' && (
        <TextStatusBar inputStats={inputStats} outputStats={outputStats} hasOutput={Boolean(result)} />
      )}
    </section>
  );
};

export default TextTransformer;
