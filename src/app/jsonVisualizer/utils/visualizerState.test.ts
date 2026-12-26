import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { useJsonVisualizer, type UseJsonVisualizerReturn } from '../hooks/useJsonVisualizer';

test('loads stored JSON and recovers source from tree edits and replacement after a clear', async () => {
    const dom = new JSDOM('<div id="root"></div><dialog open><button>Esc</button></dialog>', { url: 'https://reacttoolbox.test' });
    const storedInput = '{"service":"stored"}';
    dom.window.localStorage.setItem('reactToolBox_jsonVisualizer_input', JSON.stringify(storedInput));
    const globals = {
        window: dom.window,
        document: dom.window.document,
        Element: dom.window.Element,
        IS_REACT_ACT_ENVIRONMENT: true,
    };
    const original = new Map<string, PropertyDescriptor | undefined>();
    for (const [name, value] of Object.entries(globals)) {
        original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
        Object.defineProperty(globalThis, name, { value, configurable: true });
    }

    let state: UseJsonVisualizerReturn | undefined;
    function VisualizerHarness() {
        state = useJsonVisualizer({ initialJson: '{"service":"sample"}', debounceMs: 20 });
        return null;
    }
    function visualizer() {
        assert.ok(state);
        return state;
    }

    const root = createRoot(dom.window.document.getElementById('root')!);
    try {
        await act(() => root.render(createElement(VisualizerHarness)));
        assert.equal(visualizer().jsonInput, storedInput);
        assert.deepEqual(visualizer().parsedJson, { service: 'stored' });

        const newSource = '{"service":"draft"}';
        await act(() => visualizer().handleJsonChange(newSource));
        await act(() => visualizer().handleUpdate(['service'], 'edited'));
        assert.deepEqual(visualizer().parsedJson, { service: 'edited' });
        assert.equal(visualizer().canUndo, true);

        await act(() => {
            document.querySelector('dialog button')!.dispatchEvent(
                new dom.window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })
            );
        });
        assert.deepEqual(visualizer().parsedJson, { service: 'edited' });

        await act(() => visualizer().handleUndo());
        assert.equal(visualizer().jsonInput, newSource);
        assert.deepEqual(visualizer().parsedJson, { service: 'draft' });

        await act(() => visualizer().handleRedo());
        assert.deepEqual(visualizer().parsedJson, { service: 'edited' });

        await act(() => visualizer().handlePrettify(4));
        await act(() => visualizer().handleUpdate(['service'], 'new'));
        assert.equal(visualizer().indentLevel, 4);
        assert.equal(visualizer().jsonInput, '{\n    "service": "new"\n}');

        await act(() => visualizer().handleUndo());
        await act(() => visualizer().togglePrettifyOptions());
        await act(() => visualizer().handleJsonChange('{"replacement":true}'));
        assert.equal(visualizer().showPrettifyOptions, false);
        assert.equal(visualizer().canRedo, false);
        assert.equal(visualizer().canUndo, false);
        await act(() => visualizer().handleRedo());
        assert.deepEqual(visualizer().parsedJson, { replacement: true });

        const editedSource = visualizer().jsonInput;
        const replacement = '{"service":"replacement"}';
        await act(() => visualizer().handleClearInput());
        assert.equal(visualizer().jsonInput, '');
        await act(() => visualizer().handleJsonChange(replacement));
        assert.equal(visualizer().jsonInput, replacement);

        await act(() => visualizer().restoreClearedInput?.());
        assert.equal(visualizer().jsonInput, editedSource);
        assert.equal(visualizer().restoreClearedInput, undefined);

        await act(() => visualizer().handleUndo());
        assert.equal(visualizer().jsonInput, replacement);

        // The match count follows the document, and large integers survive edits and undo.
        await act(() => visualizer().handleJsonChange('{"id":9007199254740993,"tag":"needle"}'));
        await act(() => visualizer().handleSearchTextChange('needle'));
        assert.equal(visualizer().matchCount, 0, 'counted only after the typing delay');
        await act(() => new Promise<void>(resolve => setTimeout(resolve, 40)));
        assert.equal(visualizer().matchCount, 1);
        await act(() => visualizer().handleDelete(['tag']));
        assert.equal(visualizer().matchCount, 0);
        assert.equal(visualizer().jsonInput, '{\n    "id": 9007199254740993\n}');
        await act(() => visualizer().handleUndo());
        assert.equal(visualizer().matchCount, 1);
        assert.equal(visualizer().jsonInput, '{"id":9007199254740993,"tag":"needle"}');
        await act(() => visualizer().handleSearchTextChange(''));
        assert.equal(visualizer().matchCount, 0);
    } finally {
        await act(() => root.unmount());
        dom.window.close();
        for (const [name, descriptor] of original) {
            if (descriptor) Object.defineProperty(globalThis, name, descriptor);
            else Reflect.deleteProperty(globalThis, name);
        }
    }
});
