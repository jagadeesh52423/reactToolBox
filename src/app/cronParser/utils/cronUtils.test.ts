import assert from 'node:assert';
import { parseCronExpression, getNextRuns, formatRunDate, getYearPresets, getYearOptions } from './cronUtils';

const descriptions: Array<[string, string]> = [
  ['1/5 * * * *', 'Every 5 minutes, starting at minute 1'],
  ['*/5 * * * *', 'Every 5 minutes'],
  ['1-30/5 * * * *', 'Every 5 minutes, from minute 1 through 30'],
  ['0 1/2 * * *', 'At minute 0 every 2 hours, starting at hour 1'],
  ['30 9 * * *', 'At 9:30 AM'],
  ['0 0 1 1 *', 'At 12:00 AM, on day 1 of the month, in Jan'],
  ['0 0 1 * 1', 'At 12:00 AM, on day 1 of the month or on Mon'],
  ['0 0 * * 1', 'At 12:00 AM, on Mon'],
];

for (const [expr, expected] of descriptions) {
  const { isValid, description } = parseCronExpression(expr);
  assert.ok(isValid, `${expr} should be valid`);
  assert.strictEqual(description, expected, expr);
}

assert.strictEqual(parseCronExpression('* * *').isValid, false);
assert.strictEqual(parseCronExpression('99 * * * *').isValid, false);

const runs = getNextRuns('1/5 * * * *', 3, new Date('2026-08-05T10:00:00'));
assert.deepStrictEqual(runs.map(d => formatRunDate(d)), [
  'Wednesday, August 5, 2026 at 10:01 AM',
  'Wednesday, August 5, 2026 at 10:06 AM',
  'Wednesday, August 5, 2026 at 10:11 AM',
]);

// POSIX: dom + dow both restricted => OR (1st of the month or any Monday)
assert.deepStrictEqual(
  getNextRuns('0 0 1 * 1', 4, new Date('2026-08-05T00:00:00')).map(d => formatRunDate(d)),
  [
    'Monday, August 10, 2026 at 12:00 AM',
    'Monday, August 17, 2026 at 12:00 AM',
    'Monday, August 24, 2026 at 12:00 AM',
    'Monday, August 31, 2026 at 12:00 AM',
  ],
);

// Only one restricted => plain AND still holds
assert.deepStrictEqual(
  getNextRuns('0 0 * * 1', 2, new Date('2026-08-05T00:00:00')).map(d => formatRunDate(d)),
  ['Monday, August 10, 2026 at 12:00 AM', 'Monday, August 17, 2026 at 12:00 AM'],
);
assert.deepStrictEqual(
  getNextRuns('0 0 15 * *', 2, new Date('2026-08-05T00:00:00')).map(d => formatRunDate(d)),
  ['Saturday, August 15, 2026 at 12:00 AM', 'Tuesday, September 15, 2026 at 12:00 AM'],
);

const start = new Date(2026, 7, 5);
assert.strictEqual(parseCronExpression('0 9 * JAN-MAR MON-FRI').description, 'At 9:00 AM, on Mon–Fri, in Jan–Mar');
assert.deepStrictEqual(getNextRuns('0 0 1-31 * 1', 2, start).map(d => d.getDate()), [6, 7]);
assert.deepStrictEqual(getNextRuns('0 0 */2 * 1', 2, start).map(d => d.getDate()), [17, 31]);
assert.deepStrictEqual(getNextRuns('0 0 29 2 *', 2, start), [new Date(2028, 1, 29), new Date(2032, 1, 29)]);
assert.deepStrictEqual(getNextRuns('0 0 0 1 1 * 2035', 2, start), [new Date(2035, 0, 1)]);
assert.deepStrictEqual(getNextRuns('0 0 31 2 *', 2, start), []);
assert.strictEqual(formatRunDate(new Date(2026, 7, 5, 14, 5, 7), true), 'Wednesday, August 5, 2026 at 2:05:07 PM');

assert.equal(
  formatRunDate(new Date('2026-08-05T10:01:23Z'), true, 'utc'),
  '2026-08-05T10:01:23.000Z',
);

// Day-of-week 7 is Sunday, wherever it appears
const weekdaysOf = (expr: string) =>
  [...new Set(getNextRuns(expr, 14, start).map(d => d.getDay()))].sort();
const sundayForms: Array<[string, number[], string]> = [
  ['7', [0], 'on Sun'],
  ['0,7', [0], 'on Sun'],
  ['1,7', [0, 1], 'on Mon, Sun'],
  ['5-7', [0, 5, 6], 'on Fri–Sun'],
  ['7-7', [0], 'on Sun'],
  ['0-7', [0, 1, 2, 3, 4, 5, 6], 'on Sun–Sat'],
  ['1-7/2', [0, 1, 3, 5], 'every 2 days of the week, from Mon through Sun'],
  ['7/2', [0], 'every 2 days of the week, starting on Sun'],
  ['0-7/2', [0, 2, 4, 6], 'every 2 days of the week, from day 0 through 6'],
  ['FRI-SUN', [0, 5, 6], 'on Fri–Sun'],
  ['mon-sun', [0, 1, 2, 3, 4, 5, 6], 'on Mon–Sun'],
  ['TUE,FRI-SUN', [0, 2, 5, 6], 'on Tue, Fri–Sun'],
  ['MON-SUN/2', [0, 1, 3, 5], 'every 2 days of the week, from Mon through Sun'],
  ['5-SUN', [0, 5, 6], 'on Fri–Sun'],
  // unchanged: SUN is 0 elsewhere
  ['SUN-SUN', [0], 'on Sun'],
  ['SUN-TUE', [0, 1, 2], 'on Sun–Tue'],
  // unchanged: an open-ended step does not reach 7
  ['1/2', [1, 3, 5], 'every 2 days of the week, starting at day 1'],
  ['*/2', [0, 2, 4, 6], 'every 2 days of the week'],
];
for (const [field, days, clause] of sundayForms) {
  const expr = `0 0 * * ${field}`;
  assert.strictEqual(parseCronExpression(expr).description, `At 12:00 AM, ${clause}`, expr);
  assert.deepStrictEqual(weekdaysOf(expr), days, expr);
}
for (const field of ['8', 'SAT-MON', 'FRI-SUNDAY']) {
  assert.strictEqual(parseCronExpression(`0 0 * * ${field}`).isValid, false, field);
}

// Year presets and builder choices follow the current date
for (const now of [new Date(2026, 11, 31, 23, 59, 58), new Date(2027, 0, 1, 0, 0, 30), new Date(2040, 5, 15)]) {
  for (const { label, expression } of getYearPresets(now.getFullYear())) {
    assert.ok(getNextRuns(expression, 1, now).length, `${label} has no runs after ${now.toISOString()}`);
  }
}
assert.deepStrictEqual(getYearOptions(2031), ['2031', '2032', '2033', '2031-2036']);

// Clock changes. `from` and the expected runs are UTC, so each instant is unambiguous.
const originalZone = process.env.TZ;
const runsIn = (zone: string, expr: string, from: string, count: number) => {
  process.env.TZ = zone;
  return getNextRuns(expr, count, new Date(from)).map(run => {
    const tag = !run.note ? '' : /skipped/.test(run.note) ? ' skipped' : /first/.test(run.note) ? ' first' : ' second';
    return run.toISOString().slice(5, 16) + tag;
  });
};
const NY = 'America/New_York'; // 2027: 03-14 02:00 -> 03:00 (07:00Z), 11-07 02:00 -> 01:00 (06:00Z)
const LH = 'Australia/Lord_Howe'; // 2027: 10-03 02:00 -> 02:30 (10-02 15:30Z), 04-04 02:00 -> 01:30 (04-03 15:00Z)
const dst: Array<[string, string, string, string[]]> = [
  // spring forward, fixed time: once, right after the gap
  [NY, '30 2 * * *', '2027-03-13T12:00Z', ['03-14T07:00 skipped', '03-15T06:30']],
  [NY, '0,30 2 * * *', '2027-03-14T06:00Z', ['03-14T07:00 skipped', '03-15T06:00']],
  [NY, '0,30 2,3 * * *', '2027-03-14T06:00Z', ['03-14T07:00 skipped', '03-14T07:30', '03-15T06:00']],
  // spring forward, steps
  [NY, '*/30 * * * *', '2027-03-14T06:00Z', ['03-14T06:30', '03-14T07:00', '03-14T07:30']],
  [NY, '0 */2 * * *', '2027-03-14T04:00Z', ['03-14T05:00', '03-14T08:00']],
  // fall back, fixed time: only the first of the two
  [NY, '30 1 * * *', '2027-11-06T12:00Z', ['11-07T05:30 first', '11-08T06:30']],
  [NY, '30 1 * * *', '2027-11-07T05:31Z', ['11-08T06:30']],
  // fall back, steps and hourly: the repeated hour is included, in order
  [NY, '*/30 * * * *', '2027-11-07T04:45Z', [
    '11-07T05:00 first', '11-07T05:30 first', '11-07T06:00 second', '11-07T06:30 second', '11-07T07:00',
  ]],
  [NY, '*/30 * * * *', '2027-11-07T05:45Z', ['11-07T06:00 second', '11-07T06:30 second', '11-07T07:00']],
  [NY, '15 * * * *', '2027-11-07T05:00Z', ['11-07T05:15 first', '11-07T06:15 second', '11-07T07:15']],
  // half-hour change
  [LH, '15 2 * * *', '2027-10-02T00:00Z', ['10-02T15:30 skipped', '10-03T15:15']],
  [LH, '*/15 * * * *', '2027-10-02T15:00Z', ['10-02T15:15', '10-02T15:30', '10-02T15:45']],
  [LH, '45 1 * * *', '2027-04-03T00:00Z', ['04-03T14:45 first', '04-04T15:15']],
  [LH, '*/15 * * * *', '2027-04-03T14:20Z', [
    '04-03T14:30 first', '04-03T14:45 first', '04-03T15:00 second', '04-03T15:15 second', '04-03T15:30',
  ]],
];
for (const [zone, expr, from, expected] of dst) {
  assert.deepStrictEqual(runsIn(zone, expr, from, expected.length), expected, `${zone} ${expr} from ${from}`);
}
// seconds: the second pass starts over at :00
assert.deepStrictEqual(
  runsIn(NY, '*/30 * * * * *', '2027-11-07T05:59:00Z', 3),
  ['11-07T05:59 first', '11-07T06:00 second', '11-07T06:00 second'],
);
if (originalZone === undefined) delete process.env.TZ;
else process.env.TZ = originalZone;

// Quartz `?` in the day fields
for (const [quartz, plain] of [['0 0 9 * * ?', '0 0 9 * * *'], ['0 0 9 ? * MON', '0 0 9 * * MON']]) {
  const parsed = parseCronExpression(quartz);
  assert.ok(parsed.isValid, quartz);
  assert.equal(parsed.note, undefined, quartz);
  assert.equal(parsed.description, parseCronExpression(plain).description, quartz);
  assert.deepStrictEqual(getNextRuns(quartz, 3, start), getNextRuns(plain, 3, start), quartz);
}
assert.match(parseCronExpression('0 0 0 ? * 2-6').note ?? '', /Quartz/);
for (const expression of ['0 0 0 * * 2', '0 0 0 ? * */2']) assert.equal(parseCronExpression(expression).note, undefined, expression);
assert.equal(parseCronExpression('0 ? * * *').isValid, false);

console.log('cronUtils: all checks passed');
