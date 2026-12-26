import assert from 'node:assert/strict';
import test from 'node:test';
import { colorsIn, diagramItems, itemAt, nodeIdFromDomId, select, toHex } from './selection';

// Just enough DOM: the functions under test only query, read attributes and measure paths.
function element(tagName: string, attributes: Record<string, string> = {}, queries: Record<string, unknown[]> = {}) {
  const self = {
    tagName,
    getAttribute: (name: string) => attributes[name] ?? null,
    querySelectorAll: (selector: string) => queries[selector] ?? [],
    querySelector: (selector: string) => queries[selector]?.[0] ?? null,
    contains: (other: unknown) => other === self,
    id: attributes.id,
  };
  return self;
}

/** A horizontal line from (0, y) to (100, y), drawn at twice its size. */
const line = (y: number, attributes: Record<string, string> = {}) => Object.assign(element('path', attributes), {
  getScreenCTM: () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }),
  getTotalLength: () => 100,
  getPointAtLength: (at: number) => ({ x: at, y }),
});

const svgOf = (queries: Record<string, unknown[]>) => element('svg', {}, queries) as unknown as SVGSVGElement;

test('node ids are read exactly, so api is not api-gw', () => {
  assert.equal(nodeIdFromDomId('flowchart-api-0'), 'api');
  assert.equal(nodeIdFromDomId('flowchart-api-gw-12'), 'api-gw');
  assert.equal(nodeIdFromDomId('flowchart-1a-2-3'), '1a-2');
  assert.equal(nodeIdFromDomId('mermaid-4'), null);
});

test('clicks in a Mermaid SVG find the node, the label, or the nearest thin edge', () => {
  const api = element('g', { id: 'flowchart-api-0', 'data-node': 'true' });
  const gateway = element('g', { id: 'flowchart-api-gw-1' });
  const label = element('g');
  const first = line(10, { id: 'L-api-api-gw-0' });
  const second = line(40, { id: 'L-api-gw-api-0' });
  const parent = element('g', {}, { ':scope > .edgeLabels > .edgeLabel': [label] });
  const group = Object.assign(element('g', {}, { ':scope > path': [first, second] }), { parentElement: parent });
  const items = diagramItems(svgOf({ '.node': [api, gateway], '.edgePaths': [group] }), [
    { from: 'api', to: 'api-gw' }, { from: 'api-gw', to: 'api' },
  ] as never);
  const at = (target: unknown, x: number, y: number) => itemAt(items, target as Node, x, y);

  assert.deepEqual(at(gateway, 0, 0), { type: 'node', id: 'api-gw' });
  assert.deepEqual(at(label, 0, 0), { type: 'edge', id: '0' });
  assert.deepEqual(at(element('svg'), 150, 27), { type: 'edge', id: '0' }, '7px below the first line');
  assert.deepEqual(at(element('svg'), 150, 76), { type: 'edge', id: '1' });
  assert.equal(at(element('svg'), 150, 50), null, 'between the lines is empty canvas');
});

test('a click selects one item, shift adds and removes, empty canvas clears', () => {
  const a = { type: 'node', id: 'A' } as const;
  const b = { type: 'node', id: 'B' } as const;
  const one = select({ type: 'node', ids: [] }, a, false);
  assert.deepEqual(one.ids, ['A']);
  assert.deepEqual(select(one, b, false).ids, ['B']);
  const two = select(one, b, true);
  assert.deepEqual(two.ids, ['A', 'B']);
  assert.deepEqual(select(two, a, true).ids, ['B']);
  assert.deepEqual(select(two, { type: 'edge', id: '0' }, true), { type: 'edge', ids: ['0'] });
  assert.deepEqual(select(two, null, false).ids, []);
  assert.equal(select(two, null, true), two);
});

test('computed colours become the hex a colour input needs', () => {
  assert.equal(toHex('rgb(248, 113, 113)'), '#f87171');
  assert.equal(toHex('rgba(0, 0, 0, 0)'), '');
  assert.equal(toHex('#ABC'), '#aabbcc');
  assert.equal(toHex('none'), '');
  assert.deepEqual(colorsIn('linear-gradient(to right, rgb(96, 165, 250) 0%, #a78bfa 100%)'), ['#60a5fa', '#a78bfa']);
});
