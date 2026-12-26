import assert from 'node:assert';
import { parse, render, toSlackTable } from './textTable';

const example = `┌─────┬──────────────┬─────────┐
│     │  Mandatory   │  Fail   │
│  #  │    fields    │   %     │
│     │    missing   │         │
├─────┼──────────────┼─────────┤
│ 1   │ bureauSuccess│ 48.8%   │
├─────┼──────────────┼─────────┤
│     │ Total        │ 33.5%   │
└─────┴──────────────┴─────────┘`;

const expected = {
  headers: ['#', 'Mandatory fields missing', 'Fail %'],
  rows: [['1', 'bureauSuccess', '48.8%'], ['', 'Total', '33.5%']],
};
assert.deepStrictEqual(parse(example), expected);

const box = render(expected, { format: 'box', separatorEveryRow: true });
assert.strictEqual(box, `┌───┬──────────────────────────┬────────┐
│ # │ Mandatory fields missing │ Fail % │
├───┼──────────────────────────┼────────┤
│ 1 │ bureauSuccess            │ 48.8%  │
├───┼──────────────────────────┼────────┤
│   │ Total                    │ 33.5%  │
└───┴──────────────────────────┴────────┘`);

// Round-trips: every output style parses back to the same table.
for (const format of ['box', 'ascii', 'markdown'] as const) {
  for (const separatorEveryRow of [true, false]) {
    assert.deepStrictEqual(parse(render(expected, { format, separatorEveryRow })), expected, `${format}/${separatorEveryRow}`);
  }
}

// A dash placeholder cell is content, not a border line.
assert.deepStrictEqual(parse('| a | b |\n|---|---|\n| - | x |').rows, [['-', 'x']]);
assert.deepStrictEqual(parse('+---+---+\n| a | b |\n+---+---+\n| - | x |\n+---+---+').rows, [['-', 'x']]);

assert.strictEqual(
  render({ headers: ['a', 'b|c'], rows: [['x,y', 'q"']] }, { format: 'csv', separatorEveryRow: false }),
  'a,b|c\n"x,y","q"""',
);
assert.strictEqual(render({ headers: ['a|b'], rows: [] }, { format: 'markdown', separatorEveryRow: false }), '| a\\|b |\n| --- |');
assert.deepStrictEqual(parse('   \n'), { headers: [], rows: [] });

// Borderless pipe table: one row per line, not all merged into the header.
assert.deepStrictEqual(parse('a | b\nc | d\ne | f'), { headers: ['a', 'b'], rows: [['c', 'd'], ['e', 'f']] });
// A literal "|" inside a box-drawing cell is content.
const pipeCell = { headers: ['a|b', 'c'], rows: [['x|y', 'z']] };
assert.deepStrictEqual(parse(render(pipeCell, { format: 'box', separatorEveryRow: false })), pipeCell);
// Header-only table: no dangling middle border, still round-trips.
assert.strictEqual(render({ headers: ['h'], rows: [] }, { format: 'box', separatorEveryRow: true }), '┌───┐\n│ h │\n└───┘');
assert.deepStrictEqual(parse('┌───┐\n│ h │\n└───┘'), { headers: ['h'], rows: [] });

// maxWidth: wraps within the limit, headers too, borders on every physical line.
const long = { headers: ['id', 'description'], rows: [['1', 'a fairly long description that must wrap onto lines']] };
const unlimited = render(long, { format: 'box', separatorEveryRow: true });
assert.strictEqual(render(long, { format: 'box', separatorEveryRow: true, maxWidth: 0 }), unlimited);
const wrapped = render(long, { format: 'box', separatorEveryRow: true, maxWidth: 30 });
assert.ok(wrapped.split('\n').every((l) => [...l].length <= 30));
assert.ok(wrapped.split('\n').length > unlimited.split('\n').length);
assert.ok(wrapped.split('\n').filter((l) => l.startsWith('│')).every((l) => l.endsWith('│')));
// Long word hard-breaks; markdown ignores maxWidth.
const word = render({ headers: ['h'], rows: [['abcdefghij']] }, { format: 'ascii', separatorEveryRow: false, maxWidth: 8 });
assert.strictEqual(word, '+------+\n| h    |\n+======+\n| abcd |\n| efgh |\n| ij   |\n+------+');
assert.strictEqual(
  render(long, { format: 'markdown', separatorEveryRow: false, maxWidth: 10 }),
  render(long, { format: 'markdown', separatorEveryRow: false }),
);

// Slack table: compact, unpadded pipe table.
const slackExample = {
  headers: ['Due on', 'Disbursal day', 'Trackers', 'Status'],
  rows: [
    ['12/07 (yesterday)', 'Friday 12/04 — only about the last hour after go-live', '9', 'all done'],
    ['12/08 (today)', 'Saturday 12/05 — first full day', '626', 'pending, fires at 17:00 IST'],
  ],
};
assert.strictEqual(
  render(slackExample, { format: 'slack', separatorEveryRow: false }),
  '| Due on | Disbursal day | Trackers | Status |\n|---|---|---|---|\n' +
    '| 12/07 (yesterday) | Friday 12/04 — only about the last hour after go-live | 9 | all done |\n' +
    '| 12/08 (today) | Saturday 12/05 — first full day | 626 | pending, fires at 17:00 IST |',
);
// Pipes are escaped, cells are trimmed, and newlines are never silently flattened.
assert.strictEqual(toSlackTable([['a|b', ' c '], ['x y', 'z']]), '| a\\|b | c |\n|---|---|\n| x y | z |');
assert.strictEqual(toSlackTable([['a'], ['x\ny']]), '| a |\n|---|\n| x\\ny |');
assert.strictEqual(toSlackTable([['a'], ['x\ny']], true), '| a |\n|---|\n| x y |');
// Ragged rows are padded to the widest row.
assert.strictEqual(toSlackTable([['h1'], ['a', 'b', 'c'], ['d']]), '| h1 |  |  |\n|---|---|---|\n| a | b | c |\n| d |  |  |');
assert.strictEqual(toSlackTable([]), '');

assert.deepStrictEqual(parse(wrapped), long);
for (const format of ['ascii', 'box'] as const) {
  const sample = { headers: ['a', 'b'], rows: [['one two', 'x'], ['red fox', 'y']] };
  const options = { format, separatorEveryRow: false, maxWidth: 11 };
  const grid = render(sample, options);
  assert.deepStrictEqual(parse(grid), sample);
  assert.ok(grid.split('\n').every(line => line.length === 11));
  const narrow = { headers: ['abc', 'def'], rows: [['foo bar', 'xyz']] };
  for (const maxWidth of [1, 9, 10, 12]) {
    const output = render(narrow, { ...options, maxWidth });
    assert.ok(output.split('\n').every(line => line.length === Math.max(9, maxWidth)));
    assert.strictEqual(parse(output).rows.length, 1);
  }
}

console.log('textTable: all checks passed');
