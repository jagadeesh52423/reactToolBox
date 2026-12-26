import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { automaticSwimlanes } from './swimlanes';

const { window } = new JSDOM('');
let mermaid: typeof import('mermaid').default;
before(async () => {
  Object.assign(globalThis, { window, document: window.document });
  mermaid = (await import('mermaid')).default;
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
});

const parse = async (source: string) => (await mermaid.mermaidAPI.getDiagramFromText(source)).db;

// Lane titles, and each step box with the lane it sits in.
function read(svg: string) {
  const doc = new window.DOMParser().parseFromString(svg, 'image/svg+xml');
  assert.equal(doc.querySelector('parsererror'), null);
  const rows = [...doc.querySelectorAll('rect[stroke="#c4c6ca"]')].map(rect =>
    ({ top: Number(rect.getAttribute('y')), title: rect.nextElementSibling! }));
  const steps = Object.fromEntries([...doc.querySelectorAll('g[transform]')].map(g => {
    const y = Number(g.getAttribute('transform')!.match(/[\d.]+/g)![1]);
    return [g.querySelector('text')!.textContent!, rows.filter(row => row.top < y).at(-1)!.title.textContent];
  }));
  return { rows, steps, arrows: doc.querySelectorAll('path[marker-end]').length };
}

test('flat subgraphs become one lane each', async () => {
  const db = await parse('flowchart TB\nsubgraph S1\nA\nend\nsubgraph S2\nB\nend\nA --> B');
  const { steps, rows, arrows } = read(automaticSwimlanes(db, [])!);
  assert.deepEqual(steps, { A: 'S1', B: 'S2' });
  assert.equal(rows.length, 2);
  assert.equal(arrows, 1);
});

test('Documentation leaves loose and nested steps to native Mermaid', async () => {
  for (const source of [
    'flowchart TB\nsubgraph S1\nA\nend\nsubgraph S2\nB\nend\nA --> B --> Loose',
    'flowchart TB\nsubgraph O\nsubgraph I\nA\nend\nend\nsubgraph S\nB\nend\nA --> B',
    // An arrow gives the inner subgraph a vertex, which must not be drawn as a step.
    'flowchart TB\nsubgraph O\nsubgraph I\nA\nend\nend\nsubgraph S\nB\nend\nA --> B --> I',
    'flowchart TB\nsubgraph O\nI\nend\nsubgraph I\nA\nend\nsubgraph S\nB\nend\nA --> B',
  ]) assert.equal(automaticSwimlanes(await parse(source), []), undefined);
});

test('Documentation leaves arrows, shapes and ids it cannot draw to native Mermaid', async () => {
  for (const edit of ['A --> S2', 'S1 --> B', 'A --- B', 'B --> A', 'constructor --> A']) {
    const db = await parse('flowchart TB\nsubgraph S1\nA\nend\nsubgraph S2\nB\nend\nA --> B\n' + edit);
    assert.equal(automaticSwimlanes(db, []), undefined, edit);
  }
  for (const source of [
    'subgraph A\nB\nend\nsubgraph B\nA\nend\nC --> D',
    'subgraph A\nB\nend\nA[Pay now]\nB --> C',
    'subgraph S\nA\ntoString\nend\nsubgraph T\nB\nend',
    'subgraph S\nA[(Store)]\nend\nsubgraph T\nB\nend\nA --> B',
    'subgraph S\nA --> B\nend',
  ]) assert.equal(automaticSwimlanes(await parse('flowchart TB\n' + source), []), undefined, source);
});

test('a step may share the id of the subgraph that holds it', async () => {
  const db = await parse('flowchart TB\nsubgraph Pay\nPay --> Done\nend\nsubgraph S\nB\nend\nDone --> B');
  const { steps, rows, arrows } = read(automaticSwimlanes(db, [])!);
  assert.deepEqual(steps, { Pay: 'Pay', Done: 'Pay', B: 'S' });
  assert.equal(rows.length, 2);
  assert.equal(arrows, 2);
});

test('subgraphs with the same id keep their own steps', async () => {
  const { steps, rows } = read(automaticSwimlanes(await parse(
    'flowchart TB\nsubgraph S[First]\nA\nend\nsubgraph S[Second]\nB\nend\nA --> B'), [])!);
  assert.deepEqual(steps, { A: 'First', B: 'Second' });
  assert.equal(rows.length, 2);
});
