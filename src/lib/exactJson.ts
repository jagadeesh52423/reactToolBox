// JSON that never changes a number: one that a JS number cannot hold keeps its source text.
// Done on the text, not with context.source/JSON.rawJSON, so it works in every browser.

// Carries a number through JSON.parse/stringify in a string that no document contains by accident.
const MARK = `exact-number-${Math.random().toString(36).slice(2)}:`;
const MARKED = new RegExp(`"${MARK}([^"]+)"`, 'g');

export class ExactNumber {
  constructor(readonly source: string) {}
  toString() {
    return this.source;
  }
  /** js-yaml turns a mapping key into text only if it is no plain object. */
  get [Symbol.toStringTag]() {
    return 'ExactNumber';
  }
  /** Only stringifyExact turns this back into a number. */
  toJSON() {
    return MARK + this.source;
  }
}

/** An object or array, as opposed to a primitive JSON value (ExactNumber included). */
export function isContainer<T>(value: T): value is Exclude<T & object, ExactNumber> {
  return value !== null && typeof value === 'object' && !(value instanceof ExactNumber);
}

// The decimal value of a number's text, so that 1.50, 15e-1 and 1.5 are equal.
function canonical(text: string): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text);
  if (!match) return text;
  const [, sign, whole, fraction = '', exponent = '0'] = match;
  const digits = (whole + fraction).replace(/^0+/, '');
  if (!digits) return '0';
  let end = digits.length;
  while (digits[end - 1] === '0') end--;
  return `${sign}${digits.slice(0, end)}e${Number(exponent) - fraction.length + digits.length - end}`;
}

function isRounded(source: string): boolean {
  const printed = String(Number(source));
  return printed !== source && canonical(printed) !== canonical(source);
}

// Also keeps the sign of -0, and long integers that would print as 1e+21.
function needsText(source: string): boolean {
  const value = Number(source);
  return isRounded(source) || Object.is(value, -0) || (Math.abs(value) >= 1e21 && /^-?\d+$/.test(source));
}

/** The number as an ExactNumber if a JS number cannot hold it. Takes the text of a JSON number. */
export function toExact(source: string): ExactNumber | null {
  return needsText(source) ? new ExactNumber(source) : null;
}

const isNumberCode = (code: number) =>
  (code >= 48 && code <= 57) || code === 45 || code === 46 || code === 43 || code === 101 || code === 69; // 0-9 - . + e E

/** Start and end of each number in JSON text that passes the test. */
function findNumbers(text: string, test: (source: string) => boolean): [number, number][] {
  const found: [number, number][] = [];
  // Scanned by hand: a regular expression overflows the stack on a string with millions of escapes.
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 34) { // "
      while (++i < text.length && text.charCodeAt(i) !== 34) if (text.charCodeAt(i) === 92) i++; // \
    } else if (code === 45 || (code >= 48 && code <= 57)) {
      const start = i;
      while (isNumberCode(text.charCodeAt(i + 1))) i++;
      if (test(text.slice(start, i + 1))) found.push([start, i + 1]);
    }
  }
  return found;
}

/** True when both are numbers with the same decimal value. */
export function sameNumber(a: unknown, b: unknown): boolean {
  const isNumber = (value: unknown) => typeof value === 'number' || value instanceof ExactNumber;
  return isNumber(a) && isNumber(b) && canonical(String(a)) === canonical(String(b));
}

// Not a JSON.parse reviver, which fails on nesting that JSON.parse itself accepts.
function restore(value: unknown): unknown {
  if (typeof value === 'string') return value.startsWith(MARK) ? new ExactNumber(value.slice(MARK.length)) : value;
  if (isContainer(value)) {
    const items = value as Record<string, unknown>;
    for (const key of Object.keys(items)) items[key] = restore(items[key]);
  }
  return value;
}

/** JSON.parse, except that numbers it would change come back as ExactNumber. */
export function parseExact(text: string): unknown {
  const plain = JSON.parse(text); // Validates first, so errors and positions are the native ones.
  const numbers = findNumbers(text, needsText);
  if (!numbers.length) return plain;
  let marked = '';
  let end = 0;
  for (const [start, next] of numbers) {
    marked += `${text.slice(end, start)}"${MARK}${text.slice(start, next)}"`;
    end = next;
  }
  return restore(JSON.parse(marked + text.slice(end)));
}

/** JSON.stringify for values from parseExact. */
export function stringifyExact(value: unknown, indent?: number, replacer?: (key: string, value: unknown) => unknown): string {
  return JSON.stringify(value, replacer, indent).replace(MARKED, '$1');
}

/** For consumers that must use plain JSON.parse, so that they can warn. */
export function hasRoundedNumbers(text: string): boolean {
  return findNumbers(text, isRounded).length > 0;
}
