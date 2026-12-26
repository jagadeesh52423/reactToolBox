import assert from 'node:assert/strict';
import { test } from 'node:test';
import { looksLikeRegex, replaceAll } from './replace';

const plain = { caseSensitive: true, useRegex: false };
const regex = { caseSensitive: true, useRegex: true };

test('plain mode takes both sides as typed', () => {
  for (const [input, search, replace, expected] of [
    ['$5.00 and 5x00', '$5.00', '$6.00', '$6.00 and 5x00'],
    ['5.00 5x00', '5.00', 'n', 'n 5x00'],
    ['I know C++', 'C++', 'C#', 'I know C#'],
    ['a\\nb\nc', '\\n', ' ', 'a b\nc'],
    ['ab', 'a', "$1 $& $$ $'", "$1 $& $$ $'b"],
    ['[x](y){1}|^*?', '[x](y){1}|^*?', '', ''],
  ]) {
    assert.deepEqual(replaceAll(input, [{ search, replace }], plain), { text: expected, count: 1, unmatched: [] }, search);
  }
  assert.deepEqual(
    replaceAll('A.b a.B', [{ search: 'a.b', replace: '$&' }], { caseSensitive: false, useRegex: false }),
    { text: '$& $&', count: 2, unmatched: [] }
  );
});

test('regex mode matches patterns, fills groups and reports an invalid one', () => {
  assert.deepEqual(replaceAll('a1 b2', [{ search: '([a-z])(\\d)', replace: '$2$1' }], regex), { text: '1a 2b', count: 2, unmatched: [] });
  const result = replaceAll('C++', [{ search: 'C++', replace: '' }], regex);
  assert.match('error' in result ? result.error : '', /^Invalid regex pattern "C\+\+": /);
});

test('pairs apply in order and count every match', () => {
  const pairs = [{ search: 'a', replace: 'b' }, { search: 'b', replace: 'c' }];
  assert.deepEqual(replaceAll('a b', pairs, plain), { text: 'c c', count: 3, unmatched: [] });
});

test('a search without a match is named, also when another pair matched', () => {
  const pairs = [{ search: 'a', replace: 'b' }, { search: '\\d+', replace: 'n' }];
  assert.deepEqual(replaceAll('a 1', pairs, plain), { text: 'b 1', count: 1, unmatched: ['\\d+'] });
});

test('ignoring case pairs letters beyond a to z', () => {
  const result = replaceAll('STRAẞE ÉCOLE', [{ search: 'straße', replace: 'x' }, { search: 'école', replace: 'y' }], { caseSensitive: false, useRegex: false });
  assert.deepEqual(result, { text: 'x y', count: 2, unmatched: [] });
});

test('only text that reads as a pattern points at the checkbox', () => {
  for (const search of ['\\d+', '[0-9]', '(a|b)', 'a.*', '^start', 'end$', 'x{2}', 'colou?r\\b', 'cat|dog']) {
    assert.equal(looksLikeRegex(search), true, search);
  }
  for (const search of ['hello', '$5.00', 'C++', 'file.txt', 'What?', '{name}', 'a-b']) {
    assert.equal(looksLikeRegex(search), false, search);
  }
});
