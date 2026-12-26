import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { describeError, LOAD_FAILED, MAX_CODE_LENGTH } from './codeError';

const { window } = new JSDOM('');
let mermaid: typeof import('mermaid').default;
before(async () => {
  Object.assign(globalThis, { window, document: window.document });
  mermaid = (await import('mermaid')).default;
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
});

// Mermaid's real errors, so that an upgrade which changes their shape fails here.
async function errorOf(source: string) {
  const error = await mermaid.parse(source).then(() => assert.fail(`${source} is valid`), e => e);
  const described = describeError(error, source);
  const { place } = described;
  return { ...described, line: place?.line, marked: place && source.split('\n')[place.line - 1].slice(place.from - 1, place.to - 1) };
}

test('the error is placed on the line that caused it', async () => {
  const cases: [source: string, line: number, marked: string, message: RegExp][] = [
    ['graph TD\n A --> B\n B --> C{OK?\n C --> D[Done]', 3, 'OK?', /not closed/],
    ['graph TD\n A["x] --> B\n C', 2, 'x] --> B', /not closed/],
    ['graph TD\n A[x (y)] --> B', 2, 'x ', /bracket or quote inside/],
    ['graph TD\n A --> B\n A --> ', 3, 'A -->', /not finished/],
    ['graph TD\n A --> B\n A -->\n\n\n', 3, 'A -->', /not finished/],
    ['graph TD\n A --> B\n B --> @', 3, 'B --> @', /cannot read/],
    ['graph TD\n subgraph X\n A-->B', 3, 'A-->B', /Add “end”/],
    ['sequenceDiagram\n A->>B: hi\n B->>>A yo', 3, '->>', /did not expect “>”/],
    ['sequenceDiagram\n A->>B\n B->>A: x', 2, 'B', /not finished/],
    ['classDiagram\n Animal <|-- Dog\n class { x', 3, 'class', /“\{”/],
    ['erDiagram\n A ||--o{ B : has\n B ||-- : x', 3, '--', /“:”/],
    ['gitGraph\n commit\n foo', 3, 'foo', /“foo”/],
    ['pie\n "a" : x', 2, '"a" : x', /cannot read/],
  ];
  for (const [source, line, marked, message] of cases) {
    const error = await errorOf(source);
    assert.equal(error.line, line, source);
    assert.equal(error.marked, marked, source);
    assert.match(error.message, message, source);
    assert.match(error.message, new RegExp(`^Line ${line}`));
    assert.ok(error.details);
  }
});

test('lines Mermaid drops before parsing are counted', async () => {
  const broken = 'graph TD\n A --> B\n B --> @';
  for (const [head, line] of [
    ['', 3], ['%% note\n', 4], ['\n\n', 5], ['---\ntitle: T\n---\n', 6], ['%%{init: {"theme":"dark"}}%%\n', 4],
    ['---\ntitle: T\n---\n%% one\n\n%% two\n', 9],
  ] as const) assert.equal((await errorOf(head + broken)).line, line, head);
  assert.equal((await errorOf('graph TD\n %% a\n\n %% b\n A --> B\n B --> @')).line, 6);
  assert.equal((await errorOf('graph TD\r\n%% a\r\n A --> @')).line, 3);
});

test('errors without a parser position still say what to do', async () => {
  const unknown = await errorOf('%% note\nhello');
  assert.equal(unknown.line, 2);
  assert.match(unknown.message, /name a diagram type/);
  assert.match((await errorOf('---\ntitle: [x\n---\ngraph TD\n A-->B')).message, /not valid YAML/);
  assert.match((await errorOf('mindmap\n  a\n b\nc')).message, /only one root/);
  assert.deepEqual(describeError(new Error(LOAD_FAILED), 'x'), { message: LOAD_FAILED, reload: true });
  assert.match(describeError('odd', '').message, /odd/);
});

test('code over the length limit is not searched for the line', () => {
  const start = performance.now();
  const { message, place } = describeError(new Error('too long'), `x${'\n'.repeat(MAX_CODE_LENGTH * 8)}x`);
  assert.match(message, /too long/);
  assert.equal(place, undefined);
  assert.ok(performance.now() - start < 1000);
});
