import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { chooseDocumentLayout } from './documentLayout';
import { serializeDiagram } from './diagramExport';
import { documentProfile } from './documentProfile';

const { window } = new JSDOM('');
let mermaid: typeof import('mermaid').default;
before(async () => {
  Object.assign(globalThis, { window, document: window.document, XMLSerializer: window.XMLSerializer });
  // Supply text bounds only. Mermaid still parses, lays out and renders the graph.
  Object.assign(globalThis, { SVGElement: window.SVGElement, CSSStyleSheet: window.CSSStyleSheet });
  Object.assign(window.SVGElement.prototype, { getBBox: () => ({ x: 0, y: 0, width: 40, height: 16 }) });
  mermaid = (await import('mermaid')).default;
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
});

async function layout(source: string, auto = true) {
  return chooseDocumentLayout(source, auto, async input => {
    assert.equal(input, source);
    return (await mermaid.mermaidAPI.getDiagramFromText(input)).db;
  });
}

const service = `flowchart LR
subgraph S[Orders]
  A[API]
  B[Worker]
end
C[Client] --> G[Gateway]
G -->|HTTP| B
H[Hook] --> A
S -.-> D[(Database)]`;

function parseSvg(source: string) {
  const doc = new window.DOMParser().parseFromString(source, 'image/svg+xml');
  assert.equal(doc.querySelector('parsererror'), null);
  return doc.querySelector('svg')!;
}

test('real Mermaid edges land on their exact cards even when declaration and entry order differ', async () => {
  for (const source of [service, service.replace('Worker', 'Async worker').replace('HTTP', 'Submit job')]) {
    const result = await layout(source);
    assert.equal(result.name, 'Architecture');
    const svg = parseSvg(result.svg);
    assert.equal(svg.querySelectorAll('[marker-end]').length, 4);
    for (const label of ['API', source.includes('Async') ? 'Async worker' : 'Worker']) {
      const text = [...svg.querySelectorAll('text')].find(t => t.textContent === label)!;
      const card = text.previousElementSibling!;
      const edge = [...svg.querySelectorAll('path[marker-end]')].find(e => e.textContent?.endsWith('→ ' + label))!;
      const cy = Number(card.getAttribute('y')) + Number(card.getAttribute('height')) / 2;
      assert.ok(edge.getAttribute('d')?.endsWith(`L${card.getAttribute('x')} ${cy}`));
    }
    assert.ok(svg.querySelector('path[stroke-dasharray][marker-end]'));
  }
});

test('small structural edits choose native rendering instead of hiding endpoints', async () => {
  for (const [edit, reason] of [
    ['A --> B', /individual service/],
    ['Extra --> A', /share a destination/],
    ['subgraph T[Other]\nZ[Zed]\nend', /one service/],
    ['linkStyle 0 stroke:red', /styles/],
  ] as const) {
    const result = await layout(service + '\n' + edit);
    assert.equal(result.name, 'Native Mermaid');
    assert.match(result.reason, reason);
    assert.equal(result.svg, undefined);
  }
  assert.deepEqual(await layout(service, false), { name: 'Native Mermaid', reason: 'Selected manually.' });
});

test('simple services need no artificial outgoing dependency', async () => {
  const result = await layout(service.split('\nS -.->')[0]);
  assert.equal(result.name, 'Architecture');
  assert.equal(parseSvg(result.svg).querySelectorAll('[marker-end]').length, 3);
});

test('simple diagrams keep their layout until a change requires native semantics', async () => {
  for (const [source, name, edit] of [
    ['stateDiagram-v2\n[*] --> A\nA --> B', 'State', '\nB --> C'],
    ['sequenceDiagram\nparticipant A\nparticipant B\nA->>B: Go', 'Sequence', '\nloop Retry\nB-->>A: Again\nend'],
    ['sequenceDiagram\nparticipant A\nparticipant B\nA->>B: Go', 'Sequence', '; B-->>A: More'],
    ['erDiagram\nA {\n int id PK\n}\nB {\n int a FK\n}\nA ||--o{ B : owns', 'Schema', '\nB ||--o{ C : has'],
    ['flowchart TB\nsubgraph First\nA\nend\nsubgraph Second\nB\nend\nA --> B', 'Swimlanes', '\nB --> A'],
  ]) {
    assert.equal((await layout(source)).name, name);
    const result = await layout(source + edit);
    assert.equal(result.name, 'Native Mermaid');
    assert.ok(result.reason);
  }
});

function exportSvg(preview: SVGSVGElement) {
  // JSDOM lacks the SVGAnimatedRect API provided by browsers.
  const [x, y, width, height] = preview.getAttribute('viewBox')!.split(' ').map(Number);
  Object.defineProperty(preview, 'viewBox', { value: { baseVal: { x, y, width, height } } });
  return parseSvg(serializeDiagram(preview, documentProfile.paper).source);
}

test('export preserves the preview geometry, labels and markers without mutating it', async () => {
  const result = await layout(service);
  assert.equal(result.name, 'Architecture');
  const preview = parseSvg(result.svg);
  const original = preview.outerHTML;
  const exported = exportSvg(preview);
  assert.equal(preview.outerHTML, original);
  assert.equal(exported.firstElementChild?.getAttribute('fill'), documentProfile.paper);
  exported.firstElementChild?.remove();
  assert.equal(exported.outerHTML, original);
});

test('manual native selection bypasses all custom layout probes', async () => {
  for (const source of [service, 'stateDiagram-v2\n[*] --> A\nA --> B']) {
    const result = await chooseDocumentLayout(source, false, async () => assert.fail('Unexpected probe'));
    assert.equal(result.name, 'Native Mermaid');
    assert.equal(result.reason, 'Selected manually.');
  }
});

test('native Mermaid retains the new internal edge and both original entry targets', async () => {
  const source = service + '\nA -->|dispatch| B';
  assert.equal((await layout(source)).name, 'Native Mermaid');
  const { svg } = await mermaid.render('fallbackPreview', source);
  const preview = parseSvg(svg);
  for (const [start, end] of [['A', 'B'], ['G', 'B'], ['H', 'A'], ['C', 'G'], ['S', 'D']]) {
    assert.equal(preview.querySelectorAll(`.flowchart-link.LS-${start}.LE-${end}`).length, 1);
  }
  assert.match(preview.textContent!, /dispatch/);
});

test('outbound dependencies keep their component source in native preview and export', async () => {
  for (const mixed of [false, true]) {
    const source = service.replace('S -.-> D', 'B -.-> D') + '\nA -->|publish| Events' +
      (mixed ? '\nS --> Metrics' : '');
    const result = await layout(source);
    assert.equal(result.name, 'Native Mermaid');
    assert.match(result.reason, /individual service components/);
    const { svg } = await mermaid.render(mixed ? 'mixedOutputs' : 'componentOutputs', source);
    const preview = parseSvg(svg);
    for (const diagram of [preview, exportSvg(preview)]) {
      const outputs = [...diagram.querySelectorAll('.flowchart-link')];
      assert.equal(outputs.length, mixed ? 6 : 5);
      assert.equal(diagram.querySelectorAll('.LS-B.LE-D.edge-pattern-dotted').length, 1);
      assert.equal(diagram.querySelectorAll('.LS-A.LE-Events').length, 1);
      assert.equal(diagram.querySelectorAll('.LS-S.LE-Metrics').length, Number(mixed));
      assert.equal(diagram.querySelectorAll('.LS-S.LE-D, .LS-S.LE-Events').length, 0);
      assert.match(diagram.textContent!, /publish/);
    }
  }
});
