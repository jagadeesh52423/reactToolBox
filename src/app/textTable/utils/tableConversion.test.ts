import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellText, detectSource, readSheet, writeSheet } from './tableConversion';

const options = { delimiter: ',' as const, separatorEveryRow: true, maxWidth: 0 };

test('recognizes Markdown and both grid types while preserving ordinary pipe CSV', () => {
  const markdown = '| C++ | owner |\n| --- | --- |\n| API | Platform |';
  const box = '┌───────┬──────────┐\n│ name  │ owner    │\n├───────┼──────────┤\n│ API   │ Platform │\n└───────┴──────────┘';
  const ascii = '+------+----------+\n| name | owner    |\n+------+----------+\n| API  | Platform |\n+------+----------+';
  for (const input of [markdown, box, ascii]) {
    assert.deepEqual(detectSource(input), { format: 'text', delimiter: ',' });
    assert.deepEqual(readSheet(input, 'text', ',').rows, [['API', 'Platform']]);
  }
  assert.deepEqual(detectSource('-----'), { format: 'text', delimiter: ',' });
  assert.throws(() => readSheet('-----', 'text', ','), /No table/);
  assert.deepEqual(detectSource('name|owner\nAPI|Platform'), { format: 'csv', delimiter: '|' });
  assert.deepEqual(detectSource('#,name\n1,API'), { format: 'csv', delimiter: ',' });
});

test('detects delimiters outside quoted fields, including escaped quotes and multiline fields', () => {
  const input = '"name, region"\t"notes: detail"\r\n"API, Europe"\t"multi\r\nline ""quote"" | detail"';
  const detected = detectSource(input);
  assert.deepEqual(detected, { format: 'csv', delimiter: '\t' });
  const sheet = readSheet(input, detected.format, detected.delimiter);
  assert.deepEqual(sheet.rows, [['API, Europe', 'multi\r\nline "quote" | detail']]);
  assert.match(writeSheet(sheet, 'markdown', options), /multi<br>line "quote" &#124; detail/);
  assert.ok(writeSheet(sheet, 'slack', options).includes('multi\\r\\nline "quote" \\| detail'));
  assert.match(writeSheet(sheet, 'html', options), /multi<br>line "quote" \| detail/);
  const exported = writeSheet(sheet, 'csv', { ...options, delimiter: ';' });
  assert.deepEqual(readSheet(exported, 'csv', ';'), sheet);
  assert.deepEqual(detectSource('"field: description";owner\nAPI;Core'), { format: 'csv', delimiter: ';' });
});

test('recognizes structured input and retains raw JSON/YAML payloads', () => {
  for (const source of ['null', 'false', '42', '[]', '{}', '[1, true]', '"text"']) {
    assert.equal(detectSource(source).format, 'json');
    const raw = readSheet(source, 'json', ',');
    assert.equal(raw.shape, 'raw');
    assert.deepEqual(JSON.parse(writeSheet(raw, 'json', options)), JSON.parse(source));
    assert.throws(() => writeSheet(raw, 'markdown', options), /no table columns/);
    assert.throws(() => writeSheet(raw, 'csv', options), /Use JSON or YAML/);
  }
  for (const source of ['service: API', '- service: API', '{service: API}', '[{service: API}]', '[first, second]', '---\nservice: API', '|\n  text block', '# comment\nservice: API']) {
    assert.equal(detectSource(source).format, 'yaml', source);
  }
  assert.equal(detectSource('{"service":').format, 'json');
  assert.throws(() => readSheet('{"service":', 'json', ','), /Invalid JSON/);
  assert.throws(() => readSheet('   ', 'json', ','), /Enter a table/);
});

test('preserves typed and missing cells while supporting rectangular edits and object shape', () => {
  const source = '[{"name":"api","attempts":2,"flags":[true,null]},{"name":"web","healthy":false}]';
  const sheet = readSheet(source, 'json', ',');
  assert.deepEqual(sheet.headers, ['name', 'attempts', 'flags', 'healthy']);
  assert.deepEqual(sheet.rows, [['api', 2, [true, null], undefined], ['web', undefined, undefined, false]]);
  sheet.rows[1][0] = 'web-edit';
  const yaml = writeSheet(sheet, 'yaml', options);
  const result = writeSheet(readSheet(yaml, 'yaml', ','), 'json', options);
  assert.deepEqual(JSON.parse(result), [{ name: 'api', attempts: 2, flags: [true, null] }, { name: 'web-edit', healthy: false }]);
  const object = readSheet('{"name":"api"}', 'json', ',');
  assert.deepEqual(JSON.parse(writeSheet(object, 'json', options)), { name: 'api' });
  object.rows.push(['web']);
  assert.deepEqual(JSON.parse(writeSheet(object, 'json', options)), [{ name: 'api' }, { name: 'web' }]);
});

test('rejects duplicate columns and treats special names as ordinary fields', () => {
  assert.throws(() => readSheet('a,a\n1,2', 'csv', ','), /duplicate header/i);
  assert.throws(() => readSheet('| a | a |\n| --- | --- |', 'text', ','), /duplicate column/i);
  assert.throws(() => writeSheet({ headers: ['x', 'x'], rows: [[1, 2]], shape: 'array' }, 'json', options), /duplicate column/i);
  assert.throws(() => writeSheet({ headers: ['x'], rows: [[1, 2]], shape: 'array' }, 'json', options), /more cells/);
  const original = '{"__proto__":{"polluted":true},"constructor":0,"prototype":false}';
  const sheet = readSheet(original, 'json', ',');
  assert.deepEqual(JSON.parse(writeSheet(sheet, 'json', options)), JSON.parse(original));
  assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted'), false);
  assert.equal(cellText(undefined), '');
  assert.equal(cellText(null), 'null');
  assert.equal(cellText([{ enabled: false }]), '[{"enabled":false}]');
  assert.throws(() => writeSheet(readSheet('value: .inf', 'yaml', ','), 'json', options), /NaN or Infinity/);
});

const NUMBERS = ['9007199254740993', '-12345678901234567890', '0.1000000000000000000001', '1e400', '1000000000000000000000', '-0'];

test('numbers that a JS number cannot hold keep their digits in every format', () => {
  const json = `[{"id":${NUMBERS.join('},{"id":')}}]`;
  const yaml = NUMBERS.map((number) => `- id: ${number}`).join('\n');
  for (const [source, format] of [[json, 'json'], [yaml, 'yaml']] as const) {
    const sheet = readSheet(source, format, ',');
    assert.deepEqual(sheet.rows.map(([value]) => cellText(value)), NUMBERS);
    assert.equal(writeSheet(sheet, 'json', options).replace(/\s/g, ''), json);
    assert.equal(writeSheet(sheet, 'yaml', options).trim(), yaml);
    assert.equal(writeSheet(sheet, 'csv', options), ['id', ...NUMBERS].join('\n'));
    for (const target of ['box', 'ascii', 'markdown', 'slack', 'html'] as const) {
      const output = writeSheet(sheet, target, options);
      for (const number of NUMBERS) assert.ok(output.includes(number), `${target} ${number}`);
    }
  }
  for (const format of ['json', 'yaml'] as const) {
    assert.match(writeSheet(readSheet('9007199254740993', format, ','), format, options), /^9007199254740993\s*$/);
    assert.equal(cellText(readSheet('[{"id":{"ids":[9007199254740993]}}]', format, ',').rows[0][0]), '{"ids":[9007199254740993]}');
  }
});

test('other spellings of YAML numbers keep their value, and keys keep their digits', () => {
  const read = (yaml: string) => writeSheet(readSheet(yaml, 'yaml', ','), 'json', options).replace(/\s/g, '');
  assert.equal(read('[0x20000000000001, +9007199254740993, 0009007199254740993, .1000000000000000000001]'),
    '[9007199254740993,9007199254740993,9007199254740993,0.1000000000000000000001]');
  assert.equal(read('[0x1f, +7, 007, .5, 1e5, -.5, 0X1F]'), '[31,7,7,0.5,100000,"-.5","0X1F"]');
  assert.equal(read('[!!int 9007199254740993, !!str 9007199254740993]'), '[9007199254740993,"9007199254740993"]');
  assert.equal(read('9007199254740993: a\n9007199254740992: b'), '{"9007199254740993":"a","9007199254740992":"b"}');
  assert.equal(read('a: &id 9007199254740993\nb: *id'), '{"a":9007199254740993,"b":9007199254740993}');
});

test('number-like text stays text', () => {
  const texts = ['007', '1e5', '9007199254740993', '1e400', '-0'];
  const sheet = readSheet(['n', ...texts].join('\n'), 'csv', ',');
  assert.deepEqual(sheet.rows.flat(), texts);
  for (const format of ['json', 'yaml'] as const) {
    assert.deepEqual(readSheet(writeSheet(sheet, format, options), format, ',').rows.flat(), texts, format);
  }
});
