'use client';

import React from 'react';
import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';
import { useFileIO } from '@/hooks/useFileIO';
import { DownloadIcon } from '@/components/shared/Icons';
import { ConversionResult } from '../utils/timestampUtils';

interface ResultsPanelProps {
  conversions: ConversionResult[];
  timezone: string;
}

export default function ResultsPanel({ conversions, timezone }: ResultsPanelProps) {
  const { downloadFile } = useFileIO();

  const handleDownload = () => {
    const lines = conversions.map((conversion) => `${conversion.label}: ${conversion.value}`);
    downloadFile([`Output timezone: ${timezone}`, ...lines].join('\n'), 'timestamp-conversions.txt');
  };

  return (
    <div className="tool-panel min-w-0">
      <PanelHeader title="Conversions">
        {conversions.length > 0 && (
          <button type="button" onClick={handleDownload} className="tool-secondary">
            <DownloadIcon size={16} />
            Download
          </button>
        )}
      </PanelHeader>

      <div className="p-3 sm:p-4">
        {conversions.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Enter a timestamp or date string to see conversions.
          </p>
        ) : (
          <dl className="divide-y divide-slate-200 dark:divide-slate-700">
            {conversions.map(({ label, value }) => (
              <div key={label} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2">
                <div className="min-w-0 flex-1">
                  <dt className="break-words text-xs text-slate-600 dark:text-slate-300">{label}</dt>
                  <dd className="select-all break-all font-mono text-sm">{value}</dd>
                </div>
                <CopyButton text={value} ariaLabel={`Copy ${label}`} />
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
