'use client';

import React, { useState, useCallback } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import GeneratorPanel from './GeneratorPanel';
import OutputPanel from './OutputPanel';
import { IdType, FormatOptions, generateBatch, getIdTypeLabel } from '../utils/idGenerators';

interface HistoryEntry {
  ids: string[];
  type: string;
  timestamp: number;
}

/**
 * UuidGeneratorTool Component
 *
 * Main orchestrator for the UUID/ID Generator tool.
 * Manages state for ID type, format options, generated IDs, and history.
 * Two-panel layout: GeneratorPanel (settings) + OutputPanel (results).
 */
export default function UuidGeneratorTool() {
  const [idType, setIdType] = useLocalStorage<IdType>('reactToolBox_uuidGenerator_type', 'uuid-v4');
  const [quantity, setQuantity] = useLocalStorage<number>('reactToolBox_uuidGenerator_qty', 1);
  const [format, setFormat] = useState<FormatOptions>({
    hyphens: true,
    uppercase: false,
  });
  const [generatedIds, setGeneratedIds] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [error, setError] = useState('');

  const handleGenerate = useCallback(() => {
    try {
      const ids = generateBatch(idType, quantity, format);
      setGeneratedIds(ids);
      setError('');

      setHistory((prev) => {
        const entry: HistoryEntry = {
          ids,
          type: getIdTypeLabel(idType),
          timestamp: Date.now(),
        };
        return [entry, ...prev].slice(0, 10);
      });
    } catch {
      setGeneratedIds([]);
      setError('Failed to generate IDs.');
    }
  }, [idType, quantity, format]);

  const handleClear = useCallback(() => {
    setGeneratedIds([]);
  }, []);

  return (
    <section className="tool-page grid min-h-[var(--tool-content-height)] items-start gap-4 p-3 sm:p-4 lg:grid-cols-2">
      <div className="min-w-0 space-y-2">
        <GeneratorPanel
          idType={idType}
          quantity={quantity}
          format={format}
          onIdTypeChange={setIdType}
          onQuantityChange={setQuantity}
          onFormatChange={setFormat}
          onGenerate={handleGenerate}
        />
        <p role="status" className={error ? 'text-sm text-red-700 dark:text-red-300' : 'sr-only'}>
          {error || (generatedIds.length > 0 ? `Generated ${generatedIds.length} IDs` : '')}
        </p>
      </div>
      <OutputPanel generatedIds={generatedIds} history={history} onClear={handleClear} />
    </section>
  );
}
