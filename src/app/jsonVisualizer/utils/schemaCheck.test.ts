import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import SchemaCheck from '../components/SchemaCheck';
import { ThemeProvider } from '@/contexts/ThemeContext';

const TestThemeProvider = ThemeProvider as React.ComponentType<{ defaultTheme?: 'light' | 'dark' | 'auto'; children?: React.ReactNode }>;

function setup() {
  const dom = new JSDOM('<div id="root"></div>');
  dom.window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof dom.window.matchMedia;
  dom.window.requestAnimationFrame = callback => dom.window.setTimeout(() => callback(Date.now()), 0);
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  const previous = new Map<string, PropertyDescriptor | undefined>();
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true })) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  const root = createRoot(dom.window.document.getElementById('root')!);
  return { dom, root, restore() { dom.window.close(); for (const [key, descriptor] of previous) if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); } };
}

test('schema editor opens separately and either input edit clears validation results', async () => {
  const h = setup();
  const previousWorker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  class FakeWorker {
    onmessage: ((event: { data: { kind: string; issues: { path: string; message: string }[] } }) => void) | null = null;
    onerror: (() => void) | null = null;
    terminate() {}
    postMessage(payload: { schema: string; instance: string }) { const valid = !payload.schema.includes('missing') && payload.instance.startsWith('{'); queueMicrotask(() => this.onmessage?.({ data: valid ? { kind: 'valid', issues: [] } : { kind: 'instance', issues: [{ path: '/missing', message: 'Required' }] } })); }
  }
  Object.defineProperty(globalThis, 'Worker', { configurable: true, value: FakeWorker });
  let schema = '{"type":"object"}';
  let isOpen = false;
  let documentJson = '{"name":"Ada"}';
  const onSchemaChange = (value: string) => { schema = value; };
  const render = () => h.root.render(createElement(TestThemeProvider, { defaultTheme: 'light' }, createElement(SchemaCheck, { schema, jsonInput: documentJson, onSchemaChange, open: isOpen })));
  try {
    await act(() => render());
    const button = (text: string) => [...document.querySelectorAll('button')].find(item => item.textContent === text)!;
    assert.equal(document.querySelector('[aria-label="JSON Schema editor"]'), null);
    isOpen = true;
    await act(() => render());
    assert.ok(document.querySelector('[aria-label="JSON Schema editor"]'));
    assert.equal(schema, '{"type":"object"}');
    await act(() => button('Validate document against schema').click());
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
    assert.match(document.body.textContent ?? '', /JSON matches the schema/);
    const retainedDocument = documentJson;
    schema = '{"type":"object","required":["missing"]}';
    await act(() => render());
    assert.doesNotMatch(document.body.textContent ?? '', /JSON matches the schema/);
    assert.doesNotMatch(document.body.textContent ?? '', /does not match the schema/);
    assert.equal(documentJson, retainedDocument);
    await act(() => button('Validate document against schema').click());
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
    assert.match(document.body.textContent ?? '', /does not match the schema/);
    documentJson = '42';
    await act(() => render());
    assert.doesNotMatch(document.body.textContent ?? '', /does not match the schema/);
    assert.doesNotMatch(document.body.textContent ?? '', /JSON matches the schema/);
    assert.equal(schema, '{"type":"object","required":["missing"]}');
  } finally {
    await act(() => h.root.unmount()); h.restore();
    if (previousWorker) Object.defineProperty(globalThis, 'Worker', previousWorker); else Reflect.deleteProperty(globalThis, 'Worker');
  }
});

test('late worker responses after schema or document edits are ignored', async () => {
  const h = setup();
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  const workers: { onmessage: ((event: { data: { kind: string; issues: never[] } }) => void) | null; terminate(): void; postMessage(): void }[] = [];
  class DeferredWorker {
    onmessage: ((event: { data: { kind: string; issues: never[] } }) => void) | null = null;
    onerror = null;
    terminate() {}
    postMessage() { workers.push(this); }
  }
  Object.defineProperty(globalThis, 'Worker', { configurable: true, value: DeferredWorker });
  let schema = '{"type":"object"}'; let isOpen = false; let instance = '{"x":1}';
  const render = () => h.root.render(createElement(TestThemeProvider, { defaultTheme: 'light' }, createElement(SchemaCheck, { schema, jsonInput: instance, onSchemaChange: value => { schema = value; }, open: isOpen })));
  try {
    await act(() => render());
    const click = (name: string) => [...document.querySelectorAll('button')].find(button => button.textContent === name)!.click();
    isOpen = true;
    await act(() => render());
    await act(() => click('Validate document against schema'));
    const oldSchemaRequest = workers.at(-1)!;
    schema = '{"type":"array"}';
    await act(() => render());
    await act(() => oldSchemaRequest.onmessage?.({ data: { kind: 'valid', issues: [] } }));
    assert.doesNotMatch(document.body.textContent ?? '', /JSON matches the schema/);

    await act(() => click('Validate document against schema'));
    const oldDocumentRequest = workers.at(-1)!;
    instance = '42';
    await act(() => render());
    await act(() => oldDocumentRequest.onmessage?.({ data: { kind: 'valid', issues: [] } }));
    assert.doesNotMatch(document.body.textContent ?? '', /JSON matches the schema/);
  } finally {
    await act(() => h.root.unmount()); h.restore();
    if (prior) Object.defineProperty(globalThis, 'Worker', prior); else Reflect.deleteProperty(globalThis, 'Worker');
  }
});
