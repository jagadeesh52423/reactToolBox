import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeJwt } from './jwt';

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
