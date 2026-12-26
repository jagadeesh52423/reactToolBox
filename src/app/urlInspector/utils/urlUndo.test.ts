import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import UrlInspector from '../UrlInspector';

test('undo restores exact URL after removing tracking tags or a duplicate key', () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
  const globals = {
    React,
    window: dom.window,
    document: dom.window.document,
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previousGlobals = Object.fromEntries(Object.keys(globals).map(key => [key, Reflect.get(globalThis, key)]));
  Object.assign(globalThis, globals);
  const container = dom.window.document.getElementById('root')!;
  const root = createRoot(container);

  function click(buttonName: string | RegExp) {
    const accessibleName = (button: HTMLButtonElement) => button.getAttribute('aria-label') ?? button.textContent ?? '';
    const button = Array.from(container.querySelectorAll('button')).find((candidate) => {
      const name = accessibleName(candidate);
      return typeof buttonName === 'string' ? name === buttonName : buttonName.test(name);
    });
    assert.ok(button, `Missing button ${buttonName}`);
    act(() => button.click());
  }

  try {
    act(() => root.render(createElement(UrlInspector)));
    click('Try example');
    const input = container.querySelector('textarea')!;
    const original = input.value;
    click(/^Remove tracking tags/);
    assert.match(input.value, /\?q=React\+hooks&tag=ui&tag=typescript#results$/);
    click('Undo tracking removal');
    assert.equal(input.value, original);

    click('Remove parameter 2');
    assert.match(input.value, /\?q=React\+hooks&tag=typescript&utm_source=newsletter#results$/);
    click('Undo parameter removal');
    assert.equal(input.value, original);
  } finally {
    act(() => root.unmount());
    for (const [key, value] of Object.entries(previousGlobals)) {
      if (value === undefined) Reflect.deleteProperty(globalThis, key);
      else Reflect.set(globalThis, key, value);
    }
    dom.window.close();
  }
});
