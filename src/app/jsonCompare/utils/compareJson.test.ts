import assert from 'node:assert/strict';
import test from 'node:test';
import { compareJson } from './compareJson';

test('root changes agree across the tree, table and totals', () => {
  for (const [a, b] of [[[], {}], [null, {}], [1, '1']]) {
    const result = compareJson(a, b);
    assert.equal(result.tree.type, 'changed');
    assert.equal(result.tree.hasChanges, true);
    assert.equal(result.stats.modifications, 1);
    assert.deepEqual(result.differences.map(d => d.path), ['$']);
  }
});

test('nested changes count own properties and preserve special keys', () => {
  const left = { nested: [1, 2], constructor: 5 };
  const right = JSON.parse('{"nested":[1,3],"__proto__":true,"nested.1":4}');
  const result = compareJson(left, right);
  assert.deepEqual(result.stats, { additions: 2, deletions: 1, modifications: 1, unchanged: 1 });
  assert.equal(result.tree.children?.['__proto__'].type, 'added');
  assert.deepEqual(result.differences.map(d => d.path), ['nested.1', 'constructor', '__proto__', '["nested.1"]']);
  assert.equal(compareJson(right, right).tree.hasChanges, false);
});
