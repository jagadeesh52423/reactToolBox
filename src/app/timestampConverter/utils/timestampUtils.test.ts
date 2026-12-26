import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeConversions, getRelativeTime, isValidTimezone, parseInput } from './timestampUtils';

test('auto-detection handles 12-digit and negative milliseconds', () => {
  assert.equal(parseInput('946684800000')?.toISOString(), '2000-01-01T00:00:00.000Z');
  assert.equal(parseInput('-2208988800000')?.toISOString(), '1900-01-01T00:00:00.000Z');
  assert.equal(parseInput('-2208988800')?.toISOString(), '1900-01-01T00:00:00.000Z');
});

test('explicit timestamp units disambiguate numeric values and preserve date strings', () => {
  assert.equal(parseInput('100000000000', 'seconds')?.getTime(), 100_000_000_000_000);
  assert.equal(parseInput('1000', 'milliseconds')?.getTime(), 1_000);
  assert.equal(parseInput('2024-01-01T00:00:00Z', 'milliseconds')?.getTime(), 1_704_067_200_000);
  assert.equal(parseInput('8640000000001', 'seconds'), null);
});

test('fractional seconds preserve milliseconds on both sides of the epoch', () => {
  assert.equal(parseInput('1.001', 'seconds')?.getTime(), 1001);
  assert.equal(parseInput('-1.001', 'seconds')?.getTime(), -1001);
  assert.equal(parseInput('1.0019', 'seconds')?.getTime(), 1001);
});

test('recognizes explicit output timezones and rejects incomplete drafts', () => {
  assert.equal(isValidTimezone(' UTC '), true);
  assert.equal(isValidTimezone('America/Los_Angeles'), true);
  assert.equal(isValidTimezone('America/'), false);
  assert.equal(isValidTimezone(''), false);
  assert.equal(isValidTimezone(123), false);
  assert.equal(isValidTimezone(null), false);
});

test('weekday and ISO week both use the selected timezone across a year boundary', () => {
  const instant = new Date('2024-01-01T01:00:00Z');
  const calendar = (zone: string) => computeConversions(instant, zone)
    .filter(({ label }) => label === 'Day of Week' || label === 'Week of Year')
    .map(({ value }) => value);

  assert.deepEqual(calendar('UTC'), ['Monday', 'Week 1']);
  assert.deepEqual(calendar('America/Los_Angeles'), ['Sunday', 'Week 52']);
});

test('date and time identify the selected output timezone', () => {
  const instant = new Date('2024-01-01T01:00:00Z');
  const output = computeConversions(instant, 'Asia/Kolkata');
  assert.equal(output.find(({ label }) => label.includes('Asia/Kolkata'))?.value,
    instant.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
});

test('rejects dates and times that do not exist instead of rolling them over', () => {
  for (const input of [
    '2024-02-30', '2023-02-29', '2024-04-31T10:00:00Z', '2024/02/30', '2024-2-30', '02/30/2024', '2/30/24',
    '30 Feb 2024', 'Feb 30, 2024', 'Fri, 30 Feb 2024 10:00:00 GMT', '30-Feb-2024', 'Sept 31 2024', 'Feb 30',
    '2024-13-01', 'Jan 1 2024 10:60', 'Jan 1 2024 10:00:60', 'Jan 1 2024 0:00 PM', 'Jan 1 2024 25:00',
    '2024-01-01 10:00:00+25:00', '10:00 Feb 30 2024',
  ]) {
    assert.equal(parseInput(input), null, input);
  }
});

test('keeps accepting real dates in every supported format', () => {
  for (const input of [
    '2024-02-29', '2000-02-29T23:59:59.999Z', '2024-12-31T24:00:00', '2024-01-31 10:00:00+05:30', '2024/2/29',
    '2024.02.29', '02/29/2024', '2/29/24', '29 Feb 2024', 'Thu, 29 Feb 2024 10:00:00 GMT', 'February 29, 2024',
    '29-Feb-2024', 'Mar 31', '12/31', 'Feb 2024', '2024-02', '2024', 'Jan 31 2024 12:30 PM', 'Jan 31 2024 10:00 -0700',
    'Thu Feb 29 2024 10:00:00 GMT+0530 (India Standard Time)', '+002024-02-29',
  ]) {
    assert.notEqual(parseInput(input), null, input);
  }
});

test('detects microseconds and nanoseconds without rounding up', () => {
  for (const input of ['1700000000123999', '1700000000123999999', '-1700000000123999999']) {
    const sign = input.startsWith('-') ? -1 : 1;
    assert.equal(parseInput(input)?.getTime(), sign * 1_700_000_000_123, input);
  }
  assert.equal(parseInput('+1700000000123999999.5')?.getTime(), 1_700_000_000_123);
  assert.equal(parseInput('5000000', 'microseconds')?.getTime(), 5_000);
  assert.equal(parseInput('5000000', 'nanoseconds')?.getTime(), 5);
  assert.equal(parseInput('253402300799999')?.toISOString(), '9999-12-31T23:59:59.999Z');
});

test('relative time counts calendar years', (context) => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-26T00:00:00Z') });
  const relative = (iso: string) => getRelativeTime(new Date(iso));
  assert.equal(relative('2024-01-02T00:00:00Z'), '2 years ago');
  assert.equal(relative('2025-12-26T00:00:00Z'), '1 year ago');
  assert.equal(relative('2025-12-27T00:00:00Z'), '11 months ago');
  assert.equal(relative('2029-12-26T00:00:00Z'), '3 years from now');
});
