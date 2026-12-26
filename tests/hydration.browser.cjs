// After npm run build, run with Playwright on NODE_PATH using node --test tests/hydration.browser.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');

test('tool counters hydrate when the browser uses Arabic digits', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: 'ar-EG' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/hydration|hydrating|Minified React error #418/i.test(message.text())) errors.push(message.text());
  });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    if (route.request().isNavigationRequest()) {
      return route.fulfill({ path: '.next/server/app' + url.pathname + '.html' });
    }
    if (url.pathname.startsWith('/_next/static/')) return route.fulfill({ path: '.next' + url.pathname.slice(6) });
    return route.abort();
  });

  for (const tool of ['htmlFormatter', 'textUtilities', 'regexTester']) {
    await page.goto('http://localhost/' + tool);
    // The consent banner appears only after React effects run.
    await page.getByRole('button', { name: 'Decline', exact: true }).waitFor({ timeout: 8000 });
    assert.deepEqual(errors, [], tool + ': ' + errors.join('\n'));
  }
});
