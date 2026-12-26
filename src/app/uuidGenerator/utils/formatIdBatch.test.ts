import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatIdBatch } from './formatIdBatch';

const ids = ['a-b', 'X_y'];

test('preserves ID spelling and order with one ID per line by default', () => {
  assert.deepEqual(formatIdBatch(ids, 'lines'), {
    text: 'a-b\nX_y',
    filename: 'generated-ids.txt',
    mimeType: 'text/plain',
  });
});

test('formats one CSV record with the correct download type', () => {
  assert.deepEqual(formatIdBatch(ids, 'comma'), {
    text: 'a-b,X_y',
    filename: 'generated-ids.csv',
    mimeType: 'text/csv',
  });
});

test('emits an ordered JSON string array with the correct download type', () => {
  const batch = formatIdBatch(ids, 'json');
  assert.deepEqual(JSON.parse(batch.text), ids);
  assert.equal(batch.filename, 'generated-ids.json');
  assert.equal(batch.mimeType, 'application/json');
});
