import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { marked } from 'marked';
import { readSheet, writeSheet, type Sheet } from './tableConversion';

const options = { maxWidth: 0, separatorEveryRow: false, delimiter: ',' } as const;

test('grid heights preserve header breaks, empty cells, empty lines and trailing breaks with row rules forced', () => {
  const sheet: Sheet = {
    shape: 'array', headers: ['id\r\nx', 'n'],
    rows: [['1', 'a\n\nb\n'], ['2', ''], ['3', 'a\rb']],
  };
  const ascii = `+----+---+
| id | n |
| x  |   |
+====+===+
| 1  | a |
|    |   |
|    | b |
|    |   |
+----+---+
| 2  |   |
+----+---+
| 3  | a |
|    | b |
+----+---+`;
  assert.equal(writeSheet(sheet, 'ascii', options), ascii);
  const box = writeSheet(sheet, 'box', options);
  assert.equal(box.split('\n').filter(line => line.startsWith('├')).length, 2);
  assert.equal(box.replace(/[┌┬┐├┼┤└┴┘╞╪╡]/g, '+').replaceAll('─', '-').replaceAll('═', '=').replaceAll('│', '|'), ascii);
  assert.equal(writeSheet(sheet, 'box', { ...options, separatorEveryRow: true }), box);
  assert.equal(writeSheet({ ...sheet, rows: [] }, 'ascii', options), '+----+---+\n| id | n |\n| x  |   |\n+----+---+');
});

test('max width wraps each explicit line separately without splitting graphemes or trimming whitespace', () => {
  const sheet: Sheet = { shape: 'array', headers: ['abcd\n'], rows: [['e\u0301👩‍💻Z\n\n  a  b\n']] };
  for (const format of ['box', 'ascii'] as const) {
    const grid = writeSheet(sheet, format, { ...options, maxWidth: 6 });
    const lines = grid.split('\n');
    const segmenter = new Intl.Segmenter();
    assert.ok(lines.every(line => [...segmenter.segment(line)].length === 6));
    const values = lines.filter(line => /^[│|]/.test(line)).map(line => line.slice(2, -2));
    assert.deepEqual(values.slice(0, 6), ['ab', 'cd', '  ', 'e\u0301👩‍💻', 'Z ', '  ']);
    assert.equal(values.slice(6, -1).join(''), '  a  b');
    assert.equal(values.at(-1), '  ');
  }
});

test('Markdown renders only inserted breaks, keeping literal tags, entities, pipes and backslashes as data', () => {
  const sheet: Sheet = {
    shape: 'array', headers: ['name\n<br>', 'x|y'],
    rows: [
      ['a\\|b\\\\\n<br> & &amp; <em>raw</em>', 'one\n\nthree\n'],
      ['<img src=x onerror=bad()>\n<img> *literal*', 'C:\\logs\\test|tail'],
      ['猫\n🚀', ''],
    ],
  };
  const markdown = writeSheet(sheet, 'markdown', options);
  assert.equal(markdown.split('\n').length, sheet.rows.length + 2);
  assert.match(markdown, /name<br>&lt;br&gt;/);
  assert.match(markdown, /&amp; &amp;amp;/);
  const document = new JSDOM(marked.parse(markdown, { async: false, gfm: true })).window.document;
  assert.equal(document.querySelectorAll('img,em,script').length, 0);
  document.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  const cells = [...document.querySelectorAll('tr')].map(row => [...row.cells].map(cell => cell.textContent));
  assert.deepEqual(cells, [sheet.headers, ...sheet.rows]);
});

test('switching formats keeps original values including blank lines and quoted multiline headers', () => {
  const sheet: Sheet = { shape: 'array', headers: ['key\nname', 'data'], rows: [['α', '\nfirst\n\nlast\n'], ['β', '']] };
  const original = structuredClone(sheet);
  for (const format of ['csv', 'box', 'markdown', 'html', 'ascii', 'yaml', 'slack', 'json', 'csv'] as const) {
    const output = writeSheet(sheet, format, options);
    if (format === 'csv' || format === 'yaml' || format === 'json') assert.deepEqual(readSheet(output, format, ','), original);
    if (format === 'html') assert.match(output, /<br>first<br><br>last<br>/);
    if (format === 'slack') assert.ok(output.includes('\\nfirst\\n\\nlast\\n'));
    assert.deepEqual(sheet, original);
  }
});

test('multiline Slack pipe text preserves logical rows, special text and escaped empty lines', () => {
  const data: Sheet = {
    shape: 'array', headers: ['topic\nname', 'Notes | details'],
    rows: [
      ['  a|b  ', '\nfoo `inline` & ``code``\r\n\n<@U123> *bold* :wave:\n'],
      ['🍎', 'C:\\tmp\\file <br>'],
    ],
  };
  const slack = writeSheet(data, 'slack', { ...options, maxWidth: 9 });
  const lines = slack.split('\n');
  assert.equal(lines.length, 4);
  assert.equal(lines[0], '| topic\\nname | Notes \\| details |');
  assert.equal(lines[1], '|---|---|');
  assert.ok(lines[2].startsWith('|   a\\|b   | \\nfoo'));
  assert.ok(lines[2].includes('\\r\\n\\n'));
  assert.ok(slack.includes('foo `inline` & ``code``'));
  assert.ok(slack.includes('<@U123> *bold* :wave:'));
  assert.ok(slack.includes('C:\\\\tmp\\\\file <br>'));
});

test('literal backticks and escape sequences stay distinct from real breaks in Slack pipe text', () => {
  const value = '```js\ncode\\n\\|\r\n```\r';
  const sheet: Sheet = { shape: 'array', headers: ['A\nB'], rows: [[value]] };
  assert.equal(writeSheet(sheet, 'slack', options), '| A\\nB |\n|---|\n| ```js\\ncode\\\\n\\\\\\|\\r\\n```\\r |');
  assert.equal(writeSheet(sheet, 'slack', { ...options, joinSlackLines: true }),
    '| A B |\n|---|\n| ```js code\\\\n\\\\\\| ```  |');
  assert.equal(sheet.rows[0][0], value);
  assert.ok(writeSheet(sheet, 'box', options).includes('```js'));
});

test('single-line data keeps each original output syntax and spacing', () => {
  const sheet = readSheet('a,b\n1,two', 'csv', ',');
  const expected = {
    csv: 'a,b\n1,two',
    json: '[\n  {\n    "a": "1",\n    "b": "two"\n  }\n]',
    yaml: "- a: '1'\n  b: two\n",
    box: '┌───┬─────┐\n│ a │ b   │\n├───┼─────┤\n│ 1 │ two │\n└───┴─────┘',
    ascii: '+---+-----+\n| a | b   |\n+---+-----+\n| 1 | two |\n+---+-----+',
    slack: '| a | b |\n|---|---|\n| 1 | two |',
    markdown: '| a | b |\n| --- | --- |\n| 1 | two |',
  };
  for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
    assert.equal(writeSheet(sheet, key, options), expected[key]);
  }
  const html = new JSDOM(writeSheet(sheet, 'html', options)).window.document;
  assert.deepEqual([...html.querySelectorAll('th, td')].map(cell => cell.textContent), ['a', 'b', '1', 'two']);
});
