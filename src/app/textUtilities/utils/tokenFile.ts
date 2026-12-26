import { isContainer, parseExact } from '../../../lib/exactJson';
import { parseCSV, serializeCSV } from '../../csvConverter/utils/csvParser';
import { getCell } from '../../csvConverter/utils/parsedData';

export type TokenFormat = 'keyValue' | 'json' | 'csv';

export interface Token {
  search: string;
  replace: string;
}

// Files without these first lines are read as before, so older saved files still load.
// The CSV header is quoted because an older file can start with a real search,replace pair.
const CSV_HEADER = '"search","replace"';
const QUOTED_HEADER = '#!json-pairs';

export function parseTokenFile(content: string, format: TokenFormat): Token[] {
  if (format === 'json') {
    const parsed = parseExact(content);
    if (!isContainer(parsed)) return [];
    if (Array.isArray(parsed) && parsed.every((entry) => Array.isArray(entry) && entry.length === 2)) {
      return parsed.map(([search, replace]) => ({ search: String(search), replace: String(replace) }));
    }
    return Object.entries(parsed).map(([search, value]) => ({ search, replace: String(value) }));
  }

  if (format === 'csv' && content.split(/\r?\n/, 1)[0] === CSV_HEADER) {
    return parseCSV(content).rows
      .map((row) => ({ search: String(getCell(row, 'search')), replace: String(getCell(row, 'replace')) }))
      .filter((token) => token.search);
  }

  const lines = content.split('\n').filter((line) => line.trim());

  if (format === 'csv') {
    return lines.flatMap((line) => {
      const [search, ...replaceParts] = line.split(',');
      return search ? [{ search: search.trim(), replace: replaceParts.join(',').trim() }] : [];
    });
  }

  if (lines[0]?.trim() === QUOTED_HEADER) {
    return lines.slice(1).map((line) => {
      const [search, replace] = JSON.parse(line);
      return { search: String(search), replace: String(replace) };
    });
  }

  return lines.flatMap((line) => {
    const separatorIndex = line.indexOf('=>');
    // Comments without => drop out here; a line such as #fff=>white is a pair, not a comment.
    if (separatorIndex === -1) return [];
    const search = line.substring(0, separatorIndex).trim();
    return search ? [{ search, replace: line.substring(separatorIndex + 2).trim() }] : [];
  });
}

function fitsOneLine({ search, replace }: Token): boolean {
  return [search, replace].every((value) => value === value.trim() && !/[\r\n]/.test(value))
    && `${search}=>`.indexOf('=>') === search.length;
}

export function serializeTokenFile(tokens: Token[], format: TokenFormat): string {
  const pairs = tokens.filter((token) => token.search);
  if (format === 'json') {
    const entries = pairs.map((token) => [token.search, token.replace]);
    const object = Object.fromEntries(entries);
    // Objects drop repeated keys and move number-like keys first; pairs are applied in order.
    const fitsObject = JSON.stringify(Object.entries(object)) === JSON.stringify(entries);
    return JSON.stringify(fitsObject ? object : entries, null, 2);
  }
  if (format === 'csv') {
    const rows = pairs.map(({ search, replace }) => ({ search, replace }));
    return serializeCSV({ headers: ['search', 'replace'], rows }).replace('search,replace', CSV_HEADER);
  }
  if (pairs.every(fitsOneLine)) {
    return pairs.map((token) => `${token.search}=>${token.replace}`).join('\n');
  }
  return [QUOTED_HEADER, ...pairs.map((token) => JSON.stringify([token.search, token.replace]))].join('\n');
}
