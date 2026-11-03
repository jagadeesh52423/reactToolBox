/**
 * Self-check for text table parse/render.
 * ponytail: no test runner in this repo — run with `npx tsx src/app/textTable/utils/textTable.test.ts`
 */
import assert from 'node:assert';
import { parse, render } from './textTable';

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

console.log('textTable: all checks passed');
