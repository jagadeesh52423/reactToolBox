'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import InputPanel from './InputPanel';
import ResultsPanel from './ResultsPanel';
import {
  parseInput,
  computeConversions,
  getLocalTimezone,
  isValidTimezone,
  ConversionResult,
  TimestampUnit,
} from '../utils/timestampUtils';

/**
 * TimestampConverterTool
 *
 * Main orchestrator for the Timestamp Converter.
 * Manages shared state (input, currentTime, timezone, parsed date) and
 * delegates rendering to InputPanel and ResultsPanel.
 */
export default function TimestampConverterTool() {
  const searchParams = useSearchParams();
  const urlTs = searchParams.get('ts');

  const [storedInput, setStoredInput] = useLocalStorage<string>('reactToolBox_timestamp_input', '');
  const [storedTz, setStoredTz] = useLocalStorage<string | null>('reactToolBox_timestamp_tz', null);

  const [input, setInputRaw] = useState<string>(urlTs || '');
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const [localTimezone, setLocalTimezone] = useState('UTC');
  const [unit, setUnit] = useState<TimestampUnit>('auto');
  const timezone = useMemo(() => isValidTimezone(storedTz) ? storedTz.trim() : localTimezone, [storedTz, localTimezone]);
  const isClientReady = currentTime !== null;

  // Restore from localStorage when no URL param is present (after hydration)
  useEffect(() => {
    if (!urlTs && storedInput) {
      setInputRaw(storedInput);
    }
  }, [storedInput, urlTs]);

  // Wrap setters to also persist to localStorage
  const setInput = useCallback((value: string) => {
    setInputRaw(value);
    setStoredInput(value);
  }, [setStoredInput]);

  // Browser time and timezone can differ from the server render.
  useEffect(() => {
    setLocalTimezone(getLocalTimezone());
    setCurrentTime(new Date());
    const id = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const parsedDate = useMemo(() => isClientReady ? parseInput(input, unit) : null, [input, isClientReady, unit]);
  const error = isClientReady && input.trim() && !parsedDate
    ? 'Unable to parse input as a valid date or timestamp.'
    : null;

  // Compute conversions from parsedDate
  const conversions = useMemo<ConversionResult[]>(() => {
    if (!parsedDate) return [];
    return computeConversions(parsedDate, timezone);
  }, [parsedDate, timezone, currentTime]); // eslint-disable-line react-hooks/exhaustive-deps
  // currentTime dependency refreshes relative time every second

  const handleUseCurrentTime = useCallback(() => {
    const now = Date.now();
    const values = {
      auto: String(Math.floor(now / 1000)),
      seconds: String(Math.floor(now / 1000)),
      milliseconds: String(now),
      microseconds: `${now}000`,
      nanoseconds: `${now}000000`,
    };
    setInput(values[unit]);
  }, [setInput, unit]);

  const handleDatePickerChange = useCallback((value: string) => {
    if (!value) return;
    const d = new Date(value);
    if (!isNaN(d.getTime())) {
      setInput(d.toISOString());
    }
  }, [setInput]);

  return (
    <section className="tool-page grid min-h-[var(--tool-content-height)] items-start gap-4 p-3 sm:p-4 lg:grid-cols-2">
      <InputPanel
        input={input}
        currentTime={currentTime}
        timezone={timezone}
        localTimezone={localTimezone}
        unit={unit}
        error={error}
        onInputChange={setInput}
        onUnitChange={setUnit}
        onTimezoneChange={setStoredTz}
        onUseCurrentTime={handleUseCurrentTime}
        onDatePickerChange={handleDatePickerChange}
      />
      <ResultsPanel conversions={conversions} timezone={timezone} />
    </section>
  );
}
