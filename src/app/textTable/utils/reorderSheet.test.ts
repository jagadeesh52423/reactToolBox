import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reorderSheet } from './reorderSheet';
import { readSheet, writeSheet, type Sheet } from './tableConversion';

const options = { delimiter: ',' as const, separatorEveryRow: true, maxWidth: 0 };

test('moves rows by insertion in both directions and exports the resulting order', () => {
  const source = 'service,owner\nAPI,Checkout\nJobs,Platform\nSearch,Discovery\nGateway,Core';
  const sheet = readSheet(source, 'csv', ',');
  const movedDown = reorderSheet(sheet, 'row', 0, 3);
  assert.deepEqual(movedDown.rows.map(row => row[0]), ['Jobs', 'Search', 'Gateway', 'API']);
  const movedUp = reorderSheet(movedDown, 'row', 3, 1);
  assert.equal(writeSheet(movedUp, 'csv', options), 'service,owner\nJobs,Platform\nAPI,Checkout\nSearch,Discovery\nGateway,Core');
  assert.equal(writeSheet(sheet, 'csv', options), source);
  assert.equal(movedUp.headers, sheet.headers);
});

test('moves a column in every row and preserves types and absent fields in structured output', () => {
  const headers = Array.from({ length: 14 }, (_, index) => `column${index}`);
  const nested = { active: true };
  const sheet: Sheet = {
    headers,
    rows: [
      [nested, 2, undefined, null, false],
      ...Array.from({ length: 49 }, () => []),
      ['last', undefined, 23],
    ],
    shape: 'array',
  };
  const moved = reorderSheet(sheet, 'column', 0, 12);

  assert.deepEqual(moved.headers, [...headers.slice(1, 13), headers[0], headers[13]]);
  assert.equal(moved.rows[0][12], nested);
  assert.deepEqual(moved.rows[0].slice(0, 4), [2, undefined, null, false]);
  assert.equal(moved.rows[50][12], 'last');
  assert.equal(moved.rows[50][1], 23);
  const exported = JSON.parse(writeSheet(moved, 'json', options));
  assert.deepEqual(exported[0], { column1: 2, column3: null, column4: false, column0: nested });
  assert.deepEqual(Object.keys(exported[50]), ['column2', 'column0']);
  assert.equal(sheet.rows[0][0], nested);
  assert.equal(sheet.rows[50][0], 'last');
  assert.deepEqual(reorderSheet(moved, 'column', 12, 0).headers, headers);
});

test('leaves the original sheet intact when either index is invalid or unchanged', () => {
  const sheet = readSheet('id,owner\n10,API', 'csv', ',');
  for (const [from, to] of [[-1, 0], [0, -1], [0, 2], [2, 0], [0, 0], [0, 0.5], [NaN, 0]]) {
    assert.equal(reorderSheet(sheet, 'column', from, to), sheet);
    assert.equal(reorderSheet(sheet, 'row', from, to), sheet);
  }
});
