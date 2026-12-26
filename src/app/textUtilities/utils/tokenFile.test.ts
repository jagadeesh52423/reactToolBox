import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTokenFile, serializeTokenFile, type TokenFormat } from './tokenFile';

const pairs = [
  { search: 'a,b', replace: 'z' },
  { search: 'say "hi"', replace: '"x",y' },
  { search: '"quoted"', replace: '"other"' },
  { search: 'line\nbreak', replace: 'one\r\ntwo' },
  { search: '#fff', replace: 'white' },
  { search: '# heading', replace: 'title' },
  { search: 'a=>b', replace: 'c=>d' },
  { search: 'end=', replace: '>start' },
  { search: ' padded ', replace: '\t' },
  { search: 'empty', replace: '' },
  { search: '\\d{1,3}', replace: 'n' },
  { search: '__proto__', replace: 'p' },
  { search: 'search', replace: 'replace' },
  { search: '20', replace: '30' },
  { search: '10', replace: '20' },
  { search: 'empty', replace: 'again' },
];

test('pairs survive save then load in every format', () => {
  for (const format of ['keyValue', 'json', 'csv'] as TokenFormat[]) {
    assert.deepEqual(parseTokenFile(serializeTokenFile(pairs, format), format), pairs, format);
  }
});

test('plain pairs keep the simple key=>value file', () => {
  const plain = [{ search: '#fff', replace: 'white' }, { search: 'days', replace: '' }];
  assert.equal(serializeTokenFile(plain, 'keyValue'), '#fff=>white\ndays=>');
  assert.deepEqual(parseTokenFile('# colours\r\n#fff=>white\r\n', 'keyValue'), [plain[0]]);
});

test('simple JSON pairs keep the object file', () => {
  assert.equal(serializeTokenFile([{ search: 'a', replace: 'b' }], 'json'), '{\n  "a": "b"\n}');
});

test('files saved by the previous version load unchanged', () => {
  assert.deepEqual(parseTokenFile('"id","uuid"\na,b,c\nsay "x",y', 'csv'), [
    { search: '"id"', replace: '"uuid"' },
    { search: 'a', replace: 'b,c' },
    { search: 'say "x"', replace: 'y' },
  ]);
  assert.deepEqual(parseTokenFile('search,replace\na,b,c', 'csv'), [
    { search: 'search', replace: 'replace' },
    { search: 'a', replace: 'b,c' },
  ]);
  assert.deepEqual(parseTokenFile('["x"]=>\\d+', 'keyValue'), [{ search: '["x"]', replace: '\\d+' }]);
});

test('a number in a JSON file keeps its digits', () => {
  assert.deepEqual(parseTokenFile('{"id": 9007199254740993, "on": true}', 'json'), [
    { search: 'id', replace: '9007199254740993' },
    { search: 'on', replace: 'true' },
  ]);
  assert.deepEqual(parseTokenFile('9007199254740993', 'json'), [], 'a lone number holds no pairs');
});
