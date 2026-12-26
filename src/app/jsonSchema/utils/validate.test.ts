import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateJson } from './validate';

function check(schema: unknown, data: unknown) {
  return validateJson(JSON.stringify(schema), JSON.stringify(data));
}

test('distinguishes malformed JSON, broken schemas and document errors', () => {
  assert.equal(validateJson('{', '{}').kind, 'schema-json');
  assert.equal(validateJson('{}', '[').kind, 'instance-json');
  const broken = check({ properties: { code: { type: 'invalid' } } }, {});
  assert.equal(broken.kind, 'schema');
  assert.equal(broken.issues[0].path, '/properties/code/type');
  assert.equal(check({ type: 'integer' }, '1').kind, 'instance');
  assert.equal(check(true, null).kind, 'valid');
  assert.equal(check(false, 1).kind, 'instance');
});

test('reports all failing array paths including missing and unexpected escaped property names', () => {
  const result = check({ type: 'array', items: {
    type: 'object', properties: { 'a/b': { type: 'number' }, 'x~y': { type: 'string' } },
    required: ['x~y'], additionalProperties: false,
  } }, [{ 'a/b': false, 'extra/key': 1 }, {}]);
  assert.equal(result.kind, 'instance');
  assert.deepEqual(result.issues.map(i => i.path).sort(), ['/0/a~1b', '/0/extra~1key', '/0/x~0y', '/1/x~0y']);
});

test('supports Draft 7 conditionals, full formats, local references and boolean subschemas', () => {
  const schema = {
    $schema: 'https://json-schema.org/draft-07/schema#',
    definitions: { contact: { type: 'string', format: 'email' } },
    if: { required: ['notify'], properties: { notify: { const: true } } },
    then: { required: ['address'], properties: { address: { $ref: '#/definitions/contact' } } },
    else: { properties: { address: false } },
  };
  assert.equal(check(schema, { notify: true, address: 'test@example.org' }).kind, 'valid');
  assert.equal(check(schema, { notify: true, address: 'test' }).kind, 'instance');
  assert.equal(check(schema, { notify: false, address: null }).kind, 'instance');
});

test('rejects unsupported features even inside unused definitions and never loads external refs', () => {
  for (const schema of [
    { $schema: 'https://json-schema.org/draft/2020-12/schema' },
    { definitions: { unused: { $ref: 'https://example.invalid/schema' } } },
    { properties: { next: { $ref: 'other.json' } } },
    { $ref: '#', minimum: 5 }, { $async: true }, { prefixItems: [{}] },
    { contentEncoding: 'base64' }, { format: 'custom' }, { items: { typo: 1 } },
    { allOf: [{ properties: { key: { $id: 'urn:test' } } }] },
  ]) assert.equal(check(schema, {}).kind, 'unsupported', JSON.stringify(schema));
  assert.equal(check({ $ref: '#/definitions/missing' }, {}).kind, 'schema');
});

test('property names and literal objects are data, not schema keywords', () => {
  const literal = { $ref: 'https://example.invalid', unknown: true };
  assert.equal(check({ properties: { $ref: { const: literal } }, default: literal }, { $ref: literal }).kind, 'valid');
  assert.equal(check({ type: 'object', required: ['constructor'] }, {}).kind, 'instance');
});
