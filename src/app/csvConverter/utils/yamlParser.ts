import yaml from 'js-yaml';
import { ExactNumber, toExact } from '../../../lib/exactJson';
import { createStructuredData, getStructuredValue, type ParsedData } from './parsedData';

// Missing from @types/js-yaml.
const { int, float, timestamp } = (yaml as unknown as { types: Record<'int' | 'float' | 'timestamp', yaml.Type & { options: yaml.TypeConstructorOptions }> }).types;

/** A YAML number as JSON writes it, such as 0x1f, +7, 007 or .5; null for anything else. */
function jsonNumber(text: string): string | null {
  const [, sign, digits] = /^([-+]?)(0(?:b[01]+|o[0-7]+|x[\dA-Fa-f]+))$/.exec(text) ?? [];
  if (digits) return `${sign === '-' ? '-' : ''}${BigInt(digits)}`;
  const match = /^(-|\+)?(\d*)(?:\.(\d*))?(e[-+]?\d+)?$/i.exec(text);
  // Like js-yaml: a sign needs a digit before the point.
  if (!match || !(match[2] || (match[3] && !match[1]))) return null;
  const [, minus, whole, fraction, exponent = ''] = match;
  return `${minus === '-' ? '-' : ''}${whole.replace(/^0+(?=\d)/, '') || '0'}${fraction ? `.${fraction}` : ''}${exponent}`;
}

const exactNumber = (text: string) => {
  const source = jsonNumber(text);
  return source === null ? null : toExact(source);
};

// js-yaml's own types, except that a number they would change becomes an ExactNumber,
// and a date a String object, which YAML output leaves unquoted, unlike a string.
const SCHEMA = yaml.DEFAULT_SCHEMA.extend({
  implicit: [
    new yaml.Type('tag:yaml.org,2002:timestamp', { ...timestamp.options, construct: (text) => new String(text), instanceOf: String, represent: String }),
    new yaml.Type('tag:yaml.org,2002:int', { ...int.options, construct: (text) => exactNumber(text) ?? int.construct(text) }),
    new yaml.Type('tag:yaml.org,2002:float', {
      ...float.options,
      // js-yaml reads a number beyond the largest JS number, such as 1e400, as a string.
      resolve: (text) => float.resolve(text) || (text !== null && jsonNumber(text) !== null),
      construct: (text) => exactNumber(text) ?? float.construct(text),
      predicate: (value) => value instanceof ExactNumber || float.predicate!(value),
      represent: (value) => value instanceof ExactNumber ? value.source : (float.represent as (value: object, style: string) => string)(value, 'lowercase'),
    }),
  ],
});

export function parseYAML(text: string): ParsedData {
  const value: unknown = yaml.load(text, { schema: SCHEMA });
  return value === undefined ? { headers: [], rows: [] } : createStructuredData(value);
}

export function serializeYAML(data: ParsedData): string {
  return yaml.dump(getStructuredValue(data), { schema: SCHEMA, lineWidth: -1 });
}
