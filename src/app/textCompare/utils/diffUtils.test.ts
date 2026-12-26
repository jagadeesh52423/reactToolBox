import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { computeInlineDiff } from '../../jsonCompare/utils/inlineDiff';
import { DiffResultDisplay } from '../components/DiffResultDisplay';
import { CompareMode, DiffType } from '../models/DiffModels';
import { TextCompareService } from '../services/TextCompareService';
import { computeDiff, computeWordDiff } from './diffUtils';

const service = new TextCompareService();

test('aligns multi-line inserts and deletes around distant unchanged lines', () => {
  const left = 'top\nfirst removal\nsecond removal\nmiddle\nend';
  const right = 'top\nmiddle\nfirst addition\nsecond addition\nend';
  const result = computeDiff(left, right);
  assert.deepEqual(result.left.map(({ type }) => type), [
    DiffType.UNCHANGED, DiffType.REMOVED, DiffType.REMOVED, DiffType.UNCHANGED,
    DiffType.PLACEHOLDER, DiffType.PLACEHOLDER, DiffType.UNCHANGED,
  ]);
  assert.deepEqual(result.right.map(({ lineNumber }) => lineNumber), [1, 0, 0, 2, 3, 4, 5]);
});

test('compares options against normalized keys while retaining the original text', () => {
  const result = service.compareTexts(' One \n  TWO', 'one\ntwo ', {
    ignoreCase: true,
    ignoreWhitespace: true,
  });
  assert.deepEqual(result.left.map(({ text }) => text), [' One ', '  TWO']);
  assert.deepEqual(result.right.map(({ text }) => text), ['one', 'two ']);
  assert.equal(service.calculateStatistics(result).similarity, 100);
});

test('counts all lines as added when the original is empty', () => {
  const result = computeDiff('', 'first\nsecond');
  assert.deepEqual(service.calculateStatistics(result).changes, {
    added: 2, removed: 0, modified: 0, unchanged: 0,
  });
});

test('keeps repeated aligned lines unchanged inside a large unanchored gap', () => {
  const original = 'START\n' + 'repeat\n'.repeat(990) + 'END';
  const result = computeDiff(original, original.toLowerCase());
  assert.deepEqual(service.calculateStatistics(result).changes, {
    added: 0, removed: 0, modified: 2, unchanged: 990,
  });
});

test('uses ordered anchors to keep large inserted blocks aligned', () => {
  const shared = Array.from({ length: 2_000 }, (_, index) => `line ${index}`).join('\n');
  const result = computeDiff(`old start\n${shared}\nold end`, `new start\ninsert one\ninsert two\n${shared}\nnew end`);
  assert.deepEqual(service.calculateStatistics(result).changes, {
    added: 2, removed: 0, modified: 2, unchanged: 2_000,
  });
  const pairedIndex = result.left.findIndex(({ text }) => text === 'line 1400');
  assert.equal(result.right[pairedIndex].text, 'line 1400');
});

test('coalesces word tokens and preserves complete Unicode characters', () => {
  const word = computeWordDiff('one two cat.', 'one two dog.');
  assert.deepEqual(word.left, [
    { text: 'one two ', type: 'unchanged' },
    { text: 'cat', type: 'changed' },
    { text: '.', type: 'unchanged' },
  ]);
  const char = service.compareChars('a🐱b', 'a🐶b');
  assert.deepEqual(char.left, [
    { text: 'a', type: 'unchanged' },
    { text: '🐱', type: 'changed' },
    { text: 'b', type: 'unchanged' },
  ]);
});

test('bounds inline diff for large unrelated middles and retains common edges', () => {
  const prefix = 'same prefix ';
  const suffix = ' same suffix';
  const leftMiddle = '!'.repeat(50_000);
  const rightMiddle = '?'.repeat(50_000);
  const result = computeInlineDiff(prefix + leftMiddle + suffix, prefix + rightMiddle + suffix);
  assert.deepEqual(result.left, [
    { text: prefix, changed: false },
    { text: leftMiddle, changed: true },
    { text: suffix, changed: false },
  ]);
  assert.equal(result.right.map(({ text }) => text).join(''), prefix + rightMiddle + suffix);
});

test('renders only the first page and computes each changed row inline once', () => {
  const left = Array.from({ length: 250 }, (_, index) => `old line ${index}`).join('\n');
  const right = Array.from({ length: 250 }, (_, index) => `new line ${index}`).join('\n');
  let inlineComparisons = 0;
  class CountingService extends TextCompareService {
    override compareWords(leftLine: string, rightLine: string) {
      inlineComparisons++;
      return super.compareWords(leftLine, rightLine);
    }
  }
  const html = renderToStaticMarkup(createElement(DiffResultDisplay, {
    diffResult: computeDiff(left, right),
    compareService: new CountingService(),
    compareMode: CompareMode.WORD,
  }));
  assert.match(html, /Rows 1–100 of 250/);
  assert.match(html, /Next page/);
  assert.equal(inlineComparisons, 100);
});
