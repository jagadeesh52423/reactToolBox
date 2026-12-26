'use client';

import React, { useState } from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import { useFileIO } from '@/hooks/useFileIO';
import { DownloadIcon } from '@/components/shared/Icons';
import { formatRunDate, CronFieldCount, CronRun } from '../utils/cronUtils';

interface CronResultsPanelProps {
  description: string;
  nextRuns: CronRun[] | null;
  isValid: boolean;
  expression: string;
  fieldCount: CronFieldCount;
}

export default function CronResultsPanel({
  description,
  nextRuns,
  isValid,
  expression,
  fieldCount,
}: CronResultsPanelProps) {
  const [displayTimezone, setDisplayTimezone] = useState<'local' | 'utc'>('local');
  const showSeconds = fieldCount >= 6;
  const timezone = nextRuns === null ? '' : Intl.DateTimeFormat().resolvedOptions().timeZone;
  const runs = isValid ? nextRuns : null;
  const { downloadFile } = useFileIO();
  const formatRun = (run: Date) => formatRunDate(run, showSeconds, displayTimezone);

  const handleDownload = () => {
    if (!runs?.length) return;
    const report = [
      `Expression: ${expression}`,
      `Description: ${description}`,
      `Schedule timezone: ${timezone}`,
      `Displayed times: ${displayTimezone === 'utc' ? 'UTC' : timezone}`,
      '',
      `Next ${runs.length} runs:`,
      ...runs.map((run, index) => `  ${index + 1}. ${formatRun(run)}${run.note ? ` (${run.note})` : ''}`),
    ].join('\n');
    downloadFile(report, 'cron-schedule.txt');
  };

  return (
    <div className="tool-panel min-w-0">
      <PanelHeader title="Upcoming Runs">
        {!!runs?.length && (
          <button type="button" onClick={handleDownload} className="tool-secondary">
            <DownloadIcon size={16} />
            Download
          </button>
        )}
      </PanelHeader>

      <div className="space-y-3 p-3 sm:p-4">
        {timezone && <p className="text-sm text-slate-600 dark:text-slate-300">Browser timezone <strong>{timezone}</strong></p>}
        {!isValid && <p className="text-sm text-slate-600 dark:text-slate-300">Enter a valid expression to see upcoming runs.</p>}
        {isValid && runs === null && <p className="text-sm text-slate-600 dark:text-slate-300">Calculating upcoming runs…</p>}
        {runs?.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-300">No upcoming runs found through 2099.</p>}
        {!!runs?.length && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="cron-display-timezone" className="text-sm font-medium">Show run times in</label>
              <select
                id="cron-display-timezone"
                className="tool-field"
                value={displayTimezone}
                onChange={(event) => setDisplayTimezone(event.target.value === 'utc' ? 'utc' : 'local')}
              >
                <option value="local">Browser timezone</option>
                <option value="utc">UTC (ISO 8601)</option>
              </select>
            </div>
            <ol className="list-inside list-decimal divide-y divide-slate-200 dark:divide-slate-700">
              {/* Keyed by position: Chromium misnumbers items that React moves or removes. */}
              {runs.map((run, index) => (
                <li key={index} className="py-2 text-sm">
                  <time dateTime={run.toISOString()} className="font-mono">{formatRun(run)}</time>
                  {run.note && <span className="block text-xs text-amber-700 dark:text-amber-300">{run.note}</span>}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
