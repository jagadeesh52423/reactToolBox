'use client';

import React, { useMemo, useState } from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import { getTimezones, isValidTimezone } from '../utils/timestampUtils';
import type { TimestampUnit } from '../utils/timestampUtils';

interface InputPanelProps {
  input: string;
  currentTime: Date | null;
  timezone: string;
  localTimezone: string;
  unit: TimestampUnit;
  error: string | null;
  onInputChange: (value: string) => void;
  onUnitChange: (unit: TimestampUnit) => void;
  onTimezoneChange: (tz: string) => void;
  onUseCurrentTime: () => void;
  onDatePickerChange: (value: string) => void;
}

export default function InputPanel({
  input,
  currentTime,
  timezone,
  localTimezone,
  unit,
  error,
  onInputChange,
  onUnitChange,
  onTimezoneChange,
  onUseCurrentTime,
  onDatePickerChange,
}: InputPanelProps) {
  const [timezoneDraft, setTimezoneDraft] = useState<string | null>(null);
  const [timezoneError, setTimezoneError] = useState(false);
  const isClientReady = currentTime !== null;
  const timezones = useMemo(() => isClientReady ? getTimezones() : [], [isClientReady]);
  const currentUnix = currentTime && Math.floor(currentTime.getTime() / 1000);
  const currentISO = currentTime?.toISOString();

  const handleTimezoneInput = (value: string) => {
    setTimezoneDraft(value);
    setTimezoneError(false);
    if (isValidTimezone(value)) onTimezoneChange(value.trim());
  };

  const applyTimezone = (value: string) => {
    setTimezoneDraft(null);
    setTimezoneError(false);
    onTimezoneChange(value);
  };

  const finishTimezoneInput = () => {
    if (timezoneDraft === null) return;
    if (isValidTimezone(timezoneDraft)) {
      setTimezoneDraft(null);
    } else {
      setTimezoneError(true);
    }
  };

  return (
    <div className="tool-panel min-w-0">
      <PanelHeader title="Input" />

      <div className="space-y-4 p-3 sm:p-4">
        <div>
          <label htmlFor="timestamp-input" className="mb-1 block text-sm font-medium">
            Timestamp or date string
          </label>
          <input
            id="timestamp-input"
            type="text"
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder="1700000000 or 2024-01-15T10:30:00Z"
            className="tool-field w-full font-mono"
            aria-invalid={!!error}
            aria-describedby={error ? 'timestamp-error' : undefined}
            spellCheck={false}
          />
          {error && <p id="timestamp-error" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-32 flex-1">
            <label htmlFor="timestamp-unit" className="mb-1 block text-sm font-medium">
              Unix timestamp unit
            </label>
            <select
              id="timestamp-unit"
              value={unit}
              onChange={(e) => onUnitChange(e.target.value as TimestampUnit)}
              className="tool-field w-full"
            >
              <option value="auto">Auto-detect</option>
              <option value="seconds">Seconds</option>
              <option value="milliseconds">Milliseconds</option>
              <option value="microseconds">Microseconds</option>
              <option value="nanoseconds">Nanoseconds</option>
            </select>
          </div>
          <button type="button" className="tool-primary" onClick={onUseCurrentTime}>Use Now</button>
        </div>

        <div>
          <label htmlFor="timezone-select" className="mb-1 block text-sm font-medium">Output timezone</label>
          <input
            id="timezone-select"
            type="text"
            list="timezone-list"
            value={timezoneDraft ?? timezone}
            onChange={(e) => handleTimezoneInput(e.target.value)}
            onBlur={finishTimezoneInput}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setTimezoneDraft(null);
                setTimezoneError(false);
              }
            }}
            className="tool-field w-full"
            aria-invalid={timezoneError}
            aria-describedby={timezoneError ? 'timezone-error' : undefined}
            spellCheck={false}
          />
          <datalist id="timezone-list">
            {timezones.map((tz) => <option key={tz} value={tz} />)}
          </datalist>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Quick timezone choices">
            <button
              type="button"
              className="tool-secondary"
              disabled={timezoneDraft === null && timezone === 'UTC'}
              onClick={() => applyTimezone('UTC')}
            >
              Use UTC
            </button>
            {localTimezone !== 'UTC' && (
              <button
                type="button"
                className="tool-secondary"
                disabled={timezoneDraft === null && timezone === localTimezone}
                onClick={() => applyTimezone(localTimezone)}
              >
                Use browser timezone
              </button>
            )}
          </div>
          {timezoneError && (
            <p id="timezone-error" className="mt-2 text-sm text-red-700 dark:text-red-300">
              Enter a timezone such as UTC or Asia/Kolkata. Using {timezone}.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="date-picker" className="mb-1 block text-sm font-medium">Pick a browser-local date and time</label>
          <input
            id="date-picker"
            type="datetime-local"
            onChange={(e) => onDatePickerChange(e.target.value)}
            className="tool-field w-full min-w-0 max-w-full dark:[color-scheme:dark]"
            aria-describedby="date-picker-timezone"
          />
          <p id="date-picker-timezone" className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Browser timezone {localTimezone}
          </p>
        </div>

        <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
          <h3 className="text-sm font-medium">Current time</h3>
          <dl className="space-y-1 text-xs">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <dt className="text-slate-600 dark:text-slate-300">Unix (seconds)</dt>
              <dd className="font-mono">{currentUnix ?? '—'}</dd>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <dt className="text-slate-600 dark:text-slate-300">ISO 8601</dt>
              <dd className="break-all font-mono">{currentISO ?? '—'}</dd>
            </div>
          </dl>
          <button
            type="button"
            className="tool-secondary"
            disabled={!currentISO}
            onClick={() => onInputChange(new Date().toISOString())}
          >
            Use Current ISO
          </button>
        </div>
      </div>
    </div>
  );
}
