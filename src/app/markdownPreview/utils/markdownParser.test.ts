import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { buildHtmlDocument, parseMarkdown } from './markdownParser';

test('preview and export preserve Markdown and remove unsafe HTML', () => {
    const dom = new JSDOM('');
    Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true });
    try {
        const output = parseMarkdown([
            '# Example',
            '',
            '| Item |',
            '| --- |',
            '| **OK** |',
            '',
            '<div onclick="unused()" style="display:none">Text</div>',
            '<script>unused()</script>',
            '<iframe></iframe>',
        ].join('\n'));
        for (const html of [output, buildHtmlDocument(output)]) {
            const doc = new dom.window.DOMParser().parseFromString(html, 'text/html');
            assert.equal(doc.querySelector('h1')?.textContent, 'Example');
            assert.equal(doc.querySelector('td strong')?.textContent, 'OK');
            assert.equal(doc.querySelector('div')?.textContent, 'Text');
            assert.equal(doc.querySelector('script, iframe, [onclick], [style]'), null);
        }
    } finally {
        Reflect.deleteProperty(globalThis, 'window');
        dom.window.close();
    }
});
