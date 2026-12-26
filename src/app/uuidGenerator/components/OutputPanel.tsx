'use client';

import React, { useState } from 'react';
import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';
import { useFileIO } from '@/hooks/useFileIO';
import { DownloadIcon } from '@/components/shared/Icons';
import { formatIdBatch, type BatchFormat } from '../utils/formatIdBatch';

interface HistoryEntry {
  ids: string[];
  type: string;
  timestamp: number;
}

interface OutputPanelProps {
  generatedIds: string[];
  history: HistoryEntry[];
  onClear: () => void;
}

/**
 * OutputPanel Component
 *
 * Right panel displaying generated IDs with individual copy buttons,
 * copy-all and clear actions, and a collapsible history section.
 */
export default function OutputPanel({
  generatedIds,
  history,
  onClear,
}: OutputPanelProps) {
  const [batchFormat, setBatchFormat] = useState<BatchFormat>('lines');
  const { downloadFile } = useFileIO();
  const batch = formatIdBatch(generatedIds, batchFormat);

  const handleDownload = () => {
    downloadFile(batch.text, batch.filename, batch.mimeType);
  };

  return (
    <div className="tool-panel min-w-0">
      <PanelHeader title="Generated IDs">
        {generatedIds.length > 0 && (
          <>
            <select
              aria-label="Batch output format"
              value={batchFormat}
              onChange={(event) => setBatchFormat(event.target.value as BatchFormat)}
              className="tool-field"
            >
              <option value="lines">One per line</option>
              <option value="comma">Comma-separated</option>
              <option value="json">JSON array</option>
            </select>
            <CopyButton text={batch.text} label="Copy all" />
            <button type="button" onClick={handleDownload} className="tool-secondary" aria-label="Download generated IDs">
              <DownloadIcon size={16} />
              Download
            </button>
            <button type="button" onClick={onClear} className="tool-secondary">
              Clear
            </button>
          </>
        )}
      </PanelHeader>

      <div className="space-y-4 p-3 sm:p-4">
        {/* Generated IDs List */}
        {generatedIds.length > 0 ? (
          <div className="space-y-2">
            {generatedIds.map((id, index) => (
              <div
                key={`${id}-${index}`}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-700"
              >
                <span className="text-xs text-slate-600 dark:text-slate-400 w-5 text-right shrink-0">
                  {index + 1}
                </span>
                <code className="min-w-0 flex-1 select-all break-all font-mono text-sm text-gray-900 dark:text-slate-100">
                  {id}
                </code>
                <CopyButton text={id} ariaLabel={`Copy ID ${index + 1}`} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-300">Generate IDs to see them here.</p>
        )}

        {/* History Section */}
        {history.length > 0 && (
          <details className="border-t border-slate-200 pt-3 dark:border-slate-700">
            <summary className="cursor-pointer py-1 text-sm font-medium">History ({history.length})</summary>
            <div className="mt-3 space-y-3">
              {history.map((entry, idx) => (
                <div
                  key={`${entry.timestamp}-${entry.ids[0]}`}
                  className="p-3 rounded-lg bg-gray-50 dark:bg-slate-800/40 border border-gray-200/30 dark:border-slate-700/30"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-gray-600 dark:text-slate-300">
                      {entry.type} ({entry.ids.length})
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {entry.ids.slice(0, 3).map((id, idIdx) => (
                      <div
                        key={`history-${idx}-${idIdx}`}
                        className="font-mono text-xs text-gray-500 dark:text-slate-400 truncate"
                      >
                        {id}
                      </div>
                    ))}
                    {entry.ids.length > 3 && (
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        ...and {entry.ids.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
