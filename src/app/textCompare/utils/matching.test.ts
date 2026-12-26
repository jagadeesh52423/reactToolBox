import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { diffInlineTokens } from '../../../lib/tokenDiff';
import { LineDiffAlgorithm } from '../algorithms/LineDiffAlgorithm';
import { DiffType } from '../models/DiffModels';

const algorithm = new LineDiffAlgorithm();

test('aligns shifted repeated lines when both ends also changed', () => {
  const common = Array.from({ length: 3_000 }, (_, index) => `event ${index % 5}`).join('\n');
  const diff = algorithm.computeDiff(`old header\n${common}\nold footer`, `new header\ninsert\n${common}\nnew footer`);

  assert.equal(diff.left.filter(({ type }) => type === DiffType.UNCHANGED).length, 3_000);
  assert.equal(diff.right.filter(({ type }) => type === DiffType.CHANGED).length, 2);
  assert.deepEqual(diff.right.filter(({ type }) => type === DiffType.ADDED).map(({ text }) => text), ['insert']);
});

test('retains contained repeated lines across insertions beyond the edit budget', () => {
  const common = Array.from({ length: 10_000 }, (_, index) => `event ${index % 5}`).join('\n');
  const expanded = `${'insert\n'.repeat(512)}${common}\nappend`;
  const inserted = algorithm.computeDiff(common, expanded);
  const removed = algorithm.computeDiff(expanded, common);

  assert.equal(inserted.left.filter(({ type }) => type === DiffType.UNCHANGED).length, 10_000);
  assert.equal(inserted.right.filter(({ type }) => type === DiffType.ADDED).length, 513);
  assert.equal(removed.right.filter(({ type }) => type === DiffType.UNCHANGED).length, 10_000);
  assert.equal(removed.left.filter(({ type }) => type === DiffType.REMOVED).length, 513);
});

test('aligns repeated lines with edited edges across a large inserted block', () => {
  const common = Array.from({ length: 3_000 }, (_, index) => `event ${index % 5}`).join('\n');
  const original = `timeout=30\n${common}\nold footer`;
  const edited = `${'debug=true\n'.repeat(600)}timeout=45\n${common}\nnew footer`;
  const diff = algorithm.computeDiff(original, edited);

  assert.equal(diff.right.filter(({ type }) => type === DiffType.UNCHANGED).length, 3_000);
  assert.equal(diff.right.filter(({ type }) => type === DiffType.ADDED).length, 600);
  assert.equal(diff.right.find(({ text }) => text === 'timeout=45')?.type, DiffType.CHANGED);
});

test('keeps equal paired lines unchanged when repeated text exceeds the edit budget', () => {
  const original = Array.from({ length: 5_001 }, (_, index) => index === 0 ? 'old header' : `event ${index % 5}`);
  const edited = original.map((line, index) => index % 10 === 0 ? 'event 2' : line.toUpperCase());
  const diff = algorithm.computeDiff(original.join('\n'), edited.join('\n'), { ignoreCase: true });

  assert.equal(diff.left.filter(({ type }) => type === DiffType.UNCHANGED).length, 4_500);
  assert.equal(diff.right.filter(({ type }) => type === DiffType.CHANGED).length, 501);
});

test('keeps sparse changes distinct across a long inline sequence', () => {
  const common = 'abc'.repeat(5_000);
  const diff = diffInlineTokens(Array.from(`X${common}Y`), Array.from(`Z${common}W`));

  assert.deepEqual(diff, {
    left: [{ text: 'X', changed: true }, { text: common, changed: false }, { text: 'Y', changed: true }],
    right: [{ text: 'Z', changed: true }, { text: common, changed: false }, { text: 'W', changed: true }],
  });
});

test('pairs an edited line after a nearby insertion or deletion', () => {
  const original = 'header\ntimeout=30\nfooter';
  const edited = 'header\ndebug=true\ntimeout=45\nfooter';
  const inserted = algorithm.computeDiff(original, edited);
  const removed = algorithm.computeDiff(edited, original);

  assert.deepEqual(inserted.right.map(({ type }) => type), [
    DiffType.UNCHANGED, DiffType.ADDED, DiffType.CHANGED, DiffType.UNCHANGED,
  ]);
  assert.deepEqual(inserted.left.map(({ lineNumber }) => lineNumber), [1, 0, 2, 3]);
  assert.deepEqual(removed.left.map(({ type }) => type), [
    DiffType.UNCHANGED, DiffType.REMOVED, DiffType.CHANGED, DiffType.UNCHANGED,
  ]);
  assert.deepEqual(removed.right.map(({ lineNumber }) => lineNumber), [1, 0, 2, 3]);
});

test('compares CRLF, CR, and LF endings and preserves source whitespace', () => {
  const originals = ['  First name ', 'THEN\t', 'a b', ''];
  const edits = ['firstname', 'then', 'ab', ''];
  const left = '  First name \r\nTHEN\t\ra b\n';
  const diff = algorithm.computeDiff(left, edits.join('\n'), {
    ignoreCase: true,
    ignoreWhitespace: true,
  });
  const onlyEndings = algorithm.computeDiff(left, originals.join('\n'));

  assert.deepEqual(diff.left.map(({ text }) => text), originals);
  assert.deepEqual(diff.right.map(({ text }) => text), edits);
  assert.ok(diff.right.every(({ type }) => type === DiffType.UNCHANGED));
  assert.ok(onlyEndings.left.every(({ type }) => type === DiffType.UNCHANGED));
});
