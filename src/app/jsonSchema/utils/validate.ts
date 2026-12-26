import Ajv from 'ajv';
import draft7 from 'ajv/lib/refs/json-schema-draft-07.json';

export type Issue = { path: string; message: string };
export type Validation = {
  kind: 'schema-json' | 'instance-json' | 'schema' | 'unsupported' | 'instance' | 'valid' | 'failure';
  issues: Issue[];
};

const maps = new Set(['properties', 'patternProperties', 'dependencies', 'definitions']);
const single = new Set(['not', 'additionalItems', 'additionalProperties', 'contains', 'propertyNames', 'if', 'then', 'else']);
const lists = new Set(['allOf', 'anyOf', 'oneOf']);
const annotations = new Set(['$schema', '$id', '$comment', 'title', 'description', 'default', 'examples', 'readOnly', 'writeOnly']);
const formats = new Set(['date', 'time', 'date-time', 'email', 'hostname', 'ipv4', 'ipv6', 'uri', 'uri-reference',
  'uri-template', 'regex', 'json-pointer', 'relative-json-pointer', 'uuid']);

const pointer = (key: string) => '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');

function errors(list: Ajv.ErrorObject[] = []): Issue[] {
  return list.slice(0, 100).map(error => {
    const params = error.params as Record<string, unknown>;
    const field = params.missingProperty ?? params.additionalProperty ?? error.propertyName;
    const path = error.dataPath + (typeof field === 'string' ? pointer(field) : '');
    const message = error.keyword === 'enum' ? 'Must equal one of ' + JSON.stringify(params.allowedValues)
      : error.keyword === 'const' ? 'Must equal ' + JSON.stringify(params.allowedValue)
      : error.message ?? error.keyword;
    return { path, message };
  });
}

// Walk only schema positions. Property names, defaults and enum data are arbitrary JSON.
function checkFeatures(root: unknown): Validation | undefined {
  const issues: Issue[] = [];
  const targets = new Set<string>();
  const refs: { path: string; target: string }[] = [];
  function visit(schema: unknown, path: string) {
    targets.add(path);
    if (!schema || typeof schema !== 'object') return;
    for (const [key, value] of Object.entries(schema)) {
      const at = path + pointer(key);
      const reject = (message: string) => issues.push({ path: at, message });
      if (!Object.hasOwn(draft7.properties, key) && key !== 'writeOnly') {
        reject('Unknown or unsupported Draft 7 keyword.');
      } else if (key === '$schema' && (path || !/^https?:\/\/json-schema\.org\/draft-07\/schema#?$/.test(value))) {
        reject('Only Draft 7 is supported. Declare it at the root or omit $schema.');
      } else if (key === 'writeOnly' && typeof value !== 'boolean') {
        reject('writeOnly must be a boolean.');
      } else if (key === '$id' && path) {
        reject('Nested schema identifiers are unsupported.');
      } else if (key === 'contentEncoding' || key === 'contentMediaType') {
        reject('Encoded content is not validated.');
      } else if (key === 'format' && !formats.has(value)) {
        reject('Unsupported string format.');
      } else if (key === '$ref') {
        if (!/^#(?:\/|$)/.test(value)) reject('Only local JSON Pointer references such as #/definitions/item are supported.');
        else refs.push({ path: at, target: value });
      } else if (Object.hasOwn(schema, '$ref') && !annotations.has(key) && key !== 'definitions') {
        reject('Draft 7 ignores constraints beside $ref. Combine them using allOf.');
      } else if (maps.has(key)) {
        for (const [name, child] of Object.entries(value)) {
          if (key === 'dependencies' && Array.isArray(child)) continue;
          if (name === '__proto__') issues.push({ path: at + pointer(name), message: 'Unsupported schema property name.' });
          else visit(child, at + pointer(name));
        }
      } else if (lists.has(key) || (key === 'items' && Array.isArray(value))) {
        value.forEach((child: unknown, i: number) => visit(child, at + '/' + i));
      } else if (single.has(key) || key === 'items') {
        visit(value, at);
      }
    }
  }
  visit(root, '');
  if (issues.length) return { kind: 'unsupported', issues: issues.slice(0, 100) };
  for (const ref of refs) {
    if (!targets.has(decodeURIComponent(ref.target.slice(1)))) {
      return { kind: 'schema', issues: [{ path: ref.path, message: 'Reference does not resolve to a local schema.' }] };
    }
  }
}

function problem(kind: Validation['kind'], error: unknown): Validation {
  return { kind, issues: [{ path: '', message: error instanceof Error ? error.message : 'Validation failed.' }] };
}

export function validateJson(schemaText: string, instanceText: string): Validation {
  let schema, instance;
  try { schema = JSON.parse(schemaText); } catch (error) { return problem('schema-json', error); }
  try { instance = JSON.parse(instanceText); } catch (error) { return problem('instance-json', error); }

  const ajv = new Ajv({
    allErrors: true, jsonPointers: true, strictKeywords: true, strictNumbers: true,
    ownProperties: true, format: 'full', logger: false,
  });
  let validate;
  try {
    if (!ajv.validate(draft7.$id, schema)) return { kind: 'schema', issues: errors(ajv.errors ?? []) };
    const unsupported = checkFeatures(schema);
    if (unsupported) return unsupported;
    if (schema.$schema) schema.$schema = draft7.$id;
    // Synchronous compilation has no loader. Never resolve references over the network.
    validate = ajv.compile(schema);
  } catch (error) {
    return problem('schema', error);
  }
  try {
    return validate(instance) ? { kind: 'valid', issues: [] } : { kind: 'instance', issues: errors(validate.errors ?? []) };
  } catch (error) {
    return problem('failure', error);
  }
}
