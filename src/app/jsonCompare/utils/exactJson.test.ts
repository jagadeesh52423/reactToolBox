import assert from 'node:assert/strict';
import test from 'node:test';
import { ExactNumber, hasRoundedNumbers, parseExact, stringifyExact } from '../../../lib/exactJson';
import { compareJson } from './compareJson';
import { fixCommonJsonIssues } from './fixJson';

test('numbers that a JS number cannot hold keep their text', () => {
  for (const number of ['9007199254740993', '-9007199254740993', '0.10000000000000000001', '1e400', '12345678901234567890.5']) {
    const text = `{"id":${number},"list":[${number}],"s":"${number} \\" ${number}"}`;
    assert.equal(stringifyExact(parseExact(text)), text);
    assert.equal(stringifyExact(parseExact(number)), number);
    assert.equal(hasRoundedNumbers(text), true);
  }
});

test('other JSON behaves as with JSON.parse and JSON.stringify', () => {
  const text = '{"a":1.50,"b":1e2,"c":-1,"d":0.1,"e":1E+3,"__proto__":9007199254740991,"s":"9007199254740993"}';
  assert.deepEqual(parseExact(text), JSON.parse(text));
  assert.equal(stringifyExact(parseExact(text), 2), JSON.stringify(JSON.parse(text), null, 2));
  assert.equal(hasRoundedNumbers(text), false);
  assert.throws(() => parseExact('{"a":9007199254740993,}'), SyntaxError);
});

test('the sign of zero and long round integers keep their text, without a rounding warning', () => {
  const text = '[-0,-0.0,1000000000000000000000000,9007199254740992,-10000000000000000000]';
  assert.equal(stringifyExact(parseExact(text)), text);
  assert.equal(hasRoundedNumbers(text), false);
  assert.equal(compareJson(parseExact('-0'), parseExact('0')).stats.unchanged, 1);
});

test('strings with millions of escapes and deep nesting are read as by JSON.parse', () => {
  const escapes = `{"a":"${'\\n'.repeat(6_000_000)}","id":9007199254740993}`;
  assert.ok(stringifyExact(parseExact(escapes)) === escapes);
  const nested = '['.repeat(3500) + '9007199254740993' + ']'.repeat(3500);
  assert.ok(stringifyExact(parseExact(nested)) === nested);
});

test('large numbers are compared by their exact value', () => {
  const stats = (a: string, b: string) => compareJson(parseExact(a), parseExact(b)).stats;
  for (const [a, b] of [['9007199254740993', '9007199254740992'], ['9007199254740993', '9007199254740995'],
    ['0.10000000000000000001', '0.1'], ['9007199254740993', '"9007199254740993"'], ['1e400', '2e400']]) {
    assert.deepEqual(stats(`{"id":${a}}`, `{"id":${b}}`), { additions: 0, deletions: 0, modifications: 1, unchanged: 0 });
  }
  assert.equal(stats('{"id":9007199254740993}', '{"id":9007199254740993.0}').unchanged, 1);
  assert.equal(stats('9007199254740992', '9007199254740992.0').unchanged, 1);
  assert.equal(stats('{"id":9007199254740993}', '{"id":{}}').modifications, 1);
  assert.ok(parseExact('9007199254740993') instanceof ExactNumber);
});

test('Format & Fix escapes tabs and line breaks inside strings only', () => {
  const fixed = fixCommonJsonIssues('{\n\t"a\tb":\t"c\td\ne\\"\tf"\n}');
  assert.deepEqual(JSON.parse(fixed), { 'a\tb': 'c\td\ne"\tf' });
});
