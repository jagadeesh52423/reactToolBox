import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import JsonPrimitiveEditor from '../components/JsonPrimitiveEditor';

test('Enter saves without clicking the value button again, and waits for composition to end', async () => {
    const dom = new JSDOM('<div id="root"></div>');
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, React, IS_REACT_ACT_ENVIRONMENT: true });
    // react-dom loads before the DOM exists here, so it takes the old-IE path on focus.
    Object.assign(dom.window.HTMLElement.prototype, { attachEvent() {}, detachEvent() {} });
    const saved: unknown[] = [];
    const root = createRoot(dom.window.document.getElementById('root')!);
    const press = async (options: KeyboardEventInit) => {
        const event = new dom.window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...options });
        await React.act(() => { document.querySelector('input')!.dispatchEvent(event); });
        return event;
    };
    try {
        await React.act(() => root.render(React.createElement(JsonPrimitiveEditor, {
            value: 'a', isHighlighted: false, onUpdate: value => saved.push(value),
            searchOptions: { searchText: '', isFilterEnabled: false, isFuzzyEnabled: false,
                isCaseSensitive: false, isRegexEnabled: false, isKeysOnly: false },
        })));
        await React.act(() => document.querySelector('button')!.click());

        await press({ key: 'Enter', isComposing: true });
        await press({ key: 'Escape', isComposing: true });
        assert.deepEqual(saved, []);
        assert.ok(document.querySelector('input'));

        const enter = await press({ key: 'Enter' });
        assert.equal(enter.defaultPrevented, true);
        assert.deepEqual(saved, ['a']);
        assert.equal(document.querySelector('input'), null);
        assert.equal(document.activeElement, document.querySelector('button'));
    } finally {
        await React.act(() => root.unmount());
        dom.window.close();
    }
});
