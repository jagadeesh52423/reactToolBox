/**
 * Timestamp Converter Utilities
 *
 * Pure functions for parsing timestamps, computing conversions,
 * and calculating relative time strings. No external dependencies.
 */

export interface ConversionResult {
  label: string;
  value: string;
}

export type TimestampUnit = 'auto' | 'seconds' | 'milliseconds' | 'microseconds' | 'nanoseconds';

const MILLISECONDS_PER_SECOND = 1000;
const AUTO_MILLISECONDS_THRESHOLD = 100_000_000_000;
// The year 10000 in milliseconds: 9999-12-31 is a common "no end date".
const AUTO_MICROSECONDS_THRESHOLD = 253_402_300_800_000;
const AUTO_NANOSECONDS_THRESHOLD = 100_000_000_000_000_000;

function detectUnit(magnitude: number): Exclude<TimestampUnit, 'auto'> {
  if (magnitude >= AUTO_NANOSECONDS_THRESHOLD) return 'nanoseconds';
  if (magnitude >= AUTO_MICROSECONDS_THRESHOLD) return 'microseconds';
  return magnitude >= AUTO_MILLISECONDS_THRESHOLD ? 'milliseconds' : 'seconds';
}

/**
 * Parse user input into a Date object.
 *
 * Auto mode reads magnitudes from 1e11 as milliseconds, about 2.5e14 as microseconds and 1e17 as nanoseconds.
 */
export function parseInput(input: string, unit: TimestampUnit = 'auto'): Date | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const num = Number(trimmed);
  if (Number.isFinite(num)) {
    const resolved = unit === 'auto' ? detectUnit(Math.abs(num)) : unit;
    let milliseconds = num;
    if (resolved === 'seconds') {
      // Shift decimals before parsing so Date won't truncate 1.001 seconds to 1000 ms.
      milliseconds = /^[+-]?\d*\.\d+$/.test(trimmed)
        ? Number(`${trimmed}e3`)
        : num * MILLISECONDS_PER_SECOND;
    } else if (resolved !== 'milliseconds') {
      const perMillisecond = resolved === 'microseconds' ? 1_000 : 1_000_000;
      // A 19-digit Number rounds, which can carry into the milliseconds; BigInt truncates.
      const whole = /^([+-]?\d+)(?:\.\d*)?$/.exec(trimmed)?.[1];
      milliseconds = whole ? Number(BigInt(whole) / BigInt(perMillisecond)) : num / perMillisecond;
    }
    const date = new Date(milliseconds);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  // Try Date.parse (handles ISO 8601, RFC 2822, and common date strings)
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime()) && partsExist(trimmed)) return parsed;

  return null;
}

const TIME_PATTERN = /(\d{1,2}):(\d+)(?::(\d+)(?:\.\d+)?)?(?:\s*([ap])\.?m\b\.?)?(?:\s*(?:Z\b|(?:GMT|UTC)?\s*[+-](\d{1,2}):?(\d{2})?))?/gi;
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// Date rolls impossible parts over (30 Feb becomes 1 Mar, 10:60 becomes 10:00), so check the text.
function partsExist(text: string): boolean {
  let timesExist = true;
  const dateText = text
    .replace(/\([^)]*\)/g, ' ')
    .replace(TIME_PATTERN, (_, hour, minute, second = '0', meridiem, zoneHour = '0', zoneMinute = '0') => {
      if (+minute > 59 || +second > 59 || +zoneHour > 23 || +zoneMinute > 59) timesExist = false;
      if (meridiem && (+hour < 1 || +hour > 12)) timesExist = false;
      return ' ';
    })
    .replace(/(?:GMT|UTC)\s*[+-]\d+|\d+\s*[ap]\.?m\b/gi, ' ');

  const numbers: string[] = dateText.match(/\d+/g) ?? [];
  const monthName = dateText.match(new RegExp(`\\b(${MONTH_NAMES.join('|')})`, 'i'))?.[1];
  let year: string | undefined;
  let month: number;
  let day: string | undefined;

  if (monthName) {
    month = MONTH_NAMES.indexOf(monthName.toLowerCase()) + 1;
    day = numbers.find((value) => value.length <= 2);
    year = numbers.find((value) => value.length > 2) ?? numbers.filter((value) => value !== day)[0];
  } else {
    const yearFirst = numbers[0]?.length > 2 || Number(numbers[0]) > 31;
    const [first, second, third] = numbers;
    [year, month, day] = yearFirst ? [first, Number(second), third] : [third, Number(first), second];
  }
  if (day === undefined) return timesExist;

  // Without a year, Date assumes 2001; it reads two-digit years as 1950-2049.
  let fullYear = Number(year ?? 2001);
  if (year && year.length <= 2) fullYear += fullYear < 50 ? 2000 : 1900;
  const lastDay = new Date(0);
  lastDay.setUTCFullYear(fullYear, month, 0);
  return timesExist && Number(day) <= lastDay.getUTCDate();
}

/**
 * Compute the ISO week number for a given date.
 */
export function getISOWeekNumber(date: Date, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone }).formatToParts(date);
  const field = (type: 'year' | 'month' | 'day') => Number(parts.find(part => part.type === type)?.value);
  const d = new Date(Date.UTC(field('year'), field('month') - 1, field('day')));
  // Set to nearest Thursday: current date + 4 - current day number, with Sunday as 7
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/**
 * Compute a human-readable relative time string such as "3 hours ago" or
 * "in 2 days".
 */
export function getRelativeTime(date: Date): string {
  const now = Date.now();
  const diffMs = now - date.getTime();
  const absDiff = Math.abs(diffMs);
  const suffix = diffMs >= 0 ? 'ago' : 'from now';

  const seconds = Math.floor(absDiff / 1000);
  if (seconds < 60) return `${seconds} second${seconds !== 1 ? 's' : ''} ${suffix}`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes !== 1 ? 's' : ''} ${suffix}`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours !== 1 ? 's' : ''} ${suffix}`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days !== 1 ? 's' : ''} ${suffix}`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months !== 1 ? 's' : ''} ${suffix}`;

  // Calendar years: 30-day months would make a year 360 days long.
  const [from, to] = diffMs >= 0 ? [date, new Date(now)] : [new Date(now), date];
  const anniversary = new Date(from);
  anniversary.setUTCFullYear(to.getUTCFullYear());
  const years = to.getUTCFullYear() - from.getUTCFullYear() - (anniversary > to ? 1 : 0);
  if (years < 1) return `11 months ${suffix}`;
  return `${years} year${years !== 1 ? 's' : ''} ${suffix}`;
}

/**
 * Build the full set of conversion results for a parsed date.
 */
export function computeConversions(date: Date, timezone: string): ConversionResult[] {
  try {
    return [
      {
        label: 'Unix Timestamp (seconds)',
        value: String(Math.floor(date.getTime() / 1000)),
      },
      {
        label: 'Unix Timestamp (milliseconds)',
        value: String(date.getTime()),
      },
      {
        label: 'ISO 8601',
        value: date.toISOString(),
      },
      {
        label: 'RFC 2822',
        value: date.toUTCString(),
      },
      {
        label: `Date/Time (${timezone})`,
        value: date.toLocaleString('en-US', { timeZone: timezone }),
      },
      {
        label: 'UTC Date/Time',
        value: date.toLocaleString('en-US', { timeZone: 'UTC' }),
      },
      {
        label: 'Relative Time',
        value: getRelativeTime(date),
      },
      {
        label: 'Day of Week',
        value: date.toLocaleDateString('en-US', { weekday: 'long', timeZone: timezone }),
      },
      {
        label: 'Week of Year',
        value: `Week ${getISOWeekNumber(date, timezone)}`,
      },
    ];
  } catch {
    return [];
  }
}

/**
 * Return a list of common IANA timezone identifiers.
 *
 * Uses Intl.supportedValuesOf when available, otherwise falls back to a
 * curated list covering the most common zones.
 */
export function getTimezones(): string[] {
  try {
    if (typeof Intl !== 'undefined' && 'supportedValuesOf' in Intl) {
      return ['UTC', ...Intl.supportedValuesOf('timeZone')];
    }
  } catch {
    // Fall through to the static list below.
  }

  return [
    'UTC',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Anchorage',
    'Pacific/Honolulu',
    'Europe/London',
    'Europe/Paris',
    'Europe/Berlin',
    'Europe/Moscow',
    'Asia/Tokyo',
    'Asia/Shanghai',
    'Asia/Kolkata',
    'Asia/Dubai',
    'Australia/Sydney',
    'Pacific/Auckland',
  ];
}

/**
 * Return the user's local IANA timezone identifier.
 */
export function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

export function isValidTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value.trim() });
    return true;
  } catch {
    return false;
  }
}
