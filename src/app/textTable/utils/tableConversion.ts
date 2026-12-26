import { tableHtml } from './tableHtml';
import { parseCSV, serializeCSV } from '../../csvConverter/utils/csvParser';
import { parseJSON, serializeJSON } from '../../csvConverter/utils/jsonToCsv';
import { formatCell, getCell, type ParsedData } from '../../csvConverter/utils/parsedData';
import { parseYAML, serializeYAML } from '../../csvConverter/utils/yamlParser';
import { parse, render } from './textTable';

export type SourceFormat = 'auto' | 'csv' | 'json' | 'yaml' | 'text';
export type TargetFormat = 'csv' | 'json' | 'yaml' | 'box' | 'ascii' | 'markdown' | 'slack' | 'html';
export type Delimiter = ',' | '\t' | ';' | '|';

export interface Sheet {
  headers: string[];
  rows: unknown[][];
  shape: 'object' | 'array' | 'raw';
  raw?: unknown;
}

interface WriteOptions {
  joinSlackLines?: boolean;
  delimiter: Delimiter;
  separatorEveryRow: boolean;
  maxWidth: number;
  htmlMaxWidthPx?: number;
}

const DEFAULT_DELIMITER: Delimiter = ',';
const DELIMITERS: Delimiter[] = ['\t', ',', ';', '|'];
const DIALECT_SAMPLE_RECORDS = 6;
const DIALECT_SAMPLE_CHARACTERS = 65_536;
const MARKDOWN_RULE = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?$/;
const GRID_BORDER = /^(?:\+(?:[-=]+\+)+|[┌╔╒┏][─━═┬┳╦╤]+[┐╗╕┓])$/;
const YAML_BLOCK = /^(?:%YAML\b|---(?:\s|$)|[-?](?:\s|$)|[&!*][^\s]|[|>](?:[+-]?[1-9]?|[1-9][+-]?)(?:\s+#.*)?[ \t]*(?:\r?\n|$))/;
const YAML_MAPPING = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^"'\r\n,:;\t|][^\r\n,:;\t|]*):(?:[ \t]|$)/;
const JSON_SCALAR = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|"(?:[^"\\\r\n]|\\.)*")$/;
const YAML_FLOW = /^(?:\[\s*)*(?:\{\s*(?:'|[^"'{}[\]:,\r\n]+:\s)|'|[&*!]|[A-Za-z][\w-]*\s*(?=[,\]]))/;

function detectDelimiter(input: string): Delimiter {
  const records: number[][] = [];
  let counts = DELIMITERS.map(() => 0);
  let quoted = false;
  let hasContent = false;

  const sampleLength = Math.min(input.length, DIALECT_SAMPLE_CHARACTERS);
  for (let index = 0; index < sampleLength && records.length < DIALECT_SAMPLE_RECORDS; index++) {
    const char = input[index];
    if (char === '"') {
      hasContent = true;
      if (quoted && input[index + 1] === '"') index++;
      else quoted = !quoted;
    } else if (!quoted && (char === '\r' || char === '\n')) {
      if (hasContent) records.push(counts);
      counts = DELIMITERS.map(() => 0);
      hasContent = false;
    } else if (!quoted) {
      const delimiter = DELIMITERS.indexOf(char as Delimiter);
      if (delimiter >= 0) counts[delimiter]++;
      if (delimiter >= 0 || char.trim()) hasContent = true;
    }
  }
  if (hasContent && records.length < DIALECT_SAMPLE_RECORDS) records.push(counts);

  let best = DEFAULT_DELIMITER;
  let bestMatches = -Infinity;
  let bestColumns = 0;
  for (const [index, delimiter] of DELIMITERS.entries()) {
    const columns = records[0]?.[index] ?? 0;
    if (columns === 0) continue;

    const matches = records.reduce((score, record) => {
      if (record[index] === columns) return score + 1;
      return record[index] > columns ? score - 2 : score - 1;
    }, 0);
    if (matches > bestMatches || (matches === bestMatches && columns > bestColumns)) {
      best = delimiter;
      bestMatches = matches;
      bestColumns = columns;
    }
  }
  return best;
}

export function detectSource(input: string): { format: Exclude<SourceFormat, 'auto'>; delimiter: Delimiter } {
  const trimmed = input.trim();
  const [header = '', rule = ''] = trimmed.split(/\r\n|\r|\n/, 2).map((line) => line.trim());
  const detected = (format: Exclude<SourceFormat, 'auto'>) => ({ format, delimiter: DEFAULT_DELIMITER });

  const borderOnly = /^[-─━═]{3,}$/.test(trimmed);
  if (borderOnly || GRID_BORDER.test(header) || /^[│┃║].*[│┃║]$/.test(header)
    || (header.includes('|') && rule.includes('|') && MARKDOWN_RULE.test(rule))) {
    return detected('text');
  }

  if (/^[\[{]/.test(trimmed)) {
    const opening = trimmed.slice(0, DIALECT_SAMPLE_CHARACTERS);
    const firstArrayValue = opening.replace(/^(?:\[\s*)+/, '');
    return detected(YAML_FLOW.test(opening) && !/^(?:true|false|null)\b/.test(firstArrayValue) ? 'yaml' : 'json');
  }
  if (JSON_SCALAR.test(trimmed)) return detected('json');
  if (YAML_BLOCK.test(trimmed) || YAML_MAPPING.test(header) || /^'(?:[^']|'')*'$/.test(trimmed)
    || (header.startsWith('#') && !/[,;\t|]/.test(header))) {
    return detected('yaml');
  }

  return { format: 'csv', delimiter: detectDelimiter(input) };
}

function assertUniqueHeaders(headers: string[]) {
  const seen = new Set<string>();
  for (const header of headers) {
    if (seen.has(header)) {
      throw new Error(`Duplicate column name ${JSON.stringify(header)}. Give each column a unique name.`);
    }
    seen.add(header);
  }
}

export function readSheet(input: string, format: Exclude<SourceFormat, 'auto'>, delimiter: Delimiter): Sheet {
  const source = input.replace(/^\uFEFF/, '');
  if (!source.trim() && !(format === 'csv' && source.includes(delimiter))) {
    throw new Error('Enter a table or structured data to convert.');
  }

  if (format === 'text') {
    const table = parse(source);
    if (!table.headers.length) throw new Error('No table found in the input.');
    assertUniqueHeaders(table.headers);
    return { ...table, shape: 'array' };
  }

  const parsed = format === 'csv' ? parseCSV(source, delimiter)
    : format === 'json' ? parseJSON(source)
    : parseYAML(source);
  if (format !== 'csv' && parsed.headers.length === 0) {
    if (!('structuredValue' in parsed)) throw new Error('Enter a YAML document to convert.');
    return { headers: [], rows: [], shape: 'raw', raw: parsed.structuredValue };
  }
  return {
    headers: parsed.headers,
    rows: parsed.rows.map((row) => parsed.headers.map((header) => getCell(row, header))),
    shape: format !== 'csv' && !Array.isArray(parsed.structuredValue) ? 'object' : 'array',
  };
}

export function cellText(value: unknown): string {
  try {
    return formatCell(value);
  } catch {
    return '[Structured value]';
  }
}

function structuredData(sheet: Sheet): ParsedData {
  if (sheet.shape === 'raw') return { headers: [], rows: [], structuredValue: sheet.raw, tabular: false };

  const { headers } = sheet;
  const rows = sheet.rows.map((row) => Object.fromEntries(
    headers.flatMap((header, index) => row[index] === undefined ? [] : [[header, row[index]]]),
  ));
  return { headers, rows, structuredValue: sheet.shape === 'object' && rows.length === 1 ? rows[0] : rows };
}

export function writeSheet(sheet: Sheet, format: TargetFormat, options: WriteOptions): string {
  assertUniqueHeaders(sheet.headers);
  if (sheet.rows.some((row) => row.length > sheet.headers.length)) {
    throw new Error('A row has more cells than the header. Add column names for the extra cells.');
  }
  if (sheet.shape === 'raw' && sheet.raw === undefined) {
    throw new Error('There is no structured data to convert.');
  }
  if (format === 'json') return serializeJSON(structuredData(sheet));
  if (format === 'yaml') return serializeYAML(structuredData(sheet));
  if (format === 'csv') return serializeCSV(structuredData(sheet), options.delimiter);
  if (sheet.shape === 'raw') throw new Error('This document has no table columns. Use JSON or YAML to preserve its structure.');

  if (format === 'html') return tableHtml(sheet, options.htmlMaxWidthPx);

  const rows = sheet.rows.map((row) => sheet.headers.map((_, index) => formatCell(row[index])));
  return render({ headers: sheet.headers, rows }, { ...options, format });
}
