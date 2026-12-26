import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertData, reverseConversion } from './convertData';
import { getConversionExample } from './conversionExample';
import { parseCSV, serializeCSV } from './csvParser';
import { parseJSON, serializeJSON } from './jsonToCsv';
import { formatCell, getCell } from './parsedData';
import { parseYAML, serializeYAML } from './yamlParser';

test('JSON and YAML preserve typed values, nested structures and document shape', () => {
  const record = {
    enabled: false,
    count: 12,
    ratio: 0.5,
    missing: null,
    label: '001',
    date: '2026-12-14',
    nested: { items: [true, null, { id: 4 }] },
  };

  for (const value of [record, [record, { count: 3 }], [], {}, null, [false, 2]]) {
    const source = JSON.stringify(value);
    const output = serializeYAML(parseJSON(source));
    assert.deepEqual(JSON.parse(serializeJSON(parseYAML(output))), value);
  }
});

test('YAML preserves multiline blocks and resolves aliases and merge keys', () => {
  const source = 'defaults: &defaults\n  enabled: true\nitem: *defaults\nmerged:\n  <<: *defaults\n  name: custom\ntext: |\n  line one\n  line two\n';
  assert.deepEqual(JSON.parse(serializeJSON(parseYAML(source))), {
    defaults: { enabled: true },
    item: { enabled: true },
    merged: { enabled: true, name: 'custom' },
    text: 'line one\nline two\n',
  });
});

test('records expose their ordered union of headers and format typed cells for preview and CSV', () => {
  const parsed = parseJSON('[{"id":1,"nested":{"tags":["a",true]}},{"enabled":false,"empty":null}]');
  assert.deepEqual(parsed.headers, ['id', 'nested', 'enabled', 'empty']);
  assert.equal(formatCell(getCell(parsed.rows[0], 'nested')), '{"tags":["a",true]}');
  assert.equal(formatCell(getCell(parsed.rows[1], 'enabled')), 'false');
  assert.equal(formatCell(getCell(parsed.rows[1], 'empty')), 'null');
  assert.deepEqual(parseCSV(serializeCSV(parsed)).rows, [
    { id: '1', nested: '{"tags":["a",true]}', enabled: '', empty: '' },
    { id: '', nested: '', enabled: 'false', empty: 'null' },
  ]);
});

test('CSV preserves quoted whitespace, escaped quotes, embedded delimiters and line endings', () => {
  const input = '\uFEFF" label "|note\r\n" padded "|"a|b ""quoted""\r\nnext"\r\n" "|""';
  const parsed = parseCSV(input, '|');
  assert.deepEqual(parsed, {
    headers: [' label ', 'note'],
    rows: [
      { ' label ': ' padded ', note: 'a|b "quoted"\r\nnext' },
      { ' label ': ' ', note: '' },
    ],
  });
  assert.deepEqual(parseCSV(serializeCSV(parsed, '|'), '|'), parsed);
  assert.deepEqual(parseCSV('name\n""\n'), { headers: ['name'], rows: [{ name: '' }] });
  assert.equal(serializeCSV(parseCSV('name\n""\n')), 'name\n""');
  assert.deepEqual(parseCSV('a\tb\r\n1\r\n', '\t').rows, [{ a: '1', b: '' }]);
});

test('malformed CSV errors identify the affected line and explain repairs', () => {
  assert.throws(() => parseCSV('id,"id"\n1,2'), /line 1.*duplicate header "id".*unique name/i);
  assert.throws(() => parseCSV('a,b\n1,"multi\nline'), /line 2, column 2.*unclosed quote.*closing double quote/i);
  assert.throws(() => parseCSV('a,b\r\n1,"two\r\nlines"\r\n3,4,5'), /line 4.*3 fields.*header has 2.*extra fields/i);
  assert.throws(() => parseCSV('a\n"quoted"xyz'), /line 2, column 1.*text after a closing quote/i);
  assert.throws(() => parseCSV('a\nstray"quote'), /line 2, column 1.*quote in an unquoted field/i);
});

test('prototype-like header names round-trip as ordinary own fields', () => {
  const csv = '__proto__,constructor,toString\noriginal,created,literal';
  const parsed = parseCSV(csv);
  const expected = JSON.parse('[{"__proto__":"original","constructor":"created","toString":"literal"}]');
  assert.deepEqual(parsed.rows, expected);
  assert.deepEqual(JSON.parse(serializeJSON(parseYAML(serializeYAML(parsed)))), expected);
  assert.equal(serializeCSV(parsed), csv);
  assert.equal(getCell({}, 'constructor'), undefined);
});

test('unsupported CSV documents produce actionable errors', () => {
  assert.throws(() => serializeCSV(parseJSON('[1, {"x":2}, null]')), /CSV requires an object or an array of objects/);
  assert.throws(() => serializeCSV(parseJSON('{}')), /CSV needs at least one column/);
  assert.equal(serializeCSV(parseJSON('[]')), '');
});

test('non-finite YAML numbers cannot silently become JSON null', () => {
  assert.throws(() => serializeJSON(parseYAML('value: .inf')), /JSON cannot represent NaN or Infinity/);
});

test('load example produces the same table in each input format and CSV delimiter', () => {
  const expected = {
    headers: ['service', 'environment', 'status'],
    rows: [
      { service: 'API', environment: 'production', status: 'healthy' },
      { service: 'Worker', environment: 'staging', status: 'paused' },
    ],
  };

  for (const delimiter of [',', '\t', ';', '|'] as const) {
    const csv = getConversionExample('csv', delimiter);
    assert.equal(csv.split(/\r?\n/)[0], expected.headers.join(delimiter));
    assert.deepEqual(parseCSV(csv, delimiter), expected);
  }

  for (const parsed of [
    parseJSON(getConversionExample('json', ',')),
    parseYAML(getConversionExample('yaml', ',')),
  ]) {
    assert.deepEqual(parsed.headers, expected.headers);
    assert.deepEqual(parsed.rows, expected.rows);
  }
});

test('reverse takes the current output as input and retains the selected CSV delimiter', () => {
  const input = 'service\tnote\napi\t"owns\tdatabase"';
  const { output } = convertData({ input, inputFormat: 'csv', outputFormat: 'json' }, '\t');
  const reversed = reverseConversion(output, 'csv', 'json', '\t');
  assert.deepEqual(reversed, { input: output, inputFormat: 'json', outputFormat: 'csv' });
  assert.ok(reversed);
  assert.equal(convertData(reversed, '\t').output.replace(/\r\n/g, '\n'), input);
  assert.equal(reverseConversion('', 'csv', 'json', '\t'), null);
  assert.equal(reverseConversion(output, 'json', 'json', '\t'), null);
  assert.throws(() => reverseConversion('{', 'csv', 'json', '\t'), /Invalid JSON/);
});

test('YAML dates and times keep the text they were written with', () => {
  const text = "- a: 2024-01-01\n  b: 2024-01-01 10:00:00 +05:30\n  quoted: '2024-01-01'\n  2024-01-02: key\n";
  const data = parseYAML(text);
  assert.deepEqual(JSON.parse(serializeJSON(data)), [{ a: '2024-01-01', b: '2024-01-01 10:00:00 +05:30', quoted: '2024-01-01', '2024-01-02': 'key' }]);
  assert.equal(serializeCSV(data, ','), 'a,b,quoted,2024-01-02\n2024-01-01,2024-01-01 10:00:00 +05:30,2024-01-01,key');
  assert.equal(serializeYAML(data), text.replace('2024-01-02:', "'2024-01-02':"));
  assert.equal(serializeYAML(parseYAML('a: !!timestamp 2024-01-01')), 'a: 2024-01-01\n');
});
