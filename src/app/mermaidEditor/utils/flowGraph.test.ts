import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { readFlowGraph } from './flowGraph';
import { relabelEdge } from './edgeLabel';
import { edgeElements, styleElkEdges } from './edgeElements';
import { automaticSwimlanes } from './swimlanes';

const { window } = new JSDOM('');
let mermaid: typeof import('mermaid').default;
before(async () => {
  Object.assign(globalThis, { window, document: window.document });
  mermaid = (await import('mermaid')).default;
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
});

const parse = (source: string) => readFlowGraph(mermaid, source);

const texts = (doc: Document) => [...doc.querySelectorAll('text')].map(t => t.textContent);

test('every node and edge of valid flowcharts is listed', async () => {
  const cases: [string, number, number][] = [
    ['graph TD\nA --> B & C', 3, 2],
    ['graph TD\nA[One]:::hot --> B', 2, 1],
    ['graph TD\napi-gw[Gateway] --> B', 2, 1],
    ['graph TD\nA ---> B', 2, 1],
    ['graph TD\nA -. maybe .-> B', 2, 1],
    ['graph TD\n1a --> 2b', 2, 1],
    ['graph TD\nA -->|one| B\nA -->|two| B', 2, 2],
    ['---\ntitle: T\n---\nflowchart LR\n%% note\nA --> B --> C; C --> A', 3, 3],
    ['graph TD\nsubgraph E[Empty group]\nend\nA --> E', 2, 1],
    ['graph TD;', 0, 0],
  ];
  for (const [source, nodes, edges] of cases) {
    const graph = (await parse(source))!;
    assert.equal(graph.nodes.length, nodes, source);
    assert.equal(graph.edges.length, edges, source);
  }
});

test('a __proto__ node does not leak', async () => {
  for (const source of ['graph TD\n__proto__[x] --> B', 'graph TD\n__proto__[x] --> B\nstyle __proto__ fill:red']) {
    await parse(source).catch(() => null);
    assert.equal('text' in {}, false);
  }
});

test('labels are read as text and line breaks', async () => {
  const graph = (await parse(`graph TD
subgraph S[Orders]
  A["say #quot;hi#quot; <b>x</b><br/>y"] -->|"a #amp; #9829;"| B["#constructor;"]
end`))!;
  assert.equal(graph.nodes[0].label, 'say "hi" x\ny');
  assert.equal(graph.nodes[1].label, '&constructor;');
  assert.equal(graph.edges[0].label, 'a & ♥');
  assert.equal(graph.subgraphs[0].label, 'Orders');

  const invalid = ['#0;', '#1;', '#31;', '#55296;', '#57343;', '#65534;', '#65535;', '#1114112;'];
  const label = 'x' + invalid.join('') + '#32;#55295;#57344;#65533;#65536;';
  const source = `flowchart TB\nsubgraph S["${label}"]\nA["${label}"]\nend\nsubgraph T\nB\nend\nA -->|"${label}"| B`;
  const shown = 'x' + invalid.map(entity => '&' + entity).join('') + ' \uD7FF\uE000\uFFFD\u{10000}';
  const swimlanes = automaticSwimlanes((await mermaid.mermaidAPI.getDiagramFromText(source)).db, [])!;
  const parsed = new window.DOMParser().parseFromString(swimlanes, 'image/svg+xml');
  assert.equal(texts(parsed).filter(text => text === shown).length, 3);
  assert.doesNotThrow(() => encodeURIComponent(swimlanes));
});

test("invalid code gives Mermaid's error and other diagrams are refused", async () => {
  await assert.rejects(parse('graph TD\nA --> B\nB -->'), /Parse error/);
  assert.equal(await parse('sequenceDiagram\nA->>B: x'), null);
});

test('edges are numbered in declaration order, as linkStyle counts them', async () => {
  const graph = (await parse('graph TD\nA --> B[Two] --> C\nC --> D'))!;
  assert.deepEqual(graph.edges.map(e => e.from + e.to), ['AB', 'BC', 'CD']);
});

test('relabelling an edge changes only its arrow', async () => {
  const code = `graph TD
    A([Start]) --> B[a --> b]
    B --> C{Response OK?} -->|Yes| D[Process data]
    %% D --> E
    C -- No --> E
    E -. retry .-> B & C
    E == big ==> A`;
  const cases: [number, string, string, string][] = [
    [0, 'go', 'A([Start]) --> B[a --> b]', 'A([Start]) -->|go| B[a --> b]'],
    [1, 'ask', 'B --> C{', 'B -->|ask| C{'],
    [2, 'Sure', '-->|Yes|', '-->|Sure|'],
    [2, '', '-->|Yes| D', '--> D'],
    [3, 'Nope (never)', 'C -- No --> E', 'C -->|"Nope (never)"| E'],
    [5, 'again', 'E -. retry .-> B & C', 'E -.->|again| B & C'],
    [6, 'a|"b"', 'E == big ==> A', 'E ==>|"a#124;#quot;b#quot;"| A'],
  ];
  assert.equal(await relabelEdge('graph TD\nA -->|"x|y"| B', 0, 'z', parse), 'graph TD\nA -->|z| B');
  for (const arrow of ['-- "x --> y" -->', '-->|"x --> y"|', '-- two\nlines -->', '-->|two\nlines|', '-->|"two\nlines"|']) {
    assert.equal(await relabelEdge(`graph TD\nA ${arrow} B`, 0, 'go', parse), 'graph TD\nA -->|go| B');
    assert.equal(await relabelEdge(`graph TD\nA ${arrow} B`, 0, '', parse), 'graph TD\nA --> B');
  }
  for (const [index, label, from, to] of cases) {
    assert.equal(await relabelEdge(code, index, label, parse), code.replace(from, to), `${index} ${label}`);
  }
  assert.equal(await relabelEdge(code, 0, '', parse), code);
  assert.equal(await relabelEdge(code, 99, 'x', parse), null);
  const broken = 'graph TD\nA -->|a<br/>b| B';
  assert.equal(await relabelEdge(broken, 0, 'a<br/>b', parse), broken);
  assert.equal(await relabelEdge(broken, 0, 'a<br/>c', parse), 'graph TD\nA -->|"a<br/>c"| B');
});

test('relabelling in a long diagram does not parse it once per arrow', async () => {
  const code = 'graph TD\n' + Array.from({ length: 60 }, (_, i) => `N${i} -->|l${i}| N${i + 1}`).join('\n');
  let parses = 0;
  const counted = (source: string) => (parses++, parse(source));
  assert.equal(await relabelEdge(code, 50, 'new', counted), code.replace('|l50|', '|new|'));
  assert.ok(parses < 10, `${parses} parses`);
});

test("Standard mode finds edge n's path and label although subgraphs change the DOM order", async () => {
  // Mermaid draws a subgraph's own edges in a nested group, ahead of or behind the rest.
  const doc = new window.DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">
    <g><g class="edgePaths"><path id="L-B-C-0"/><path id="L-A-B-1"/></g><g class="edgeLabels"><g class="edgeLabel">bc</g><g class="edgeLabel">second</g></g></g>
    <g><g class="edgePaths"><path id="L-A-B-0"/></g><g class="edgeLabels"><g class="edgeLabel">first</g></g></g>
  </svg>`, 'image/svg+xml');
  const { edges } = (await parse('graph TD\nA --> B\nB --> C\nA --> B'))!;
  assert.deepEqual(edgeElements(doc.documentElement as unknown as SVGSVGElement, edges).map(e => e?.label?.textContent),
    ['first', 'bc', 'second']);
});

test('ELK draws lines without ids or linkStyle colours; both are matched by order', async () => {
  const doc = new window.DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg"><g class="edges edgePath">
    <path/><g class="edgeLabel">one</g><path/><g class="edgeLabel">two</g>
  </g></svg>`, 'image/svg+xml');
  const svg = doc.documentElement as unknown as SVGSVGElement;
  const { edges } = (await parse('flowchart-elk TD\nA -->|one| B\nA -->|two| B\nlinkStyle 1 stroke:#ff0000,stroke-width:4px'))!;
  assert.deepEqual(edgeElements(svg, edges).map(e => e?.label?.textContent), ['one', 'two']);
  styleElkEdges(svg, edges);
  assert.deepEqual([...svg.querySelectorAll('path')].map(path => path.getAttribute('style')), [null, 'stroke: #ff0000; stroke-width: 4px;']);
});

// Deterministic random acyclic flows.
function random(seed: number) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

test('swimlane arrows never cross another step', () => {
  const next = random(7);
  const examples = [{ rows: [0, 1, 0], edges: [[0, 1], [1, 2]] }];
  for (let run = 0; run < 3000; run++) {
    const rows = Array.from({ length: 2 + Math.floor(next() * 6) }, () => Math.floor(next() * 3));
    const edges = rows.flatMap((_, b) => rows.slice(0, b).flatMap((__, a) => next() < 0.3 ? [[a, b]] : []));
    examples.push({ rows, edges });
  }
  for (const { rows, edges } of examples) {
    const svg = automaticSwimlanes({
      getSubGraphs: () => [0, 1, 2].map(lane => ({ title: 'L' + lane, nodes: rows.flatMap((row, i) => row === lane ? ['n' + i] : []) })),
      getVertices: () => Object.fromEntries(rows.map((_, i) => ['n' + i, { id: 'n' + i }])),
      getEdges: () => edges.map(([a, b]) => ({ start: 'n' + a, end: 'n' + b, type: 'arrow_point' })),
    }, [])!;
    const doc = new window.DOMParser().parseFromString(svg, 'image/svg+xml');
    const boxes = [...doc.querySelectorAll('g[transform] rect')].map(rect => {
      const [x, y] = rect.parentElement!.parentElement!.getAttribute('transform')!.match(/[\d.]+/g)!.map(Number);
      return { x, y, w: -2 * Number(rect.getAttribute('x')), h: Number(rect.getAttribute('height')) };
    });
    assert.equal(boxes.length, rows.length);
    for (const path of doc.querySelectorAll('path[marker-end]')) {
      let x = 0, y = 0;
      for (const [, command, values] of path.getAttribute('d')!.matchAll(/([MHVhqv])([^MHVhqv]*)/g)) {
        const v = values.trim().split(/[ ,]+/).map(Number);
        const [fromX, fromY] = [x, y];
        if (command === 'M') [x, y] = v;
        else if (command === 'H') x = v[0];
        else if (command === 'V') y = v[0];
        else if (command === 'h') x += v[0];
        else if (command === 'v') y += v[0];
        else [x, y] = [x + v[2], y + v[3]];
        if (command === 'M') continue;
        for (const box of boxes) {
          assert.ok(!(Math.max(fromX, x) > box.x - box.w / 2 + 1 && Math.min(fromX, x) < box.x + box.w / 2 - 1 &&
            Math.max(fromY, y) > box.y - box.h / 2 + 1 && Math.min(fromY, y) < box.y + box.h / 2 - 1),
          `crossing for ${JSON.stringify({ rows, edges })}`);
        }
      }
    }
  }
});
