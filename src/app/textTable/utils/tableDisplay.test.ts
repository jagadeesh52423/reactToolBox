import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { fitColumns, MAX_WIDTH, MIN_WIDTH } from './columnWidths';
import { tableClipboard } from './tableClipboard';
import { readSheet, writeSheet, type Sheet } from './tableConversion';

const sheet: Sheet = {
  shape: 'array', headers: ['<Title>', 'Details', 'Empty'],
  rows: [['<img src=x onerror=alert(1)> & &lt;', '  café\t"line"\nnext  ', ''], [false, { n: 3 }, null]],
};

test('auto-fit considers all pages and caps long lines without changing data', () => {
  const data: Sheet = { shape: 'array', headers: ['x', 'y', 'z'], rows: [...Array(51).fill([1, false, null]), ['ok', 'a'.repeat(2000), 'b'.repeat(26) + '\nx']] };
  const original = structuredClone(data);
  const widths = fitColumns(data);
  assert.deepEqual(widths, [MIN_WIDTH, MAX_WIDTH, 302]);
  assert.deepEqual(data, original);
});

test('clipboard encodes inert HTML and quoted TSV with identical rows, whitespace and multiline text', () => {
  const { html, plain } = tableClipboard(sheet);
  const doc = new JSDOM(html).window.document;
  assert.equal(doc.querySelectorAll('img,script').length, 0);
  assert.equal(doc.querySelectorAll('thead th').length, 3);
  doc.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  const cells = [...doc.querySelectorAll('tr')].map(row => [...row.cells].map(c => c.textContent));
  const expected = [sheet.headers, sheet.rows[0], ['false', '{"n":3}', 'null']];
  assert.deepEqual(cells, expected);
  const parsed = readSheet(plain, 'csv', '\t');
  assert.deepEqual([parsed.headers, ...parsed.rows], expected);
});

test('rich copy keeps Markdown output intact and refuses to silently drop extra cells', () => {
  const data = readSheet('a,b\n1,2', 'csv', ',');
  const options = { maxWidth: 0, separatorEveryRow: false, delimiter: ',' } as const;
  const markdown = writeSheet(data, 'markdown', options);
  tableClipboard(data);
  assert.equal(writeSheet(data, 'markdown', options), markdown);
  assert.throws(() => tableClipboard({ ...data, rows: [[1, 2, 3]] }), /more cells/);
});

test('selecting the rendered preview includes only the table and treats markup as literal text', async () => {
  const { window } = new JSDOM('<div id="app"></div>');
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { default: TablePreview } = await import('../components/TablePreview');
  const globals = { React, window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true };
  const saved = Object.keys(globals).map(key => [key, Reflect.get(globalThis, key)] as const);
  Object.assign(globalThis, globals);
  const root = createRoot(window.document.getElementById('app')!);
  try {
    React.act(() => root.render(React.createElement(TablePreview, { sheet })));
    window.document.querySelector('button')!.click();
    const selected = window.getSelection()!.getRangeAt(0).cloneContents();
    assert.equal(selected.childNodes.length, 1);
    assert.equal(selected.querySelectorAll('table').length, 1);
    assert.equal(selected.querySelectorAll('th[scope="col"] > strong').length, sheet.headers.length);
    for (const header of selected.querySelectorAll('th')) {
      assert.equal(header.style.color, 'rgb(255, 255, 255)');
      assert.equal(header.style.fontWeight, '700');
      assert.equal(header.style.backgroundColor, 'rgb(64, 64, 64)');
    }
    for (const cell of selected.querySelectorAll<HTMLTableCellElement>('td')) {
      assert.equal(cell.style.color, 'rgb(15, 23, 42)');
    }
    assert.deepEqual([...selected.querySelectorAll('tbody tr')].map(row =>
      [...row.querySelectorAll('td')].map(cell => cell.style.backgroundColor)
    ), [Array(3).fill('rgb(255, 255, 255)'), Array(3).fill('rgb(237, 237, 237)')]);
    assert.equal(selected.querySelectorAll('img,script,button').length, 0);
    assert.deepEqual([...selected.querySelectorAll('td')].map(cell => cell.textContent),
      [...sheet.rows[0], 'false', '{"n":3}', 'null']);
  } finally {
    React.act(() => root.unmount());
    window.close();
    Object.assign(globalThis, Object.fromEntries(saved));
  }
});

test('HTML source preserves order, whitespace, literal tags and empty cells without changing the sheet', () => {
  const data: Sheet = {
    shape: 'array',
    headers: ['  <b>name</b>  ', '日本語\nlabel', 'empty'],
    rows: [['  one\t & <br>\n\n🧪  ', '</td><script>bad()</script>', ''], ['two', false]],
  };
  const original = structuredClone(data);
  const code = writeSheet(data, 'html', { delimiter: ',', maxWidth: 10, separatorEveryRow: true });
  assert.equal(code, tableClipboard(data).html);
  const document = new JSDOM(code).window.document;
  assert.equal(document.querySelectorAll('script, b').length, 0);
  assert.equal(document.querySelectorAll('thead th[scope="col"]').length, 3);
  document.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  const cells = [...document.querySelectorAll('tr')].map(row => [...row.cells].map(c => c.textContent));
  assert.deepEqual(cells, [original.headers, original.rows[0], ['two', 'false', '']]);
  assert.deepEqual(data, original);
});

test('HTML defaults to the rendered table and exposes only one view and its actions at a time', async () => {
  const { window } = new JSDOM('<div id="app"></div>');
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { default: TableOutput } = await import('../components/TableOutput');
  const globals = { React, window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true };
  const saved = Object.keys(globals).map(key => [key, Reflect.get(globalThis, key)] as const);
  Object.assign(globalThis, globals);
  const app = window.document.getElementById('app')!;
  const root = createRoot(app);
  const noop = () => {};
  const options = { delimiter: ',', separatorEveryRow: false, maxWidth: 0 } as const;
  function render(format: import('./tableConversion').TargetFormat) {
    root.render(React.createElement(TableOutput, {
      panelId: 'test', sheet, format, ...options, onDelimiter: noop, onSeparator: noop,
      onMaxWidth: noop, onReverse: noop, onFormat: render,
    }));
  }
  const button = (name: string) => [...app.querySelectorAll('button')].find(b => b.textContent === name);
  function switchFormat(value: string) {
    const select = app.querySelector('select')!;
    select.value = value;
    React.act(() => { select.dispatchEvent(new window.Event('change', { bubbles: true })); });
  }
  try {
    React.act(() => render('html'));
    const width = app.querySelector<HTMLInputElement>('input[type=number]')!;
    assert.match(width.labels![0].textContent!, /approx. characters/);
    assert.equal(width.value, '');
    assert.equal(app.querySelector('table')!.style.maxWidth, '');
    for (const chars of [60, 80, 100]) {
      React.act(() => button(String(chars))!.click());
      assert.equal(width.value, String(chars));
      assert.equal(app.querySelector('table')!.style.maxWidth, chars * 8 + 'px');
    }
    switchFormat('ascii');
    assert.equal(app.querySelector<HTMLInputElement>('input[type=number]')!.value, '');
    switchFormat('html');
    React.act(() => button('HTML code')!.click());
    assert.equal(app.querySelector('pre')!.textContent, tableClipboard(sheet, 800).html);
    React.act(() => button('Off')!.click());
    assert.equal(app.querySelector('pre')!.textContent, tableClipboard(sheet).html);
    React.act(() => button('Rendered table')!.click());
    const expected = [sheet.headers, sheet.rows[0], ['false', '{"n":3}', 'null']];
    for (const format of ['markdown', 'csv', 'box', 'ascii', 'slack', 'json', 'yaml']) {
      assert.equal(button('Rendered table')?.getAttribute('aria-pressed'), 'true');
      assert.equal(app.querySelector('pre, img, script'), null);
      assert.ok(button('Copy as table') && button('Select table'));
      assert.equal(button('Copy HTML code'), undefined);
      assert.deepEqual([...app.querySelectorAll('tr')].map(row => [...row.cells].map(c => c.textContent)), expected);
      React.act(() => button('HTML code')!.click());
      assert.equal(app.querySelector('table, img, script'), null);
      assert.equal(button('Copy as table'), undefined);
      assert.equal(button('Select table'), undefined);
      assert.ok(button('Copy HTML code'));
      assert.equal(app.querySelector('pre')!.textContent, writeSheet(sheet, 'html', options));
      switchFormat(format);
      assert.equal(app.querySelector('[aria-label="HTML view"], table'), null);
      assert.equal(button('Copy as table'), undefined);
      assert.equal(button('Preview table'), undefined);
      assert.ok(app.querySelector('[aria-label="Copy output"]'));
      assert.ok(app.querySelector('[aria-label="Download table output"]'));
      switchFormat('html');
    }
  } finally {
    React.act(() => root.unmount());
    window.close();
    Object.assign(globalThis, Object.fromEntries(saved));
  }
});

test('HTML and rich clipboard stripe logical body rows independently of headers and line breaks', () => {
  const data: Sheet = {
    shape: 'array', headers: ['Name\n& role', '<Status>'],
    rows: [['first', 'one\ntwo'], ['  Café 🧪  ', '<b>literal</b> & <br>\n\n'], ['third', ''], ['last', 'x|y']],
  };
  const original = structuredClone(data);
  const { html, plain } = tableClipboard(data);
  assert.equal(html, writeSheet(data, 'html', { delimiter: ',', maxWidth: 0, separatorEveryRow: false }));
  const doc = new JSDOM(html).window.document;
  const backgrounds = ['rgb(64, 64, 64)', 'rgb(255, 255, 255)', 'rgb(237, 237, 237)'];
  const rows = [...doc.querySelectorAll('tr')];
  assert.equal(rows.length, 5);
  rows.forEach((row, index) => {
    assert.equal(row.cells.length, 2);
    for (const cell of row.cells) {
      assert.equal(cell.style.backgroundColor, backgrounds[index === 0 ? 0 : 1 + (index - 1) % 2]);
      assert.equal(cell.style.color, index === 0 ? 'rgb(255, 255, 255)' : 'rgb(15, 23, 42)');
      if (index === 0) assert.equal(cell.style.fontWeight, '700');
    }
  });
  doc.querySelectorAll('[style]').forEach(el => el.removeAttribute('style'));
  assert.equal(doc.querySelectorAll('thead th[scope="col"] > strong').length, data.headers.length);
  assert.equal(doc.querySelector('b'), null);
  doc.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  assert.deepEqual(rows.map(row => [...row.cells].map(cell => cell.textContent)), [original.headers, ...original.rows]);
  assert.deepEqual(readSheet(plain, 'csv', '\t'), original);
  assert.deepEqual(data, original);
});

test('HTML pixel limits wrap cells without changing contents, plain text or grid widths', () => {
  const data: Sheet = { shape: 'array', headers: ['A', 'B'], rows: [['short', ''], ['x'.repeat(500), '  雪 & <br>\nnext ']] };
  const options = { delimiter: ',', separatorEveryRow: true, maxWidth: 60 } as const;
  const off = tableClipboard(data);
  assert.equal(off.html, writeSheet(data, 'html', options));
  assert.doesNotMatch(off.html, /max-width|overflow-wrap/);
  for (const htmlMaxWidthPx of [480, 584, 640, 800]) {
    const limited = { ...options, htmlMaxWidthPx };
    const { html, plain } = tableClipboard(data, htmlMaxWidthPx);
    assert.equal(html, writeSheet(data, 'html', limited));
    assert.equal(plain, off.plain);
    const doc = new JSDOM(html).window.document;
    assert.equal(doc.querySelector('table')!.style.maxWidth, htmlMaxWidthPx + 'px');
    const cells = [...doc.querySelectorAll<HTMLTableCellElement>('th, td')];
    assert.ok(cells.every(c => c.style.overflowWrap === 'anywhere'));
    doc.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    assert.deepEqual(cells.map(c => c.textContent), [...data.headers, ...data.rows.flat()]);
    assert.equal(writeSheet(data, 'ascii', limited), writeSheet(data, 'ascii', options));
  }
});
