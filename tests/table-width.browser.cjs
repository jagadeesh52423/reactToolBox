// Optional browser regression. Run after npm run build with an existing Playwright
// installation on NODE_PATH. Uses a temporary context and local build files only.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');

async function openTable(t, source) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, hasTouch: true, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  page.setDefaultTimeout(8000);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    if (url.pathname === '/textTable') return route.fulfill({ path: '.next/server/app/textTable.html' });
    if (url.pathname.startsWith('/_next/static/')) return route.fulfill({ path: '.next' + url.pathname.slice(6) });
    return route.abort();
  });
  await page.addInitScript(value => localStorage.setItem('reactToolBox_textTable_input', JSON.stringify(value)), source);
  await page.goto('http://localhost/textTable');
  await page.waitForFunction(value => document.querySelector('[aria-label="Table text input"]')?.value === value, source);
  return page;
}

test('column separators resize actual headers and cells independently', async t => {
  const page = await openTable(t, 'a,b\n1,2');
  const click = name => page.getByRole('button', { name, exact: true }).click();
  await click('Process');
  const separator = n => page.getByRole('separator', { name: `Column ${n} width`, exact: true });
  const cell = n => page.getByLabel(`Row 1, column ${n}`, { exact: true });
  const header = n => page.getByLabel(`Header ${n}`, { exact: true });
  await separator(1).waitFor();
  assert.equal(await page.getByRole('slider').count(), 0);
  async function measure(action, ...widths) {
    const actual = await page.locator('[data-reorder-column]').evaluateAll(headers => headers.map((header, i) => {
      const cell = header.closest('table').tBodies[0].rows[0].cells[i + 1];
      const control = header.querySelector('[role="separator"]');
      return [header, cell, cell.querySelector('textarea')].map(el => el.getBoundingClientRect().width)
        .concat(Number(control.getAttribute('aria-valuenow')));
    }));
    t.diagnostic(action + ' ' + JSON.stringify(actual));
    assert.deepEqual(actual, widths.map(width => Array(4).fill(width)));
  }
  async function drag(n, delta, touch = false) {
    const handle = separator(n);
    const box = await handle.boundingBox();
    assert.ok(box.width >= 24 && box.height >= 40);
    assert.equal(await handle.evaluate(el => getComputedStyle(el).cursor), 'col-resize');
    const edge = await handle.evaluate(el => el.closest('th').getBoundingClientRect().right);
    assert.equal(box.x + box.width, edge);
    const x = edge - 3, y = box.y + box.height / 2;
    if (touch) {
      const session = await page.context().newCDPSession(page);
      for (const [type, touchPoints] of [
        ['touchStart', [{ x, y }]], ['touchMove', [{ x: x + delta, y }]], ['touchEnd', []],
      ]) await session.send('Input.dispatchTouchEvent', { type, touchPoints });
      await session.detach();
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + delta, y, { steps: 6 });
      await page.mouse.up();
    }
  }
  await measure('initial', 220, 220);
  await separator(1).press('ArrowRight');
  await measure('right', 228, 220);
  await separator(1).press('Shift+ArrowRight');
  await measure('shift right', 268, 220);
  await drag(1, 72);
  await measure('first drag', 340, 220);
  await drag(2, 65);
  await measure('last drag', 340, 285);
  await separator(2).press('Shift+ArrowLeft');
  await measure('last keyboard', 340, 245);
  await drag(2, -120);
  await measure('lower bound', 340, 180);
  await drag(1, 480);
  await measure('upper bound', 720, 180);
  await click('Auto-fit columns');
  await measure('short auto-fit', 180, 180);
  const long = 'abcdefghij'.repeat(10);
  await cell(1).fill(long);
  await click('Auto-fit columns');
  await measure('long auto-fit', 720, 180);
  await click('Reset widths');
  await measure('reset', 220, 220);
  assert.equal(await cell(1).inputValue(), long);
  await drag(2, 60, true);
  await measure('touch drag', 220, 280);
  assert.deepEqual(await Promise.all([header(1).inputValue(), header(2).inputValue()]), ['a', 'b']);
  await click('Show output');
  const format = page.getByLabel('Output format');
  const output = page.getByLabel('Edited table output');
  await format.selectOption('csv');
  assert.equal(await output.textContent(), `a,b\n${long},2`);
  await page.getByRole('tab', { name: /Table$/ }).click();
  await measure('return from output', 220, 280);
  await page.getByRole('button', { name: 'Drag column 1' }).dragTo(page.getByRole('button', { name: 'Drag column 2' }));
  await measure('reordered', 280, 220);
  assert.equal(await cell(2).inputValue(), long);
  await header(1).fill('edited');
  await cell(1).fill('first\nsecond');
  await click('Column 2 actions');
  await page.getByRole('menuitem', { name: 'Delete column' }).click();
  await measure('only column', 280);
  await drag(1, -36);
  await measure('only drag', 244);
  await separator(1).press('ArrowLeft');
  await measure('only keyboard', 236);
  await click('Show output');
  assert.equal(await output.textContent(), 'edited\n"first\nsecond"');
  await format.selectOption('json');
  assert.deepEqual(JSON.parse(await output.textContent()), [{ edited: 'first\nsecond' }]);
});

test('multiline sheets retain content through resize, all formats and guarded reverse actions', async t => {
  const data = [
    { 'Key\nName': 'α', Notes: 'one\n\nthree\n', Flag: false },
    { 'Key\nName': 'β', Notes: 'a\\|b & <br>\n<tag> 👩‍💻 `x`', Flag: 0 },
  ];
  const page = await openTable(t, JSON.stringify(data));
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const panel = page.getByRole('tabpanel');
  const alert = panel.getByRole('alert');
  const format = page.getByLabel('Output format');
  const output = page.getByLabel('Edited table output');
  const input = page.getByLabel('Table text input');
  await click('Process');
  await click('Show output');
  const baseline = {};
  for (const value of ['box', 'ascii', 'markdown', 'json', 'csv', 'yaml']) {
    await format.selectOption(value);
    baseline[value] = await output.textContent();
    assert.ok(baseline[value]);
  }
  await page.getByRole('tab', { name: /Table$/ }).click();
  await page.getByRole('separator', { name: 'Column 2 width' }).press('Shift+ArrowRight');
  await click('Show output');

  for (const value of ['box', 'ascii', 'markdown']) {
    await format.selectOption(value);
    assert.equal(await panel.locator('p:visible').count(), 0);
    assert.equal(await output.textContent(), baseline[value]);
    assert.equal(await alert.count(), 0);
    if (value === 'markdown') {
      assert.ok(baseline[value].includes('one<br><br>three<br>'));
      assert.ok(baseline[value].includes('a&#92;&#124;b &amp; &lt;br&gt;<br>&lt;tag&gt;'));
    } else {
      const sep = panel.getByRole('checkbox', { name: 'Separate rows' });
      assert.ok(await sep.isChecked() && await sep.isDisabled());
      const lines = baseline[value].split('\n');
      assert.equal(lines.length, 12);
      assert.match(lines[8], value === 'box' ? /^├/ : /^\+/);
      await page.getByLabel('Max width', { exact: true }).fill('16');
      const wrapped = (await output.textContent()).split('\n');
      assert.ok(wrapped.length > lines.length);
      assert.ok(wrapped.every(line => [...new Intl.Segmenter().segment(line)].length <= 16));
      await click('Off');
      assert.equal(await output.textContent(), baseline[value]);
    }
    await click('Reverse conversion');
    assert.match(await alert.innerText(), /original line breaks/);
    assert.equal(await input.inputValue(), JSON.stringify(data));
    assert.equal(await output.textContent(), baseline[value]);
  }
  await format.selectOption('slack');
  async function verifyCopy(expected, button = 'Copy output') {
    await click(button);
    await page.waitForFunction(value => navigator.clipboard.readText().then(text => text === value), expected);
  }
  const breaks = page.getByLabel('Line breaks');
  const pipes = await output.textContent();
  assert.equal(pipes.split('\n').length, 4);
  assert.ok(pipes.startsWith('| Key\\nName | Notes | Flag |\n|---|---|---|'));
  assert.ok(pipes.includes('one\\n\\nthree\\n'));
  await verifyCopy(pipes);
  const [download] = await Promise.all([page.waitForEvent('download'), click('Download table output')]);
  assert.equal(await require('node:fs/promises').readFile(await download.path(), 'utf8'), pipes);
  await verifyCopy(baseline.box, 'Copy grid for code block');
  assert.equal(await output.textContent(), pipes);
  await breaks.selectOption('join');
  const joined = await output.textContent();
  assert.ok(joined.includes('| Key Name |') && joined.includes('one  three '));
  await verifyCopy(joined);
  await format.selectOption('markdown');
  assert.equal(await output.textContent(), baseline.markdown);
  assert.equal(await breaks.count(), 0);
  await format.selectOption('slack');
  assert.equal(await output.textContent(), pipes);
  assert.equal(await alert.count(), 0);
  await format.selectOption('html');
  assert.equal(await panel.locator('th').first().textContent(), 'Key\nName');
  assert.deepEqual(await panel.locator('td').allTextContents(), data.flatMap(row => Object.values(row).map(String)));
  await click('HTML code');
  assert.match(await panel.getByLabel('HTML source').textContent(), /one<br><br>three<br>/);
  for (const value of ['csv', 'yaml', 'json']) {
    await format.selectOption(value);
    assert.equal(await output.textContent(), baseline[value]);
  }
  assert.deepEqual(JSON.parse(baseline.json), data);
  await click('Reverse conversion');
  assert.deepEqual(JSON.parse(await input.inputValue()), data);
  await click('Undo reverse');
  assert.equal(await input.inputValue(), JSON.stringify(data));
  await page.getByRole('tab', { name: /Table$/ }).click();
  const literal = 'raw ``` & | <br>\nend';
  await page.getByLabel('Row 1, column 2', { exact: true }).fill(literal);
  await click('Show output');
  await format.selectOption('box');
  const grid = await output.textContent();
  assert.ok(grid.includes('raw ``` & | <br>'));
  await format.selectOption('slack');
  const escaped = await output.textContent();
  assert.ok(escaped.includes('raw ``` & \\| <br>\\nend'));
  await verifyCopy(escaped);
  await verifyCopy(grid, 'Copy grid for code block');
  await format.selectOption('json');
  assert.equal(JSON.parse(await output.textContent())[0].Notes, literal);
});
