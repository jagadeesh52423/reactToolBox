// Case transformation functions
export function toUpperCase(text: string): string {
  return text.toUpperCase();
}

export function toLowerCase(text: string): string {
  return text.toLowerCase();
}

// Splits on whitespace, _ - . / and case changes (helloWorld, XMLHttp); other punctuation stays in the word.
function splitWords(text: string): string[] {
  return text
    .replace(/([\p{Ll}\p{N}]\p{M}*)(?=\p{Lu})/gu, '$1 ')
    .replace(/(\p{Lu}\p{M}*)(?=\p{Lu}\p{M}*\p{Ll})/gu, '$1 ')
    .split(/[\s_./-]+/u)
    .filter(Boolean);
}

// Each line is converted on its own, so a list of names stays a list.
function convertLines(text: string, convert: (words: string[]) => string): string {
  return text.replace(/[^\r\n]+/g, (line) => convert(splitWords(line)));
}

function capitalize(word: string): string {
  return word.toLowerCase().replace(/(?<![\p{L}\p{M}\p{N}]['’]?)\p{L}/gu, (letter) => letter.toUpperCase());
}

export function toTitleCase(text: string): string {
  return text.replace(
    /([\p{L}\p{N}_])(\S*)/gu,
    (_, first: string, rest: string) => first.toUpperCase() + rest.toLowerCase()
  );
}

export function toCamelCase(text: string): string {
  return convertLines(text, (words) =>
    words.map((word, index) => index === 0 ? word.toLowerCase() : capitalize(word)).join('')
  );
}

export function toPascalCase(text: string): string {
  return convertLines(text, (words) => words.map(capitalize).join(''));
}

export function toSnakeCase(text: string): string {
  return convertLines(text, (words) => words.join('_')).toLowerCase();
}

export function toKebabCase(text: string): string {
  return convertLines(text, (words) => words.join('-')).toLowerCase();
}

export function toSentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

export function toConstantCase(text: string): string {
  return convertLines(text, (words) => words.join('_')).toUpperCase();
}

export function toDotCase(text: string): string {
  return convertLines(text, (words) => words.join('.')).toLowerCase();
}

export function toPathCase(text: string): string {
  return convertLines(text, (words) => words.join('/')).toLowerCase();
}

export function toAlternatingCase(text: string): string {
  return text
    .split('')
    .map((char, index) => index % 2 === 0 ? char.toLowerCase() : char.toUpperCase())
    .join('');
}

export function toInverseCase(text: string): string {
  return text
    .split('')
    .map(char => char === char.toUpperCase() ? char.toLowerCase() : char.toUpperCase())
    .join('');
}

// Formatting functions
export function trimWhitespace(text: string): string {
  return text.trim();
}

export function removeExtraSpaces(text: string): string {
  return text
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .trim();
}

// Keeps the text's line ending, and whether it ends with one.
function editLines(text: string, edit: (lines: string[]) => string[]): string {
  const lineEnd = text.match(/\r?\n/)?.[0] ?? '\n';
  const endsWithBreak = /\n$/.test(text);
  const lines = edit(text.replace(/\r?\n$/, '').split(/\r?\n/));
  return lines.join(lineEnd) + (endsWithBreak && lines.length ? lineEnd : '');
}

export function sortLines(text: string): string {
  const { compare } = new Intl.Collator(undefined, { numeric: true });
  return editLines(text, (lines) => lines.sort(compare));
}

export function removeDuplicateLines(text: string): string {
  return editLines(text, (lines) => [...new Set(lines)]);
}

export function removeEmptyLines(text: string): string {
  return editLines(text, (lines) => lines.filter((line) => line.trim()));
}

// Encoding functions
export function encodeURL(text: string): string {
  return encodeURIComponent(text);
}

export function decodeURL(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return 'Error decoding URL: Invalid encoding';
  }
}

// Counting functions
export function countCharacters(text: string): number {
  return text.length;
}

export function countWords(text: string): number {
  if (!text.trim()) return 0;
  return text.trim().split(/\s+/).length;
}

export function countLines(text: string): number {
  if (!text) return 0;
  return text.split('\n').length;
}
