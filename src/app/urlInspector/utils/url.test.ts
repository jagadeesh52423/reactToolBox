import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectUrl, rebuildUrl, isTracker } from './url';

test('editing a parameter preserves duplicate keys, flags, encoding and the fragment', () => {
  const source = 'https://example.org:3000/a?x=1&x=2&space=a%20b&flag&empty=&?other=123#tab?z=3';
  const { base, fragment, parameters, url } = inspectUrl(source)!;
  assert.equal(url.port, '3000');
  assert.equal(parameters[5].key, '?other');
  assert.equal(rebuildUrl(base, fragment, parameters), source);
  parameters[1] = { key: 'x', value: 'a + & ✓' };
  assert.equal(rebuildUrl(base, fragment, parameters), source.replace('x=2', 'x=a+%2B+%26+%E2%9C%93'));
  assert.equal(rebuildUrl(base, fragment, []), 'https://example.org:3000/a#tab?z=3');
});

test('remove campaign parameters without touching unrelated names', () => {
  const { parameters, base, fragment } = inspectUrl('https://example.com/?utm_source=a&FBCLID=1&keep=a+b&gclid_extra=2')!;
  assert.equal(parameters[2].value, 'a b');
  assert.equal(rebuildUrl(base, fragment, parameters.filter(p => !isTracker(p))), 'https://example.com/?keep=a+b&gclid_extra=2');
  for (const invalid of ['', 'file:///tmp/test', 'invalid', '/relative']) assert.equal(inspectUrl(invalid), null);
});
