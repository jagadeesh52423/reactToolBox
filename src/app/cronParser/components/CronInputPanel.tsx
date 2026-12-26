'use client';

import React from 'react';
import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';
import CronPresets from './CronPresets';
import { CronFieldCount, getYearOptions } from '../utils/cronUtils';

interface BuilderValues {
  second: string;
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
  year: string;
}

interface CronInputPanelProps {
  expression: string;
  builderValues: BuilderValues;
  fieldCount: CronFieldCount;
  onExpressionChange: (expression: string) => void;
  onBuilderChange: (field: string, value: string) => void;
  onPresetSelect: (expression: string) => void;
  onFieldCountChange: (count: CronFieldCount) => void;
  error: string | null;
  description: string;
  note?: string;
  currentYear: number | null;
}

interface BuilderField {
  key: keyof BuilderValues;
  label: string;
  placeholder: string;
  options: Array<{ label: string; value: string }>;
  visibleIn: CronFieldCount[];
}

const BUILDER_FIELDS: BuilderField[] = [
  {
    key: 'second',
    label: 'Second',
    placeholder: '0-59',
    visibleIn: [6, 7],
    options: [
      { label: 'At :00 (0)', value: '0' },
      { label: 'Every second (*)', value: '*' },
      { label: 'Every 5 sec (*/5)', value: '*/5' },
      { label: 'Every 10 sec (*/10)', value: '*/10' },
      { label: 'Every 15 sec (*/15)', value: '*/15' },
      { label: 'Every 30 sec (*/30)', value: '*/30' },
    ],
  },
  {
    key: 'minute',
    label: 'Minute',
    placeholder: '0-59',
    visibleIn: [5, 6, 7],
    options: [
      { label: 'Every minute (*)', value: '*' },
      { label: 'Every 5 min (*/5)', value: '*/5' },
      { label: 'Every 10 min (*/10)', value: '*/10' },
      { label: 'Every 15 min (*/15)', value: '*/15' },
      { label: 'Every 30 min (*/30)', value: '*/30' },
      { label: 'At :00 (0)', value: '0' },
      { label: 'At :15 (15)', value: '15' },
      { label: 'At :30 (30)', value: '30' },
      { label: 'At :45 (45)', value: '45' },
    ],
  },
  {
    key: 'hour',
    label: 'Hour',
    placeholder: '0-23',
    visibleIn: [5, 6, 7],
    options: [
      { label: 'Every hour (*)', value: '*' },
      { label: 'Every 2 hours (*/2)', value: '*/2' },
      { label: 'Every 6 hours (*/6)', value: '*/6' },
      { label: 'Every 12 hours (*/12)', value: '*/12' },
      { label: 'Midnight (0)', value: '0' },
      { label: '6 AM (6)', value: '6' },
      { label: '9 AM (9)', value: '9' },
      { label: 'Noon (12)', value: '12' },
      { label: '6 PM (18)', value: '18' },
    ],
  },
  {
    key: 'dayOfMonth',
    label: 'Day of Month',
    placeholder: '1-31',
    visibleIn: [5, 6, 7],
    options: [
      { label: 'Every day (*)', value: '*' },
      { label: '1st (1)', value: '1' },
      { label: '15th (15)', value: '15' },
      { label: '1st and 15th (1,15)', value: '1,15' },
      { label: 'Every 2 days (*/2)', value: '*/2' },
    ],
  },
  {
    key: 'month',
    label: 'Month',
    placeholder: '1-12 or JAN-DEC',
    visibleIn: [5, 6, 7],
    options: [
      { label: 'Every month (*)', value: '*' },
      { label: 'January (1)', value: '1' },
      { label: 'March (3)', value: '3' },
      { label: 'June (6)', value: '6' },
      { label: 'September (9)', value: '9' },
      { label: 'December (12)', value: '12' },
      { label: 'Every quarter (1,4,7,10)', value: '1,4,7,10' },
      { label: 'Every 3 months (*/3)', value: '*/3' },
    ],
  },
  {
    key: 'dayOfWeek',
    label: 'Day of Week',
    placeholder: '0-7 or SUN-SAT',
    visibleIn: [5, 6, 7],
    options: [
      { label: 'Every day (*)', value: '*' },
      { label: 'Sunday (0)', value: '0' },
      { label: 'Monday (1)', value: '1' },
      { label: 'Tuesday (2)', value: '2' },
      { label: 'Wednesday (3)', value: '3' },
      { label: 'Thursday (4)', value: '4' },
      { label: 'Friday (5)', value: '5' },
      { label: 'Saturday (6)', value: '6' },
      { label: 'Weekdays (1-5)', value: '1-5' },
      { label: 'Weekends (0,6)', value: '0,6' },
    ],
  },
  {
    key: 'year',
    label: 'Year',
    placeholder: '1970-2099',
    visibleIn: [7],
    options: [{ label: 'Every year (*)', value: '*' }],
  },
];

const FIELD_LABELS: Record<CronFieldCount, string[]> = {
  5: ['minute', 'hour', 'day(month)', 'month', 'day(week)'],
  6: ['second', 'minute', 'hour', 'day(month)', 'month', 'day(week)'],
  7: ['second', 'minute', 'hour', 'day(month)', 'month', 'day(week)', 'year'],
};

export default function CronInputPanel({
  expression,
  builderValues,
  fieldCount,
  onExpressionChange,
  onBuilderChange,
  onPresetSelect,
  onFieldCountChange,
  error,
  description,
  note,
  currentYear,
}: CronInputPanelProps) {
  const yearOptions = currentYear === null ? [] : getYearOptions(currentYear).map(value => ({ label: value, value }));
  const visibleFields = BUILDER_FIELDS
    .filter(f => f.visibleIn.includes(fieldCount))
    .map(f => f.key === 'year' ? { ...f, options: [...f.options, ...yearOptions] } : f);

  return (
    <div className="tool-panel min-w-0">
      <PanelHeader title="Cron Expression" />

      <div className="space-y-3 p-3 sm:p-4">
        <div>
          <label htmlFor="cron-expression" className="sr-only">Expression</label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="cron-expression"
              type="text"
              value={expression}
              onChange={(e) => onExpressionChange(e.target.value)}
              placeholder={FIELD_LABELS[fieldCount].map(() => '*').join(' ')}
              className="tool-field min-w-0 flex-1 font-mono"
              aria-invalid={!!error}
              aria-describedby={error ? 'cron-expression-error' : 'cron-expression-fields'}
              spellCheck={false}
            />
            <CopyButton text={expression} ariaLabel="Copy expression" disabled={!expression.trim()} />
          </div>
          <p id="cron-expression-fields" className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {FIELD_LABELS[fieldCount].join(' · ')}
          </p>

          {error && (
            <p id="cron-expression-error" className="mt-2 text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
          {!error && description && (
            <p className="mt-2 rounded-md bg-blue-50 p-2.5 text-sm font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-100">
              {description}
            </p>
          )}
          {note && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{note}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Cron field count">
          {([5, 6, 7] as CronFieldCount[]).map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onFieldCountChange(count)}
              aria-pressed={fieldCount === count}
              className={fieldCount === count ? 'tool-primary' : 'tool-secondary'}
            >
              {count === 5 ? 'Standard (5)' : count === 6 ? 'Seconds (6)' : 'Full (7)'}
            </button>
          ))}
        </div>

        <details className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
          <summary className="cursor-pointer py-1 text-sm font-medium">Presets</summary>
          <div className="mt-2">
            <CronPresets onSelect={onPresetSelect} currentExpression={expression} fieldCount={fieldCount} currentYear={currentYear} />
          </div>
        </details>

        <details className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
          <summary className="cursor-pointer py-1 text-sm font-medium">Interactive builder</summary>
          <p className="my-2 text-xs text-slate-600 dark:text-slate-400">Use SUN–SAT for days and JAN–DEC for months.</p>
          <div className="space-y-2">
            {visibleFields.map((field) => (
              <div
                key={field.key}
                className="grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-2 rounded-lg bg-white p-2.5 dark:bg-slate-800 sm:flex sm:gap-3 border border-gray-200/50 dark:border-slate-700/50"
              >
                <span className="text-xs font-medium text-gray-600 dark:text-gray-300 col-span-2 sm:w-24 sm:shrink-0">
                  {field.label}
                </span>
                <select
                  value={
                    field.options.some((o) => o.value === builderValues[field.key])
                      ? builderValues[field.key]
                      : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      onBuilderChange(field.key, e.target.value);
                    }
                  }}
                  aria-label={`Select ${field.label}`}
                  title={`Select value for ${field.label}`}
                  className="w-full min-w-0 flex-1 px-2 sm:w-auto py-1.5 rounded bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-blue-500/30"
                >
                  {field.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                  {!field.options.some((o) => o.value === builderValues[field.key]) && (
                    <option value="__custom__">
                      Custom: {builderValues[field.key]}
                    </option>
                  )}
                </select>
                <input
                  type="text"
                  value={builderValues[field.key]}
                  onChange={(e) => onBuilderChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  aria-label={`Custom value for ${field.label}`}
                  title={`Enter custom value for ${field.label}`}
                  className="w-full min-w-0 px-2 sm:w-20 py-1.5 rounded bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-sm font-mono text-gray-800 dark:text-gray-200 text-center focus:outline-none focus:ring-1 focus:ring-blue-500/30"
                />
              </div>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
