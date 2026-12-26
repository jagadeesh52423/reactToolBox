import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { WordDiff } from '../models/DiffModels';
import { TextCompareService } from '../services/TextCompareService';

const service = new TextCompareService();
const sourceText = (segments: WordDiff[]) => segments.map(({ text }) => text).join('');
const highlights = (segments: WordDiff[]) => segments.filter(({ type }) => type === 'changed').map(({ text }) => text);

test('smart highlights a one-letter insertion and a word replacement on the same line', () => {
  const left = 'The color is gray.';
  const right = 'The colour is black.';
  const result = service.compareSmart(left, right);
  assert.deepEqual(highlights(result.left), ['gray']);
  assert.deepEqual(highlights(result.right), ['u', 'black']);
  assert.equal(sourceText(result.left), left);
  assert.equal(sourceText(result.right), right);
  assert.deepEqual(highlights(service.compareWords(left, right).right), ['colour', 'black']);
});

test('inline options keep ignored spacing and casing unmarked while retaining original slices', () => {
  const left = 'AL\tPH A old  TRAILER';
  const right = 'alpha NEW\ttrailer';
  const options = { ignoreWhitespace: true, ignoreCase: true };
  for (const compare of ['compareSmart', 'compareWords', 'compareChars'] as const) {
    const result = service[compare](left, right, options);
    assert.deepEqual(highlights(result.left), ['old']);
    assert.deepEqual(highlights(result.right), ['NEW']);
    assert.equal(sourceText(result.left), left);
    assert.equal(sourceText(result.right), right);
  }
});

test('ignores a shifted word boundary beside an unrelated replacement', () => {
  const left = 'TIM EOUT enabled';
  const right = 'TIME OUT off';
  for (const compare of ['compareSmart', 'compareWords'] as const) {
    const result = service[compare](left, right, { ignoreWhitespace: true });
    assert.deepEqual(highlights(result.left), ['enabled']);
    assert.deepEqual(highlights(result.right), ['off']);
    const shifted = service[compare]('T IM EOUT enabled', 'TIM EO UT off', { ignoreWhitespace: true });
    assert.deepEqual(highlights(shifted.left), ['enabled']);
    assert.deepEqual(highlights(shifted.right), ['off']);
  }
});

test('keeps emoji sequences and combining marks intact, including when case is ignored', () => {
  const result = service.compareChars('ΟΣ: 👩🏾‍🔧 a\u0301', 'ος: 👩🏼‍🔧 a\u0300', { ignoreCase: true });
  assert.deepEqual(highlights(result.left), ['👩🏾‍🔧', 'a\u0301']);
  assert.deepEqual(highlights(result.right), ['👩🏼‍🔧', 'a\u0300']);
  assert.deepEqual(highlights(service.compareSmart('👨‍👩‍👦!', '👨‍👩‍👧!').left), ['👨‍👩‍👦']);
});

test('retains both long common edges around a grapheme edit', () => {
  const prefix = 'x'.repeat(25_000);
  const suffix = 'z'.repeat(25_000);
  const result = service.compareSmart(`${prefix}x\u0301${suffix}`, `${prefix}x\u0300${suffix}`);
  assert.deepEqual(result.left, [
    { text: prefix, type: 'unchanged' },
    { text: 'x\u0301', type: 'changed' },
    { text: suffix, type: 'unchanged' },
  ]);
  assert.deepEqual(highlights(result.right), ['x\u0300']);
});

test('limits fragmented inline highlights equally in both panes', () => {
  const left = 'common ' + '?a'.repeat(120);
  const right = 'common ' + '!a'.repeat(120);
  const result = service.compareChars(left, right);
  assert.deepEqual(result.left, [
    { text: 'common ', type: 'unchanged' },
    { text: left.slice(7, -1), type: 'changed' },
    { text: 'a', type: 'unchanged' },
  ]);
  assert.deepEqual(highlights(result.right), [right.slice(7, -1)]);
  assert.equal(sourceText(result.right), right);
});

test('reports a changed result below 100 percent even when it would round up', () => {
  const shared = 'same\n'.repeat(2_500);
  const result = service.compareTexts(shared + 'before', shared + 'after');
  assert.equal(service.calculateStatistics(result).similarity, 99.9);
  assert.equal(service.calculateStatistics(service.compareTexts(shared, shared)).similarity, 100);
});
