import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import JsonTreeView from '../components/JsonTreeView';
import { useJsonVisualizer } from '../hooks/useJsonVisualizer';
import { useNavigate } from '../hooks/useNavigate';
import { useTreeNavigation } from '../hooks/useTreeNavigation';
import type { JsonPath, JsonTreeViewRef, JSONValue, SearchOptions } from '../models/JsonModels';

const NO_SEARCH: SearchOptions = { searchText: '', isFilterEnabled: false, isFuzzyEnabled: false,
    isCaseSensitive: false, isRegexEnabled: false, isKeysOnly: false };

test('a long array is drawn 100 at a time, and search, navigation and edits reach the rest', async () => {
    const dom = new JSDOM('<div id="root"></div>', { url: 'https://reacttoolbox.test' });
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, React, IS_REACT_ACT_ENVIRONMENT: true });
    Object.assign(dom.window.HTMLElement.prototype, { attachEvent() {}, detachEvent() {} });
    const scrolled: string[] = [];
    Object.assign(dom.window.HTMLElement.prototype, {
        scrollIntoView(this: Element) { scrolled.push(this.textContent!); },
    });

    const records = Array.from({ length: 20000 }, (_, id) => ({ id, name: `user ${id}`, active: true }));
    const tree = React.createRef<JsonTreeViewRef>();
    const root = createRoot(dom.window.document.getElementById('root')!);
    const render = (data: JSONValue, searchOptions = NO_SEARCH, focusedPath: JsonPath | null = null) =>
        React.act(() => root.render(React.createElement(JsonTreeView, {
            ref: tree, data, searchOptions, focusedPath, onDelete() {}, onUpdate() {}, onCopy() {}, onAdd() {},
        })));
    const drawn = () => [...document.querySelectorAll('[aria-label^="Delete "]')]
        .map(button => button.getAttribute('aria-label')!.slice(7)).filter(key => /^\d+$/.test(key)).map(Number);
    const more = () => [...document.querySelectorAll('button')].find(button => button.textContent!.startsWith('Show more'));
    const search = async (options: SearchOptions) => {
        await render(records, options);
        await React.act(async () => {
            tree.current!.search(options);
        });
        await React.act(() => new Promise<void>(resolve => setTimeout(resolve, 80)));
    };

    try {
        const started = Date.now();
        await render(records);
        assert.ok(Date.now() - started < 5000, `${Date.now() - started} ms`);
        assert.equal(drawn().length, 100);
        assert.ok(document.querySelectorAll('*').length < 15000, String(document.querySelectorAll('*').length));
        assert.equal(more()!.textContent, 'Show more (19,900 not shown)');
        await React.act(() => more()!.click());
        assert.equal(drawn().length, 200);

        // A match far down is drawn after the first pages; its record and value are highlighted and scrolled to
        await search({ ...NO_SEARCH, searchText: 'user 15000' });
        assert.deepEqual(drawn().slice(199), [199, 15000]);
        assert.match(document.body.textContent!, /… 14,800 not shown/);
        assert.equal(document.querySelectorAll('[data-search-hit]').length, 2);
        assert.match(scrolled.at(-1)!, /user 15000/);

        // An edit keeps the pages and the highlight
        const edited = records.map(record => record.id === 15000 ? { ...record, active: false } : record);
        await render(edited, { ...NO_SEARCH, searchText: 'user 15000' });
        assert.equal(drawn().length, 201);
        assert.equal(document.querySelectorAll('[data-search-hit]').length, 2);

        // Filtering counts and pages the matches only
        await search({ ...NO_SEARCH, searchText: 'user 1', isFilterEnabled: true });
        assert.equal(drawn().length, 200);
        assert.match(more()!.textContent!, /^Show more \(10,911 not shown\)$/);

        await search(NO_SEARCH);
        assert.equal(document.querySelectorAll('[data-search-hit]').length, 0);
        await render(records, NO_SEARCH, ['17000', 'name']);
        assert.deepEqual(drawn().slice(199), [199, 17000]);

        // Drawn anew, as after a syntax error in the editor: the search still applies, without scrolling
        const options = { ...NO_SEARCH, searchText: 'user 15000' };
        const scrolls = scrolled.length;
        await React.act(() => root.render(null));
        await render(records, options);
        assert.deepEqual(drawn().slice(99), [99, 15000]);
        await React.act(() => new Promise<void>(resolve => setTimeout(resolve, 80)));
        assert.equal(scrolled.length, scrolls);

        // An item changed so that it no longer matches stays where the user is
        const names = document.querySelectorAll<HTMLElement>('[aria-label="Delete name"]');
        await React.act(() => names[names.length - 1].click());
        await render(records.map(record => record.id === 15000 ? { ...record, name: 'x' } : record), options);
        assert.deepEqual(drawn().slice(99), [99, 15000]);

        // A value typed but not saved yet survives the next search
        await search({ ...NO_SEARCH, searchText: 'user 14000' });
        await React.act(() => document.querySelector<HTMLElement>('[aria-label=\'Edit value "user 14000"\']')!.click());
        await search({ ...NO_SEARCH, searchText: 'user 16000' });
        assert.equal(document.querySelector<HTMLInputElement>('[aria-label="Edit JSON value"]')?.value, '"user 14000"');

        // The button goes with the last page, the keyboard focus does not
        await React.act(() => root.render(null));
        await render(records.slice(0, 150));
        more()!.focus();
        await React.act(() => more()!.click());
        assert.equal(more(), undefined);
        assert.notEqual(document.activeElement, document.body);
        assert.match(document.activeElement!.textContent!, /user 99/);

        // Lists inside lists start collapsed when open ones would take too many rows; the rest works as always
        const lists = (length: number) => Array.from({ length }, (_, i) =>
            ({ items: Array.from({ length }, (_, j) => ({ sku: `${i}_${j}` })) }));
        const collapsed = () => document.querySelectorAll('[aria-label="Expand node"]').length;
        await React.act(() => root.render(null));
        await render(lists(20));
        assert.equal(collapsed(), 0);
        await React.act(() => tree.current!.expandAll());
        await render(lists(90));
        assert.equal(collapsed(), 70 + 20 * 70); // new lists, and new items in the lists that were open
        await render(lists(90), NO_SEARCH, ['80', 'items', '85', 'sku']);
        assert.ok(document.querySelector('[aria-label=\'Edit value "80_85"\']'));
        assert.equal(collapsed(), 70 + 20 * 70 - 1 + 90 - 1); // one list opened, and one item in it
        await React.act(() => root.render(null));
        await render(lists(20), NO_SEARCH);
        await React.act(() => tree.current!.collapseAll());
        assert.equal(collapsed(), 1);
        await React.act(() => tree.current!.expandAll());
        assert.equal(collapsed(), 0);
        assert.ok(document.querySelector('[aria-label=\'Edit value "19_19"\']'));

        // The way to the item navigated to can be collapsed, and stays so until the next navigation
        await React.act(() => root.render(null));
        const target = ['a', 'b', 'c'];
        await render({ a: { b: { c: 1 } }, d: 1 }, NO_SEARCH, target);
        assert.equal(collapsed(), 0);
        await React.act(() => document.querySelectorAll<HTMLElement>('[aria-label="Collapse node"]')[1].click());
        await render({ a: { b: { c: 1 } }, d: 2 }, NO_SEARCH, target);
        assert.equal(collapsed(), 1);
        await React.act(() => tree.current!.collapseAll());
        assert.equal(document.querySelector('[role=treeitem]')!.getAttribute('aria-expanded'), 'false');
        await render({ a: { b: { c: 1 } }, d: 2 }, NO_SEARCH, [...target]);
        assert.ok(document.querySelector('[aria-label="Edit value 1"]'));
        const visits = scrolled.length;
        await render({ a: { b: { c: 1 } }, d: 3 }, NO_SEARCH, [...target]);
        assert.equal(scrolled.length, visits + 1); // also when it is still open, but out of view

        // Going to the same item again counts as a new navigation
        let page!: ReturnType<typeof useJsonVisualizer>;
        const Page = () => { page = useJsonVisualizer(); return null; };
        await React.act(() => root.render(React.createElement(Page)));
        await React.act(() => page.handleNavigateToPath(target));
        const before = page.treeNavigation.focusedPath;
        await React.act(() => page.handleNavigateToPath(target));
        assert.deepEqual(before, target);
        assert.notEqual(page.treeNavigation.focusedPath, before);

        // An open edit or add form closes when another item may have taken its place, also one with the same
        // value: it would change that one. Changes that move nothing above it leave it open
        const Tree = () => {
            page = useJsonVisualizer();
            return React.createElement(JsonTreeView, {
                ref: page.treeViewRef, data: page.parsedJson!, searchOptions: NO_SEARCH, onCopy() {},
                onDelete: page.handleDelete, onUpdate: page.handleUpdate, onAdd: page.handleAdd,
            });
        };
        await React.act(() => root.render(React.createElement(Tree)));
        const press = (label: string, at = 0) =>
            React.act(() => [...document.querySelectorAll<HTMLElement>(`[aria-label='${label}']`)].at(at)!.click());
        const open = () => ['[aria-label="Edit JSON value"]', '[title="Add (Enter)"]']
            .map(form => document.querySelectorAll(form).length);
        const openForms = async () => {
            await React.act(() => page.handleJsonChange('{"list":[{"ok":true},{"ok":true},{"ok":true}],"other":[1,2],"n":1}'));
            assert.deepEqual(open(), [0, 0]);
            await press('Edit value true', 1);
            await press('Add child node', 3); // of list[1]
            assert.deepEqual(open(), [1, 1]);
        };
        await openForms();
        await React.act(() => page.handleUpdate(['n'], 2));
        await React.act(() => page.handleAdd(['list'], '', 3));
        await React.act(() => page.handlePrettify(4));
        assert.deepEqual(page.parsedJson, { list: [{ ok: true }, { ok: true }, { ok: true }, 3], other: [1, 2], n: 2 });
        await press('Delete 0', -1);
        await press('Delete n');
        assert.deepEqual(page.parsedJson, { list: [{ ok: true }, { ok: true }, { ok: true }, 3], other: [2] });
        assert.deepEqual(open(), [1, 1]);
        await press('Delete 0');
        assert.deepEqual(open(), [0, 0]);
        await openForms();
        await React.act(() => page.handleUpdate(['n'], 2));
        await React.act(() => page.handleUndo());
        assert.deepEqual(open(), [0, 0]);
        await press('Edit value true', 1);
        await React.act(() => page.handleRedo());
        assert.deepEqual(open(), [0, 0]);
        // A form that adds to the list itself is still right after a delete in it
        await press('Add child node', 1);
        await press('Delete 0');
        assert.deepEqual(open(), [0, 1]);
        await React.act(() => page.handleClearInput());
        await openForms();
        await openForms(); // a new text closes them
        await React.act(() => page.restoreClearedInput!());
        assert.deepEqual(open(), [0, 0]);
        // A document that is one value
        await React.act(() => page.handleJsonChange('"a"'));
        await press('Edit value "a"');
        await React.act(() => page.handleJsonChange('"b"'));
        assert.deepEqual(open(), [0, 0]);

        // A match past the first page is deleted: the next item takes its place, though it does not match
        await React.act(() => page.handleJsonChange(JSON.stringify(records.slice(0, 200))));
        await React.act(async () => { page.treeViewRef.current!.search({ ...NO_SEARCH, searchText: 'user 150' }); });
        const button = document.querySelector<HTMLElement>('[aria-label="Delete 150"]')!;
        button.focus();
        await React.act(() => button.click());
        assert.equal(document.activeElement, button);
        assert.ok(document.querySelector('[aria-label=\'Edit value "user 151"\']'));

        // More items below one key than a function call can take as arguments
        const nested = { data: Array.from({ length: 200000 }, (_, id) => id) };
        const Hooks = () => {
            const { suggestions } = useNavigate(nested);
            const { flatNodes } = useTreeNavigation(nested, new Set(['["data"]']));
            return `${suggestions.length} ${flatNodes.length}`;
        };
        await React.act(() => root.render(React.createElement(Hooks)));
        assert.equal(document.body.textContent, '1 200002');
    } finally {
        await React.act(() => root.unmount());
        dom.window.close();
    }
});
