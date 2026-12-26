/**
 * Cron Expression Parser Utilities
 *
 * Pure functions for parsing cron expressions, generating human-readable
 * descriptions, and calculating next run times.
 *
 * Supports:
 * - 5-field standard: minute hour day-of-month month day-of-week
 * - 6-field with seconds: second minute hour day-of-month month day-of-week
 * - 7-field with seconds+year: second minute hour day-of-month month day-of-week year
 * - Named days (MON-SUN, Mon-Sun) and months (JAN-DEC, Jan-Dec)
 * - Quartz `?` in the two day fields, read as `*`
 */

const MONTH_NAMES = [
  '', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

/** Indexed by cron day-of-week, where both 0 and 7 are Sunday. */
const DAY_CODES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const SHORT_MONTH_NAMES = [
  '', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

/** Maps named days to numeric values (case-insensitive). */
const NAMED_DAYS: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
};

/** Maps named months to numeric values (case-insensitive). */
const NAMED_MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

interface FieldRange {
  min: number;
  max: number;
  /** `max` is a second name for `min` (day-of-week 7 = Sunday). */
  wraps?: boolean;
}

const FIELD_RANGES: Record<string, FieldRange> = {
  second: { min: 0, max: 59 },
  minute: { min: 0, max: 59 },
  hour: { min: 0, max: 23 },
  dayOfMonth: { min: 1, max: 31 },
  month: { min: 1, max: 12 },
  dayOfWeek: { min: 0, max: 7, wraps: true },
  year: { min: 1970, max: 2099 },
};

export type CronFieldCount = 5 | 6 | 7;

export interface CronFields {
  second: string;
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
  year: string;
}

export interface CronParseResult {
  isValid: boolean;
  description: string;
  error: string | null;
  fields: CronFields | null;
  fieldCount: CronFieldCount;
  note?: string;
}

const QUARTZ_NOTE = 'Weekday numbers here start at 0 = Sunday, but Quartz starts at 1 = Sunday. Use SUN–SAT to avoid the difference.';

/**
 * Replaces named day/month tokens with their numeric equivalents.
 * E.g. "MON-FRI" -> "1-5", "JAN,MAR" -> "1,3"
 */
function replaceNamedValues(field: string, nameMap: Record<string, number>): string {
  return field.replace(/[A-Za-z]{3}/g, (match) => {
    const num = nameMap[match.toLowerCase()];
    return num !== undefined ? String(num) : match;
  });
}

/**
 * Expands a single cron field into the set of matching integer values.
 * Supports: *, N, N-M, N/S, N-M/S, and comma-separated combinations.
 */
export function expandField(field: string, range: FieldRange): number[] | null {
  const values = new Set<number>();
  const parts = field.split(',');
  // `*` and `N/S` stop before a wrapping alias, so `1/2` does not gain Sunday.
  const openEnd = range.wraps ? range.max - 1 : range.max;

  for (const part of parts) {
    const trimmed = part.trim();

    // Wildcard with step: */N
    if (/^\*\/\d+$/.test(trimmed)) {
      const step = parseInt(trimmed.split('/')[1], 10);
      if (step <= 0) return null;
      for (let i = range.min; i <= openEnd; i += step) {
        values.add(i);
      }
      continue;
    }

    // Wildcard: *
    if (trimmed === '*') {
      for (let i = range.min; i <= openEnd; i++) {
        values.add(i);
      }
      continue;
    }

    // Range with step: N-M/S
    if (/^\d+-\d+\/\d+$/.test(trimmed)) {
      const [rangePart, stepStr] = trimmed.split('/');
      const [startStr, endStr] = rangePart.split('-');
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      const step = parseInt(stepStr, 10);
      if (start < range.min || end > range.max || start > end || step <= 0) return null;
      for (let i = start; i <= end; i += step) {
        values.add(i);
      }
      continue;
    }

    // Range: N-M
    if (/^\d+-\d+$/.test(trimmed)) {
      const [startStr, endStr] = trimmed.split('-');
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (start < range.min || end > range.max || start > end) return null;
      for (let i = start; i <= end; i++) {
        values.add(i);
      }
      continue;
    }

    // Single value with step: N/S
    if (/^\d+\/\d+$/.test(trimmed)) {
      const [startStr, stepStr] = trimmed.split('/');
      const start = parseInt(startStr, 10);
      const step = parseInt(stepStr, 10);
      if (start < range.min || start > range.max || step <= 0) return null;
      for (let i = start; i <= Math.max(start, openEnd); i += step) {
        values.add(i);
      }
      continue;
    }

    // Single value: N
    if (/^\d+$/.test(trimmed)) {
      const val = parseInt(trimmed, 10);
      if (val < range.min || val > range.max) return null;
      values.add(val);
      continue;
    }

    // Invalid syntax
    return null;
  }

  if (values.size === 0) return null;
  if (range.wraps && values.delete(range.max)) values.add(range.min);
  return Array.from(values).sort((a, b) => a - b);
}

/**
 * Validates a single field token against its allowed range.
 */
function validateField(field: string, range: FieldRange): boolean {
  return expandField(field, range) !== null;
}

/**
 * Detects field count and parses a cron expression.
 * - 5 fields: minute hour dom month dow
 * - 6 fields: second minute hour dom month dow
 * - 7 fields: second minute hour dom month dow year
 */
export function parseCronExpression(expression: string): CronParseResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { isValid: false, description: '', error: 'Expression is empty', fields: null, fieldCount: 5 };
  }

  const parts = trimmed.split(/\s+/);
  const count = parts.length;

  if (count < 5 || count > 7) {
    return {
      isValid: false,
      description: '',
      error: `Expected 5, 6, or 7 fields but got ${count}. Formats: [sec] min hour dom month dow [year]`,
      fields: null,
      fieldCount: 5,
    };
  }

  const fieldCount = count as CronFieldCount;

  // Normalize named values before parsing
  let second: string, minute: string, hour: string, dayOfMonth: string, month: string, dayOfWeek: string, year: string;

  if (count === 5) {
    [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
    second = '0';
    year = '*';
  } else if (count === 6) {
    [second, minute, hour, dayOfMonth, month, dayOfWeek] = parts;
    year = '*';
  } else {
    [second, minute, hour, dayOfMonth, month, dayOfWeek, year] = parts;
  }

  const quartzWeekday = dayOfMonth === '?' && /(^|[,-])\d/.test(dayOfWeek);
  if (dayOfMonth === '?') dayOfMonth = '*';
  if (dayOfWeek === '?') dayOfWeek = '*';

  // Replace named values
  month = replaceNamedValues(month, NAMED_MONTHS);
  // SUN is 7 when it ends a range.
  dayOfWeek = dayOfWeek.replace(/([1-7]|mon|tue|wed|thu|fri|sat)-sun/gi, '$1-7');
  // 0-7 names Sunday twice; 0-6 is the same week.
  dayOfWeek = replaceNamedValues(dayOfWeek, NAMED_DAYS).replace(/\b0-7\b/g, '0-6');

  const fields: CronFields = { second, minute, hour, dayOfMonth, month, dayOfWeek, year };

  // Validate each field
  const fieldChecks: Array<{ key: string; label: string; value: string }> = [
    { key: 'second', label: 'Second', value: second },
    { key: 'minute', label: 'Minute', value: minute },
    { key: 'hour', label: 'Hour', value: hour },
    { key: 'dayOfMonth', label: 'Day of month', value: dayOfMonth },
    { key: 'month', label: 'Month', value: month },
    { key: 'dayOfWeek', label: 'Day of week', value: dayOfWeek },
  ];

  // Only validate year if 7 fields
  if (count === 7) {
    fieldChecks.push({ key: 'year', label: 'Year', value: year });
  }

  for (const { key, label, value } of fieldChecks) {
    if (!validateField(value, FIELD_RANGES[key])) {
      return {
        isValid: false,
        description: '',
        error: `Invalid ${label} field: "${value}" (allowed: ${FIELD_RANGES[key].min}-${FIELD_RANGES[key].max})`,
        fields,
        fieldCount,
      };
    }
  }

  const description = generateDescription(fields, fieldCount);

  const note = quartzWeekday ? QUARTZ_NOTE : undefined;
  return { isValid: true, description, error: null, fields, fieldCount, note };
}

/**
 * Parses any step form: `*\/S`, `N/S`, `N-M/S`.
 * Returns the start token (`*`, `N`, or `N-M`) and the step, or null.
 */
function parseStep(field: string): { start: string; step: string } | null {
  const match = /^(\*|\d+|\d+-\d+)\/(\d+)$/.exec(field);
  return match ? { start: match[1], step: match[2] } : null;
}

/** Renders the "starting at ..." clause of a step, empty for `*`. */
function describeStepStart(start: string, unit: string): string {
  if (start === '*') return '';
  if (start.includes('-')) {
    const [from, to] = start.split('-');
    return `, from ${unit} ${from} through ${to}`;
  }
  return `, starting at ${unit} ${start}`;
}

function describeNamedField(field: string, names: string[]): string {
  const labels = field.split(',').map(part => {
    const [range, step] = part.split('/');
    const ends = range.split('-').map(token => names[Number(token)] ?? token);
    const label = (ends[0] === ends[1] ? ends.slice(0, 1) : ends).join('–');
    return step ? `${label}/${step}` : label;
  });
  return [...new Set(labels)].join(', ');
}

// Explicit ranges remain restrictions even when they cover every value.
function eitherDayMatches(fields: CronFields): boolean {
  return !fields.dayOfMonth.startsWith('*') && !fields.dayOfWeek.startsWith('*');
}

/**
 * Generates a human-readable description of a cron expression.
 */
function generateDescription(fields: CronFields, fieldCount: CronFieldCount): string {
  const parts: string[] = [];

  // Seconds part (only for 6/7-field)
  if (fieldCount >= 6 && fields.second !== '0') {
    const secondStep = parseStep(fields.second);
    if (fields.second === '*') {
      parts.push('Every second');
    } else if (secondStep) {
      parts.push(`Every ${secondStep.step} seconds${describeStepStart(secondStep.start, 'second')}`);
    } else {
      parts.push(`At second ${fields.second}`);
    }
  }

  // Time part
  const timePart = describeTime(fields.minute, fields.hour);
  parts.push(timePart);

  // Day part. POSIX: both day fields restricted means either one fires the job.
  const dayClauses: string[] = [];

  if (fields.dayOfMonth !== '*') {
    const domStep = parseStep(fields.dayOfMonth);
    if (domStep) {
      dayClauses.push(`every ${domStep.step} days${describeStepStart(domStep.start, 'day')}`);
    } else {
      const days = fields.dayOfMonth.split(',').join(', ');
      dayClauses.push(`on day ${days} of the month`);
    }
  }

  if (fields.dayOfWeek !== '*') {
    const dowStep = parseStep(fields.dayOfWeek);
    if (dowStep) {
      const [from, to] = dowStep.start.split('-').map(Number);
      const startClause = from !== 7 && to !== 7
        ? describeStepStart(dowStep.start, 'day')
        : to === undefined ? ', starting on Sun' : `, from ${DAY_CODES[from]} through ${DAY_CODES[to]}`;
      dayClauses.push(`every ${dowStep.step} days of the week${startClause}`);
    } else {
      const days = describeNamedField(fields.dayOfWeek, DAY_CODES);
      dayClauses.push(`on ${days}`);
    }
  }

  if (dayClauses.length) {
    parts.push(dayClauses.join(eitherDayMatches(fields) ? ' or ' : ' and '));
  }

  // Month part
  if (fields.month !== '*') {
    const monthStep = parseStep(fields.month);
    if (monthStep) {
      parts.push(`every ${monthStep.step} months${describeStepStart(monthStep.start, 'month')}`);
    } else {
      const months = describeNamedField(fields.month, SHORT_MONTH_NAMES);
      parts.push(`in ${months}`);
    }
  }

  // Year part (only for 7-field)
  if (fieldCount === 7 && fields.year !== '*') {
    parts.push(`in year ${fields.year}`);
  }

  return parts.join(', ');
}

/**
 * Describes the time portion (minute + hour) of a cron expression.
 */
function describeTime(minute: string, hour: string): string {
  if (minute === '*' && hour === '*') {
    return 'Every minute';
  }

  const minuteStep = parseStep(minute);
  const hourStep = parseStep(hour);

  if (minuteStep && hour === '*') {
    return `Every ${minuteStep.step} minutes${describeStepStart(minuteStep.start, 'minute')}`;
  }

  if (/^\d+$/.test(minute) && hour === '*') {
    return `At minute ${minute} of every hour`;
  }

  if (minute === '*' && /^\d+$/.test(hour)) {
    const h = parseInt(hour, 10);
    return `Every minute from ${formatHour(h)}`;
  }

  if (minuteStep && /^\d+$/.test(hour)) {
    const h = parseInt(hour, 10);
    return `Every ${minuteStep.step} minutes${describeStepStart(minuteStep.start, 'minute')}, during the ${formatHour(h)} hour`;
  }

  if (/^\d+$/.test(minute) && /^\d+$/.test(hour)) {
    const h = parseInt(hour, 10);
    const m = parseInt(minute, 10);
    return `At ${formatTime(h, m)}`;
  }

  if (/^\d+$/.test(minute) && hourStep) {
    const m = parseInt(minute, 10);
    return `At minute ${m} every ${hourStep.step} hours${describeStepStart(hourStep.start, 'hour')}`;
  }

  const minuteDesc = minute === '*' ? 'every minute' : `minute ${minute}`;
  const hourDesc = hour === '*' ? 'every hour' : `hour ${hour}`;
  return `At ${minuteDesc}, ${hourDesc}`;
}

function formatHour(h: number): string {
  if (h === 0) return '12:00 AM';
  if (h === 12) return '12:00 PM';
  if (h < 12) return `${h}:00 AM`;
  return `${h - 12}:00 PM`;
}

function formatTime(h: number, m: number): string {
  const minuteStr = m.toString().padStart(2, '0');
  if (h === 0) return `12:${minuteStr} AM`;
  if (h === 12) return `12:${minuteStr} PM`;
  if (h < 12) return `${h}:${minuteStr} AM`;
  return `${h - 12}:${minuteStr} PM`;
}

/** A scheduled instant; `note` is set when a clock change affects it. */
export type CronRun = Date & { note?: string };

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** Local time minus UTC at an instant. */
function offsetAt(time: number): number {
  return -new Date(time).getTimezoneOffset() * 60_000;
}

/**
 * Resolves a wall-clock time (held in the UTC fields of `wall`) to real instants:
 * two when the clocks go back over it; none when they jump past it, in which case
 * `gapEnd` is the first instant after the jump.
 */
function resolveWallTime(wall: number): { instants: number[]; gapEnd?: number } {
  const before = offsetAt(wall - DAY_MS);
  const after = offsetAt(wall + DAY_MS);
  const instants = [...new Set([wall - before, wall - after])]
    .filter(time => time + offsetAt(time) === wall)
    .sort((a, b) => a - b);
  if (instants.length) return { instants };

  let low = wall - after;
  let high = wall - before;
  while (high - low > 1000) {
    const middle = low + Math.floor((high - low) / 2000) * 1000;
    if (offsetAt(middle) === after) high = middle;
    else low = middle;
  }
  return { instants, gapEnd: high };
}

/**
 * Calculates the next N run times for a given cron expression.
 * Supports 5, 6, and 7 field expressions.
 * Uses skip-ahead optimization. Searches through the last supported year.
 *
 * Clock changes follow Vixie cron. A job whose minute and hour do not start with
 * `*` is "fixed-time": a skipped time runs once right after the gap, and a
 * repeated time runs only the first time. Other jobs just follow the clock.
 */
export function getNextRuns(expression: string, count: number = 10, from?: Date): CronRun[] {
  const parseResult = parseCronExpression(expression);
  if (!parseResult.isValid || !parseResult.fields) return [];

  const { fields, fieldCount } = parseResult;
  const secondVals = expandField(fields.second, FIELD_RANGES.second)!;
  const minuteVals = expandField(fields.minute, FIELD_RANGES.minute)!;
  const hourVals = expandField(fields.hour, FIELD_RANGES.hour)!;
  const dayOfMonthVals = expandField(fields.dayOfMonth, FIELD_RANGES.dayOfMonth)!;
  const monthVals = expandField(fields.month, FIELD_RANGES.month)!;
  const dayOfWeekVals = expandField(fields.dayOfWeek, FIELD_RANGES.dayOfWeek)!;
  const yearVals = fieldCount === 7 ? expandField(fields.year, FIELD_RANGES.year) : null;

  const hasSeconds = fieldCount >= 6 && !(secondVals.length === 1 && secondVals[0] === 0);
  const fixedTime = !fields.minute.startsWith('*') && !fields.hour.startsWith('*');

  // POSIX: when both day-of-month and day-of-week are restricted, either matching fires the job.
  const bothDaysRestricted = eitherDayMatches(fields);
  const dayMatches = (dom: number, dow: number) =>
    bothDaysRestricted
      ? dayOfMonthVals.includes(dom) || dayOfWeekVals.includes(dow)
      : dayOfMonthVals.includes(dom) && dayOfWeekVals.includes(dow);

  const results: CronRun[] = [];
  // Second passes through a repeated hour, held back until their turn.
  const later: Array<{ time: number; note: string }> = [];

  // Round up to the next full second or minute
  const unit = hasSeconds ? 1000 : 60_000;
  const start = (Math.floor((from ?? new Date()).getTime() / unit) + 1) * unit;

  const emit = (time: number, note?: string) => {
    if (time < start || results.length >= count) return;
    if (results.length && results[results.length - 1].getTime() === time) return;
    results.push(note ? Object.assign(new Date(time), { note }) : new Date(time));
  };

  // The search walks the wall clock in UTC fields, where no time is skipped or repeated.
  // It begins a few hours early to catch times a clock change moves past `start`.
  const candidate = new Date((Math.floor((start + offsetAt(start)) / unit) * unit) - 3 * HOUR_MS);
  const maxDate = Date.UTC(FIELD_RANGES.year.max + 1, 0, 1);

  while (candidate.getTime() < maxDate && results.length < count) {
    const cYear = candidate.getUTCFullYear();
    const cMonth = candidate.getUTCMonth() + 1;
    const cDayOfMonth = candidate.getUTCDate();
    const cDayOfWeek = candidate.getUTCDay();
    const cHour = candidate.getUTCHours();
    const cMinute = candidate.getUTCMinutes();
    const cSecond = candidate.getUTCSeconds();

    // Check year (if 7-field)
    if (yearVals && !yearVals.includes(cYear)) {
      // Skip to next year
      candidate.setUTCFullYear(cYear + 1, 0, 1);
      candidate.setUTCHours(0, 0, 0, 0);
      continue;
    }

    if (!monthVals.includes(cMonth)) {
      candidate.setUTCMonth(candidate.getUTCMonth() + 1, 1);
      candidate.setUTCHours(0, 0, 0, 0);
      continue;
    }

    if (!dayMatches(cDayOfMonth, cDayOfWeek)) {
      candidate.setUTCDate(candidate.getUTCDate() + 1);
      candidate.setUTCHours(0, 0, 0, 0);
      continue;
    }

    if (!hourVals.includes(cHour)) {
      candidate.setUTCHours(cHour + 1, 0, 0, 0);
      continue;
    }

    if (!minuteVals.includes(cMinute)) {
      candidate.setUTCMinutes(cMinute + 1, 0, 0);
      continue;
    }

    if (hasSeconds && !secondVals.includes(cSecond)) {
      candidate.setUTCSeconds(cSecond + 1, 0);
      continue;
    }

    const { instants, gapEnd } = resolveWallTime(candidate.getTime());
    const wallTime = formatTime(cHour, cMinute);
    const first = instants[0] ?? gapEnd!;
    while (later.length && later[0].time <= first) {
      const next = later.shift()!;
      emit(next.time, next.note);
    }

    if (gapEnd !== undefined) {
      if (fixedTime) emit(gapEnd, `${wallTime} is skipped by the clock change, so it runs right after the gap`);
    } else if (instants.length > 1) {
      emit(first, `${wallTime} happens twice as the clocks go back; this is the first`);
      if (!fixedTime) later.push({ time: instants[1], note: `${wallTime} happens twice as the clocks go back; this is the second` });
    } else {
      emit(first);
    }

    if (hasSeconds) {
      candidate.setUTCSeconds(cSecond + 1, 0);
    } else {
      candidate.setUTCMinutes(cMinute + 1, 0, 0);
    }
  }

  for (const next of later) emit(next.time, next.note);

  return results;
}

/** 7-field presets. They reach into next year, so they still have runs on 31 December. */
export function getYearPresets(year: number): Array<{ label: string; expression: string }> {
  const years = `${year}-${year + 1}`;
  return [
    { label: `Every min (${years})`, expression: `0 * * * * * ${years}` },
    { label: `Daily 9AM (${years})`, expression: `0 0 9 * * * ${years}` },
    { label: `Weekdays (${years})`, expression: `0 0 9 * * 1-5 ${years}` },
    { label: `Monthly (${year - 1}-${year + 1})`, expression: `0 0 0 1 * * ${year - 1}-${year + 1}` },
    // This year's 1 January has already passed.
    { label: `Jan 1 (${year + 1})`, expression: `0 0 0 1 1 * ${year + 1}` },
    { label: `Every 5s (${years})`, expression: `*/5 * * * * * ${years}` },
  ];
}

export function getYearOptions(year: number): string[] {
  return [`${year}`, `${year + 1}`, `${year + 2}`, `${year}-${year + 5}`];
}

/**
 * Formats a Date as a human-readable string for display.
 * Includes seconds if the expression uses seconds.
 */
export function formatRunDate(date: Date, showSeconds = false, display: 'local' | 'utc' = 'local'): string {
  if (display === 'utc') return date.toISOString();

  const dayName = DAY_NAMES[date.getDay()];
  const monthName = MONTH_NAMES[date.getMonth() + 1];
  const day = date.getDate();
  const year = date.getFullYear();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const timeStr = formatTime(hours, minutes);

  if (showSeconds) {
    const seconds = date.getSeconds().toString().padStart(2, '0');
    return `${dayName}, ${monthName} ${day}, ${year} at ${timeStr.replace(' ', `:${seconds} `)}`;
  }

  return `${dayName}, ${monthName} ${day}, ${year} at ${timeStr}`;
}

/**
 * Converts builder values into a cron expression string.
 * Supports 5, 6, and 7 field modes.
 */
export function builderToExpression(values: {
  second?: string;
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
  year?: string;
}, fieldCount: CronFieldCount = 5): string {
  if (fieldCount === 7) {
    return `${values.second || '0'} ${values.minute} ${values.hour} ${values.dayOfMonth} ${values.month} ${values.dayOfWeek} ${values.year || '*'}`;
  }
  if (fieldCount === 6) {
    return `${values.second || '0'} ${values.minute} ${values.hour} ${values.dayOfMonth} ${values.month} ${values.dayOfWeek}`;
  }
  return `${values.minute} ${values.hour} ${values.dayOfMonth} ${values.month} ${values.dayOfWeek}`;
}

/**
 * Converts a cron expression string into builder-compatible values.
 * Returns null if the expression cannot be split into 5, 6, or 7 fields.
 */
export function expressionToBuilder(expression: string): {
  second: string;
  minute: string;
  hour: string;
  dayOfMonth: string;
  month: string;
  dayOfWeek: string;
  year: string;
} | null {
  const parts = expression.trim().split(/\s+/);
  if (parts.length === 5) {
    return {
      second: '0',
      minute: parts[0],
      hour: parts[1],
      dayOfMonth: parts[2],
      month: parts[3],
      dayOfWeek: parts[4],
      year: '*',
    };
  }
  if (parts.length === 6) {
    return {
      second: parts[0],
      minute: parts[1],
      hour: parts[2],
      dayOfMonth: parts[3],
      month: parts[4],
      dayOfWeek: parts[5],
      year: '*',
    };
  }
  if (parts.length === 7) {
    return {
      second: parts[0],
      minute: parts[1],
      hour: parts[2],
      dayOfMonth: parts[3],
      month: parts[4],
      dayOfWeek: parts[5],
      year: parts[6],
    };
  }
  return null;
}

/**
 * Detects the field count from an expression string.
 */
export function detectFieldCount(expression: string): CronFieldCount {
  const count = expression.trim().split(/\s+/).length;
  if (count === 6) return 6;
  if (count === 7) return 7;
  return 5;
}
