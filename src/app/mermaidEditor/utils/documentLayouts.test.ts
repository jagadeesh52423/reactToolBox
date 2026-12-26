import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderDocumentation } from './documentation';
import { automaticSwimlanes } from './swimlanes';

test('sequence keeps participant labels, dashed responses, phases and escaped annotations', () => {
  const svg = renderDocumentation(`sequenceDiagram
participant C as Client<br/>web
participant S as Server
rect rgb(240,240,240)
Note over C,S: Checkout
C->>S: txn#35;1
S-->>C: ok#59; confirmed
end
%% @highlight S
%% @blue 2
%% @footer <script>untrusted</script>`);
  assert.ok(svg);
  assert.match(svg, /txn#1/);
  assert.match(svg, /ok; confirmed/);
  assert.match(svg, /stroke-dasharray="5 4"/);
  assert.match(svg, /marker-end="url\(#doc-285db2\)"/);
  assert.match(svg, /fill="#f6e3dc"/);
  assert.match(svg, /&lt;script&gt;untrusted/);
  assert.equal(svg.match(/>Server<\/text>/g)?.length, 1);
  assert.equal(svg.match(/>Checkout<\/text>/g)?.length, 2);
});

test('state layout preserves aliases, inline labels and note punctuation', () => {
  const svg = renderDocumentation(`stateDiagram-v2
direction LR
[*] --> OPEN: created
OPEN --> CLOSED: complete
OPEN --> SEND_FAILED: retry limit
state "In progress<br/>amount &gt; 0" as OPEN
CLOSED: Closed
note right of OPEN
Attempts: 3; then stop
end note`);
  assert.ok(svg);
  assert.match(svg, /In progress/);
  assert.match(svg, /amount &gt; 0/);
  assert.match(svg, /Attempts: 3; then stop/);
  assert.match(svg, /stroke-dasharray="5 4"/);
  assert.equal(svg.match(/marker-end=/g)?.length, 3);
});

test('schema retains field annotations and draws the one explicit FK', () => {
  const svg = renderDocumentation(`erDiagram
orders {
  uuid id PK
  varchar255 name "NN"
}
items {
  uuid order_id FK
  timestamp3 created_at
}
orders ||--o{ items : "contains"
%% @schema sales
%% @table items Multi-column constraint`);
  assert.ok(svg);
  for (const s of ['sales.orders', 'sales.items', 'NN', 'varchar(255)', 'timestamp(3)', 'contains', 'Multi-column constraint']) {
    assert.ok(svg.includes(s));
  }
  assert.equal(svg.match(/marker-end=/g)?.length, 1);
});

test('advanced syntax falls back intact to native Mermaid', () => {
  for (const source of [
    'sequenceDiagram\nparticipant A\nparticipant B\nA->>B: Go\nloop retry\nB-->>A: response\nend',
    'sequenceDiagram\nparticipant A\nparticipant B\nA->>A: retry',
    'stateDiagram-v2\n[*] --> A\nA --> B\nB --> A',
    'erDiagram\nA ||--o{ B : links\nB ||--o{ C : links',
    'pie\n"Example": 10',
  ]) assert.equal(renderDocumentation(source), undefined);
});

test('automatic swimlanes decline nested graphs and cycles', () => {
  const db = {
    getSubGraphs: () => [{title: 'First', nodes: ['a']}, {title: 'Second', nodes: ['b']}],
    getVertices: () => ({ a: { id: 'a' }, b: { id: 'b' } }),
    getEdges: () => [{ start: 'a', end: 'b', type: 'arrow_point' }],
  };
  assert.match(automaticSwimlanes(db, ['End note'])!, /End note/);
  assert.equal(automaticSwimlanes({...db, getEdges: () => [
    ...db.getEdges(), { start: 'b', end: 'a', type: 'arrow_point' }
  ]}, []), undefined);
  assert.equal(automaticSwimlanes({...db, getSubGraphs: () => [
    ...db.getSubGraphs(), { title: 'Wrapper', nodes: ['First', 'Second'] }
  ]}, []), undefined);
});
