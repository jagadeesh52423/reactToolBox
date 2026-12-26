import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import * as React from 'react';

const { window } = new JSDOM('<div id="app"></div>', { url: 'https://example.test' });
Object.assign(globalThis, { React, window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
const { act, createElement } = React;
const container = window.document.getElementById('app')!;
window.HTMLElement.prototype.scrollTo = () => {}; // jsdom has none

async function mount(element: ReturnType<typeof createElement>) {
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(container);
  act(() => root.render(element));
  return () => act(() => root.unmount());
}

function click(name: string) {
  const button = [...container.querySelectorAll('button')].find(item => item.textContent === name || item.getAttribute('role') === 'tab' && item.textContent?.endsWith(name));
  assert.ok(button, name);
  act(() => button.click());
}

function type(label: string, value: string) {
  const field = container.querySelector<HTMLTextAreaElement>(`textarea[aria-label="${label}"]`)!;
  assert.ok(field, label);
  // React tracks the value property, so set it through the native setter.
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')!.set!.call(field, value);
  act(() => { field.dispatchEvent(new window.Event('input', { bubbles: true })); });
}

const warnsOnLeave = () => !window.dispatchEvent(new window.Event('beforeunload', { cancelable: true }));

test('grid edits survive leaving the tool, warn on reload, and are gone after starting over', async () => {
  const { default: TextTableTool } = await import('../components/TextTableTool');
  let unmount = await mount(createElement(TextTableTool));
  type('Table text input', 'name,age\nAnn,30');
  click('Process');
  assert.equal(warnsOnLeave(), false);
  type('Row 1, column 2', '31');
  assert.equal(warnsOnLeave(), true);

  unmount();
  assert.equal(warnsOnLeave(), true);
  unmount = await mount(createElement(TextTableTool));
  assert.equal(container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Row 1, column 2"]')?.value, '31');

  click('Editor');
  click('Replace with empty table');
  assert.equal(warnsOnLeave(), false);
  unmount();
  unmount = await mount(createElement(TextTableTool));
  assert.equal(container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Row 1, column 2"]')?.value, '');

  type('Row 1, column 2', 'kept');
  click('Output');
  unmount();
  unmount = await mount(createElement(TextTableTool));
  assert.match(container.querySelector('pre')?.textContent ?? '', /kept/);
  unmount();
});

test('a value that cannot be saved never brings an older one back, and is announced once', async () => {
  const { useLocalStorage } = await import('../../../hooks/useLocalStorage');
  let current = '';
  let save: (value: string) => void = () => {};
  let list: string[] = [];
  let saveList: (value: string[]) => void = () => {};
  function Probe() {
    [current, save] = useLocalStorage('probe', 'initial');
    [list, saveList] = useLocalStorage<string[]>('probeList', []);
    return null;
  }
  const notice = () => window.document.getElementById('storage-notice');
  const large = 'x'.repeat(1_100_000);
  let unmount = await mount(createElement(Probe));

  act(() => save('old'));
  assert.equal(window.localStorage.getItem('probe'), '"old"');
  assert.equal(notice(), null);
  act(() => save(large));
  assert.equal(window.localStorage.getItem('probe'), null);
  assert.ok(notice());
  act(() => notice()!.querySelector('button')!.click());
  act(() => save(large + 'y'));
  assert.equal(notice(), null);

  unmount();
  unmount = await mount(createElement(Probe));
  assert.equal(current, large + 'y');

  act(() => save('small'));
  assert.equal(window.localStorage.getItem('probe'), '"small"');
  act(() => save(large));
  assert.ok(notice(), 'a new value that cannot be saved is announced again');
  act(() => save('small'));
  assert.equal(notice(), null, 'the notice goes once everything is saved');

  // A full store behaves like an oversized value, but a list keeps its older version.
  act(() => saveList(['a']));
  const storage = Object.getPrototypeOf(window.localStorage) as Storage;
  const setItem = storage.setItem;
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  try {
    act(() => saveList(['a', 'b']));
    assert.ok(notice());
    act(() => save('no room'));
  } finally {
    storage.setItem = setItem;
  }
  assert.equal(window.localStorage.getItem('probe'), null);
  assert.equal(current, 'no room');
  assert.equal(window.localStorage.getItem('probeList'), '["a"]');
  assert.deepEqual(list, ['a', 'b']);
  unmount();
});
