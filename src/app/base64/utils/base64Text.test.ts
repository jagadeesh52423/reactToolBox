import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeBase64Bytes, decodeBase64Text, decodedFileName, encodeBase64Text, isBase64Text } from './base64Text';

test('auto-detection requires Base64 that decodes to valid UTF-8', () => {
  assert.equal(isBase64Text('Y2Fmw6k='), true);
  assert.equal(isBase64Text('test'), false);
  assert.equal(isBase64Text('/w=='), false);
  assert.equal(isBase64Text(''), false);
});

test('manual decoding returns Unicode text and rejects malformed input', () => {
  assert.equal(decodeBase64Text('Y2Fm\nw6k='), 'café');
  assert.throws(() => decodeBase64Text('/w=='), TypeError);
  assert.throws(() => decodeBase64Text('hello!'));
});

test('encoding preserves whitespace, emoji and the Unicode BOM on round trips', () => {
  for (const text of ['  \n\t', '\uFEFFcafé 🚀', '~!% ➕']) {
    assert.equal(decodeBase64Text(encodeBase64Text(text)), text);
  }
  assert.equal(encodeBase64Text('café'), 'Y2Fmw6k=');
});

test('auto-detection accepts line-wrapped input but not short fragments or prose', () => {
  assert.equal(isBase64Text('SGVsbG8g\r\nd29ybGQ='), true);
  assert.equal(decodeBase64Text('SGVsbG8g\r\nd29ybGQ='), 'Hello world');
  assert.equal(isBase64Text('ab'), false);
  assert.equal(isBase64Text('abc'), false);
  assert.equal(isBase64Text('B2'), false);
  assert.equal(isBase64Text('feeding'), false);
  assert.equal(isBase64Text('SGVs bG8='), false);
  assert.equal(isBase64Text('this\nis\nfine'), false);
});

test('auto-detection still accepts unpadded Base64', () => {
  for (const input of ['aGk', 'SGVsbG8', 'dXNlcjpwYXNzd29yZA', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'SGVsbG8g\nd29ybGQ']) {
    assert.equal(isBase64Text(input), true, input);
  }
});

test('auto-detection stays fast on long runs of spaces', () => {
  const startedAt = performance.now();
  assert.equal(isBase64Text(`a${' '.repeat(100_000)}b`), false);
  assert.ok(performance.now() - startedAt < 1000);
});

test('decodes URL-safe input and data URLs, and tells binary content from invalid input', () => {
  assert.equal(decodeBase64Text('Pz8_'), '???');
  assert.equal(decodeBase64Text('data:text/plain;base64,aGVsbG8='), 'hello');
  assert.throws(() => decodeBase64Text('iVBORw0KGgo='), TypeError);
  for (const input of ['a+b_', 'hello!']) {
    assert.throws(() => decodeBase64Text(input), { name: 'InvalidCharacterError' });
  }
});

test('auto-detection knows data URLs and common files, but not words or numbers', () => {
  assert.equal(isBase64Text('data:text/plain;base64,aGVsbG8='), true);
  assert.equal(isBase64Text('iVBORw0KGgo='), true);
  for (const input of ['12345678', 'password', 'user_name', 'well-known', '2024-01-15', 'Pz8_',
    'data:text/plain;base64,aGk= is a data URL', 'H4sI=abc']) {
    assert.equal(isBase64Text(input), false, input);
  }
});

test('keeps the exact bytes of binary content and names the file by its first bytes', () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);
  assert.deepEqual(decodeBase64Bytes(Buffer.from(bytes).toString('base64url')), bytes);
  for (const [start, name] of [
    ['\x89PNG\r\n\x1a\n', 'png'], ['\xff\xd8\xff', 'jpg'], ['GIF87a', 'gif'], ['GIF89a', 'gif'],
    ['%PDF-', 'pdf'], ['PK\x03\x04', 'zip'], ['\x1f\x8b\x08', 'gz'], ['\x89PN', 'bin'], ['', 'bin'],
  ]) {
    assert.equal(decodedFileName(Buffer.from(start, 'latin1')), `decoded.${name}`, name);
  }
});
