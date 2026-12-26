import assert from 'node:assert/strict';
import { test } from 'node:test';
import { architectureModel } from './architecture';
import { labelFallback } from './labelFallback';
import { automaticSwimlanes } from './swimlanes';

test('escapes label punctuation without changing transitions or other diagram types', () => {
  assert.equal(labelFallback('sequenceDiagram\nA->>B: retry; try again\nB-->>A: done'),
    'sequenceDiagram\nA->>B: retry#59; try again\nB-->>A: done');
  assert.equal(labelFallback('stateDiagram-v2\nA: time: never\nA --> B: done'),
    'stateDiagram-v2\nA: time#58; never\nA --> B: done');
  const graph = 'flowchart LR\nA --> B; B --> C';
  assert.equal(labelFallback(graph), graph);
});

const database = {
  getSubGraphs: () => [{ title: 'Shop — web', nodes: ['A'] }, { title: 'API', nodes: ['B'] }],
  getVertices: () => ({
    A: { id: 'A', text: '<b>Review</b><br/>A & B', type: 'diamond', styles: ['fill:#f6e3dc'] },
    B: { id: 'B', text: '<script>bad()</script>', styles: ['stroke:url(bad)'] },
  }),
  getEdges: () => [{ start: 'A', end: 'B', type: 'arrow_point', text: 'Yes' }],
};

test('swimlanes preserve labels, decision shape and safe colors', () => {
  const svg = automaticSwimlanes(database, [])!;
  assert.match(svg, /<polygon/);
  assert.match(svg, /fill="#f6e3dc"/);
  assert.match(svg, />Review<\/text>/);
  assert.match(svg, /A &amp; B/);
  assert.match(svg, />Yes<\/text>/);
  assert.doesNotMatch(svg, /<script>|url\(bad\)/);
  assert.ok(svg.indexOf('Shop') < svg.indexOf('API'));
});

const serviceGraph = {
  getDirection: () => 'LR',
  getSubGraphs: () => [{ id: 'service', title: 'Orders', nodes: ['api', 'worker', 'cache', 'audit'] }],
  getVertices: () => Object.fromEntries(
    ['client', 'gateway', 'api', 'worker', 'cache', 'audit', 'db', 'cluster'].map(id => [id, { id }])
  ),
  getEdges: () => [
    { start: 'client', end: 'gateway', type: 'arrow_point' },
    { start: 'gateway', end: 'api', type: 'arrow_point', text: 'HTTP' },
    { start: 'service', end: 'db', type: 'arrow_point', text: 'SQL' },
    { start: 'service', end: 'cluster', type: 'arrow_point', stroke: 'dotted' },
  ],
};

test('architecture arranges client chains, entry points, paired cards and dependencies', () => {
  const model = architectureModel(serviceGraph);
  assert.deepEqual(model?.clients[0].map(e => e.start), ['client', 'gateway']);
  assert.deepEqual(model?.rows, [['api'], ['worker', 'cache'], ['audit']]);
  assert.deepEqual(model?.right.map(e => e.end), ['db']);
  assert.equal(model?.bottom?.end, 'cluster');
});

test('architecture falls back to Mermaid for internal edges, cycles and unrelated nodes', () => {
  for (const edge of [{ start: 'api', end: 'worker' }, { start: 'gateway', end: 'client' }]) {
    assert.equal(architectureModel({ ...serviceGraph, getEdges: () => [
      ...serviceGraph.getEdges(), { ...edge, type: 'arrow_point' },
    ] }), undefined);
  }
  assert.equal(architectureModel({ ...serviceGraph, getVertices: () => ({
    ...serviceGraph.getVertices(), extra: { id: 'extra' },
  }) }), undefined);
});
