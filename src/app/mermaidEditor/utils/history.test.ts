import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyHistory, record, redo, undo } from './history';

test('undo and redo walk the same snapshots in both directions', () => {
  let history = record(record(emptyHistory<string>(), 'a', 'b'), 'b', 'c');
  const first = undo(history, 'c')!;
  assert.equal(first.present, 'b');
  const second = undo(first.history, first.present)!;
  assert.equal(second.present, 'a');
  assert.equal(undo(second.history, second.present), null);
  const again = redo(second.history, second.present)!;
  assert.equal(again.present, 'b');
  assert.equal(redo(again.history, again.present)!.present, 'c');

  history = record(first.history, 'b', 'd');
  assert.equal(redo(history, 'd'), null, 'a new change drops the redo steps');
  assert.equal(undo(history, 'd')!.present, 'b');
});

test('steps of one drag undo together, separate changes do not', () => {
  let history = record(emptyHistory<number>(), 1, 2, 'fill:A', 1000);
  history = record(history, 2, 3, 'fill:A', 1400);
  history = record(history, 3, 4, 'fill:A', 1800);
  assert.deepEqual(history.past, [1]);
  history = record(history, 4, 5, 'fill:A', 2400);
  history = record(history, 5, 6, 'fill:B', 2500);
  assert.deepEqual(history.past, [1, 4, 5]);
  history = record(record(history, 6, 7), 7, 8);
  assert.deepEqual(history.past, [1, 4, 5, 6, 7], 'untagged changes never join');
});

test('a change right after an undo is its own step', () => {
  const undone = undo(record(emptyHistory<number>(), 1, 2, 'fill:A', 0), 2)!;
  assert.deepEqual(record(undone.history, undone.present, 3, 'fill:A', 0).past, [1]);
});

test('old steps are dropped', () => {
  let history = emptyHistory<number>();
  for (let i = 0; i < 150; i++) history = record(history, i, i + 1);
  assert.equal(history.past.length, 100);
  assert.equal(history.past[0], 50);
});

test('a change that changes nothing adds no step and keeps redo', () => {
  const start = { code: 'a', gradients: [{ id: 'A' }] };
  const undone = undo(record(emptyHistory<typeof start>(), start, { ...start, code: 'b' }), { ...start, code: 'b' })!;
  const same = record(undone.history, undone.present, { code: 'a', gradients: [{ id: 'A' }] }, 'fill:A', 9);
  assert.equal(same, undone.history);
  assert.equal(redo(same, undone.present)!.present.code, 'b');
});
