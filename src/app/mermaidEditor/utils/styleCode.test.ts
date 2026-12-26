import assert from 'node:assert/strict';
import test from 'node:test';
import { removeStyles, sameDiagram, setStyle } from './styleCode';

const FLOW = 'graph TD\n  api --> api-gw\n  api-gw --> C';

test('a style line is added once, then updated in place', () => {
  const red = setStyle(FLOW, 'style', 'api', 'fill', '#f00');
  assert.equal(red, `${FLOW}\n\nstyle api fill:#f00`);
  assert.equal(setStyle(red, 'style', 'api', 'fill', '#f00'), red, 'the same value again changes nothing');
  const both = setStyle(setStyle(red, 'style', 'api-gw', 'stroke', '#00f'), 'style', 'api', 'stroke-width', '3px');
  assert.equal(both, `${FLOW}\n\nstyle api fill:#f00,stroke-width:3px\nstyle api-gw stroke:#00f`);
});

test('an edge keeps fill:none, and edge 1 is not edge 10', () => {
  const code = `${FLOW}\nlinkStyle 10 stroke:#0f0,fill:none`;
  assert.equal(setStyle(code, 'linkStyle', '1', 'stroke', '#f00'), `${code}\nlinkStyle 1 stroke:#f00,fill:none`);
  assert.equal(setStyle(`${FLOW}\nlinkStyle 1 stroke:#0f0;`, 'linkStyle', '1', 'color', '#f00'), `${FLOW}\nlinkStyle 1 stroke:#0f0,color:#f00,fill:none`);
});

test('a style shows over a class, also in one-line code', () => {
  for (const code of ['graph TD\n  A:::hot --> B\n  classDef hot fill:#fee', 'graph TD; A:::hot --> B; classDef hot fill:#fee;']) {
    assert.equal(setStyle(code, 'style', 'A', 'fill', '#00f'), `${code}\n\nstyle A fill:#00f !important`);
  }
});

test('an id with replacement patterns is written as it is', () => {
  assert.equal(setStyle('graph TD\n  a$& --> b\nstyle a$& fill:#fff', 'style', 'a$&', 'fill', '#f00'), 'graph TD\n  a$& --> b\nstyle a$& fill:#f00');
});

test('removing styles touches only the given items, and nothing when there are none', () => {
  const code = `${FLOW}\n\nstyle api fill:#f00\nstyle api-gw fill:#0f0\nlinkStyle 1 stroke:#f00`;
  assert.equal(removeStyles(code, 'style', ['api']), `${FLOW}\n\nstyle api-gw fill:#0f0\nlinkStyle 1 stroke:#f00`);
  assert.equal(removeStyles(code, 'linkStyle', ['0', '1']), `${FLOW}\n\nstyle api fill:#f00\nstyle api-gw fill:#0f0`);
  const plain = `${FLOW}\n\n\n\n`;
  assert.equal(removeStyles(plain, 'style', ['api']), plain);
});

test('only style lines may differ between two versions of the same diagram', () => {
  assert.ok(sameDiagram(FLOW, setStyle(setStyle(FLOW, 'style', 'C', 'fill', '#f00'), 'linkStyle', '0', 'stroke', '#f00')));
  assert.ok(!sameDiagram(FLOW, FLOW.replace('graph TD', 'graph TD\n  X --> Y')));
  assert.ok(!sameDiagram(FLOW, `${FLOW}\n  style-guide --> C`));
});

test('what follows a style on its line survives', () => {
  const code = 'graph TD\nA --> B\nstyle A fill:red; style B fill:blue; B --> C\nlinkStyle 0 stroke:red; C --> D';
  assert.equal(setStyle(code, 'style', 'A', 'fill', '#111111'), code.replace('fill:red; ', 'fill:#111111\n'));
  assert.equal(setStyle(code, 'linkStyle', '0', 'stroke', '#111111'), code.replace('stroke:red; ', 'stroke:#111111,fill:none\n'));
  assert.equal(removeStyles(removeStyles(code, 'style', ['A', 'B']), 'linkStyle', ['0']), 'graph TD\nA --> B\nB --> C\nC --> D');
  assert.ok(sameDiagram(code, setStyle(code, 'style', 'A', 'fill', '#111111')));
  assert.ok(!sameDiagram(code, code.replace('B --> C', 'B --> X')));
});

test('of two styles for one node, the last is changed, because it wins', () => {
  assert.equal(setStyle(`${FLOW}\nstyle C fill:#f00\nstyle C fill:#0f0`, 'style', 'C', 'fill', '#111111'), `${FLOW}\nstyle C fill:#f00\nstyle C fill:#111111`);
});

test('an edge keeps what a shared or default linkStyle gave it, and reset removes the shared one', () => {
  for (const shared of ['linkStyle 0,1', 'linkStyle default']) {
    const code = `${FLOW}\n${shared} stroke:#f00,stroke-width:4px`;
    assert.equal(setStyle(code, 'linkStyle', '1', 'stroke', '#111111'), `${code}\nlinkStyle 1 stroke:#111111,stroke-width:4px,fill:none`);
  }
  assert.equal(removeStyles(`${FLOW}\nlinkStyle 0,1 stroke:#f00`, 'linkStyle', ['0', '1']), FLOW);
});

test('a new style goes below arrows that were added under older styles', () => {
  const code = 'graph TD\nA --> B\n\nlinkStyle 0 stroke:#f00,fill:none\nB --> C';
  assert.equal(setStyle(code, 'linkStyle', '1', 'stroke', '#111111'), `${code}\n\nlinkStyle 1 stroke:#111111,fill:none`);
});

test('Windows line ends survive an edit', () => {
  assert.equal(setStyle('graph TD\r\nstyle A fill:red\r\nA --> B', 'style', 'A', 'fill', '#111111'), 'graph TD\r\nstyle A fill:#111111\r\nA --> B');
});

test('styles in one-line code are found, and only they change', () => {
  const code = 'graph TD; A --> B; style A fill:red,stroke-width:2px; linkStyle 0 stroke:red,stroke-width:4px; B --> C';
  assert.equal(setStyle(code, 'linkStyle', '0', 'stroke', '#111111'),
    'graph TD; A --> B; style A fill:red,stroke-width:2px;\nlinkStyle 0 stroke:#111111,stroke-width:4px,fill:none\nB --> C');
  assert.ok(sameDiagram(code, setStyle(code, 'linkStyle', '0', 'stroke', '#111111')));
  assert.equal(removeStyles(removeStyles(code, 'style', ['A']), 'linkStyle', ['0']), 'graph TD; A --> B; B --> C');
  assert.equal(setStyle('graph TD;A --> B;style A stroke:#0f0,fill:red;linkStyle 0 stroke:#0f0;', 'style', 'A', 'fill', '#111111'),
    'graph TD;A --> B;\nstyle A stroke:#0f0,fill:#111111\nlinkStyle 0 stroke:#0f0');
});

test('a label or comment that looks like a style is left alone', () => {
  const code = 'graph TD\nA["note:\nstyle A fill:red\nlinkStyle 0 stroke:red"] -->|"x; style A fill:red"| B[to\nstyle A guide]\n%% don"t; style A fill:red\nB --> C';
  assert.equal(setStyle(code, 'style', 'A', 'fill', '#111111'), `${code}\n\nstyle A fill:#111111`);
  assert.equal(setStyle(code, 'linkStyle', '0', 'stroke', '#111111'), `${code}\n\nlinkStyle 0 stroke:#111111,fill:none`);
  assert.equal(removeStyles(removeStyles(code, 'style', ['A', 'B']), 'linkStyle', ['0']), code);
  const label = 'graph TD\nlinkStyle default stroke:red\nA --> B[to\nstyle A guide]';
  assert.equal(setStyle(label, 'linkStyle', '0', 'color', '#111111'), `${label}\n\nlinkStyle 0 stroke:red,color:#111111,fill:none`);
  const comment = `${FLOW}\nstyle api fill:#f00\n%% end`;
  assert.equal(setStyle(comment, 'style', 'C', 'fill', '#111111'), `${FLOW}\nstyle api fill:#f00\nstyle C fill:#111111\n%% end`);
  assert.ok(!sameDiagram(code, code.replace('style A fill:red\nlinkStyle', 'style A fill:blue\nlinkStyle')));
});

test('an edge keeps its curve when it is styled', () => {
  assert.equal(setStyle(`${FLOW}\nlinkStyle 1 interpolate basis stroke:red`, 'linkStyle', '1', 'stroke', '#111111'),
    `${FLOW}\nlinkStyle 1 interpolate basis stroke:#111111,fill:none`);
});
