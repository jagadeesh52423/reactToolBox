import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useHTMLFormatter } from '../hooks/useHTMLFormatter';

test('editing HTML or indent invalidates formatting and validation until format runs again', () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(dom.window.document.getElementById('root')!);
  const state: { current?: ReturnType<typeof useHTMLFormatter> } = {};

  function Harness() {
    const formatter = useHTMLFormatter('<main><p>First</p></main>');
    useLayoutEffect(() => { state.current = formatter; }, [formatter]);
    return null;
  }

  try {
    act(() => root.render(createElement(Harness)));
    const current = () => state.current!;
    act(() => { assert.equal(current().formatHTML(), true); });
    assert.match(current().formattedHTML, /\n {2}<p>First<\/p>/);
    assert.ok(current().validationResult);

    act(() => current().updateIndentSize(4));
    assert.equal(current().formattedHTML, '');
    assert.equal(current().highlightedHTML, '');
    assert.equal(current().validationResult, null);
    assert.equal(current().downloadFormattedHTML(), false);
    act(() => { assert.equal(current().formatHTML(), true); });
    assert.match(current().formattedHTML, /\n {4}<p>First<\/p>/);

    act(() => current().updateInput('<section>Second</section>'));
    assert.equal(current().showOutput, false);
    assert.equal(current().validationResult, null);
    act(() => { assert.equal(current().formatHTML(), true); });
    assert.match(current().formattedHTML, /Second/);

    act(() => current().clearInput());
    act(() => { assert.equal(current().formatHTML(), false); });
    assert.match(current().error, /empty/);
    assert.equal(current().showOutput, false);
  } finally {
    act(() => root.unmount());
    Object.assign(globalThis, { window: previousWindow, document: previousDocument, IS_REACT_ACT_ENVIRONMENT: false });
    dom.window.close();
  }
});
