import assert from 'node:assert/strict';
import test from 'node:test';
import { exportName } from './diagramExport';

test('files are named after the title, wherever the diagram type puts it', () => {
  assert.equal(exportName('---\ntitle: "Order flow: 2024/25"\nconfig:\n  theme: dark\n---\nflowchart TD\nA --> B'), 'Order-flow-2024-25');
  assert.equal(exportName('gantt\n    title Project Schedule\n    dateFormat YYYY-MM-DD'), 'Project-Schedule');
  assert.equal(exportName('pie showData title Pets\n "a": 1'), 'Pets');
  assert.equal(exportName('%% note\nsequenceDiagram\n title: Login\n A->>B: hi'), 'Login');
  assert.equal(exportName('flowchart TD\n accTitle: Überblick\n A --> B'), 'Überblick');
});

test('without a title, or with an unusable one, the name is diagram', () => {
  assert.equal(exportName('graph TD\n A --> B'), 'diagram');
  assert.equal(exportName('erDiagram\n books {\n title string\n }'), 'diagram', 'a column called title is not the title');
  assert.equal(exportName('---\ntitle: "../.."\n---\ngraph TD\nA'), 'diagram');
  assert.equal(exportName(''), 'diagram');
  assert.equal(exportName(`gantt\n title ${'x'.repeat(300)}`).length, 80);
});
