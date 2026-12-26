import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeJwt, describeTimeClaims } from './jwt';

const encode = (text: string) => Buffer.from(text).toString('base64url');
const header = encode('{"alg":"HS256"}');
const payload = encode('{"name":"José 🚀","roles":["reader"]}');

test('decodes UTF-8 objects without authenticating the signature', () => {
  const result = decodeJwt(`  ${header}.${payload}.-_8\n`);
  assert.deepEqual(result, { header: { alg: 'HS256' }, payload: { name: 'José 🚀', roles: ['reader'] } });
  assert.deepEqual(decodeJwt(`${header}.${payload}.AA`), result);
});

test('accepts an empty third part for unsecured JWTs only', () => {
  assert.deepEqual(decodeJwt(`${encode('{"alg":"none"}')}.${payload}.`).header, { alg: 'none' });
  assert.throws(() => decodeJwt(`${header}.${payload}.`), /Missing signature/);
});

test('rejects missing segments and explains unsupported encrypted tokens', () => {
  for (const token of ['', 'a.b', '.a.b', 'a..b', 'a.b.c.d']) {
    assert.throws(() => decodeJwt(token), /three parts/);
  }
  assert.throws(() => decodeJwt('a.b.c.d.e'), /JWE/);
});

test('identifies invalid Base64URL by segment', () => {
  assert.throws(() => decodeJwt(`${header}=.${payload}.AA`), /Header.*Base64URL/);
  assert.throws(() => decodeJwt(`${header}.a.AA`), /Payload.*Base64URL/);
  assert.throws(() => decodeJwt(`${header}.${payload}.+/`), /Signature.*Base64URL/);
});

test('distinguishes invalid UTF-8 from malformed JSON without exposing input', () => {
  assert.throws(() => decodeJwt(`_w.${payload}.AA`), /Header.*UTF-8/);
  assert.throws(() => decodeJwt(`${header}.${encode('private content')}.AA`),
    { message: 'Payload contains malformed JSON.' });
});

test('requires JSON objects for both segments', () => {
  assert.throws(() => decodeJwt(`${encode('null')}.${payload}.AA`), /Header.*object/);
  assert.throws(() => decodeJwt(`${header}.${encode('[]')}.AA`), /Payload.*object/);
});

test('keeps large integers in claims', () => {
  const claims = '{"id":9007199254740993}';
  assert.equal(String(decodeJwt(`${header}.${encode(claims)}.AA`).payload.id), '9007199254740993');
});

test('accepts a token as copied from a header or a wrapped line', () => {
  const token = `${header}.${payload}.AA`;
  const expected = decodeJwt(token);
  for (const pasted of [
    `Bearer ${token}`, `Authorization: Bearer ${token}`, `authorization:bearer\n${token}`, `"${token}"`,
    `'Authorization: Bearer ${token}'`, `Bearer "${token}"`, `"Authorization": "Bearer ${token}",`, `${token.slice(0, 10)}\r\n  ${token.slice(10)}`,
  ]) {
    assert.deepEqual(decodeJwt(pasted), expected, pasted);
  }
});

test('describes time claims without calling a token valid', (context) => {
  context.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  const read = (claims: string) => describeTimeClaims(decodeJwt(`${header}.${encode(claims)}.AA`).payload);
  const texts = read('{"exp":1700000000,"iat":1700000000,"nbf":1900000000}').map(({ text }) => text);
  assert.match(texts[0], /\(expired 3 years ago\)$/);
  assert.match(texts[1], /\(issued 3 years ago\)$/);
  assert.match(texts[2], /\(not valid yet, starts 3 years from now\)$/);
  assert.match(read('{"exp":1900000000}')[0].text, /\(expires 3 years from now\)$/);
  for (const odd of ['"1700000000"', '1e400', '123456789012345678901234567890', 'null', '{}', 'true']) {
    assert.deepEqual(read(`{"exp":${odd}}`), [{ claim: 'exp', text: 'not a usable date' }], odd);
  }
  assert.match(read('{"exp":1700000000000}')[0].text, /2023.* if read as milliseconds, but exp counts in seconds$/);
  assert.match(read('{"exp":253402300799}')[0].text, /\(expires 7972 years from now\)$/);
  assert.deepEqual(read('{"sub":"a"}'), []);
});
