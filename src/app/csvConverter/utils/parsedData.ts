import { stringifyExact } from '../../../lib/exactJson';

export type DataRow = Record<string, unknown>;

export interface ParsedData {
  headers: string[];
  rows: DataRow[];
  structuredValue?: unknown;
  tabular?: boolean;
}

function isRecord(value: unknown): value is DataRow {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

export function createStructuredData(value: unknown): ParsedData {
  const items = Array.isArray(value) ? value : [value];
  if (!items.every(isRecord)) {
    return { headers: [], rows: [], structuredValue: value, tabular: false };
  }

  const headers = new Set<string>();
  for (const row of items) {
    for (const key of Object.keys(row)) {
      headers.add(key);
    }
  }

  return { headers: [...headers], rows: items, structuredValue: value };
}

export function getStructuredValue(data: ParsedData): unknown {
  return 'structuredValue' in data ? data.structuredValue : data.rows;
}

export function getCell(row: DataRow, header: string): unknown {
  return Object.prototype.hasOwnProperty.call(row, header) ? row[header] : undefined;
}

export function stringifyJSON(value: unknown, spaces?: number): string {
  return stringifyExact(value, spaces, (_key, item) => {
    if (typeof item === 'number' && !Number.isFinite(item)) {
      throw new Error('JSON cannot represent NaN or Infinity. Use YAML or replace the value.');
    }
    return item;
  });
}

export function formatCell(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value === 'object' && !(value instanceof String)) return stringifyJSON(value);
  return String(value);
}
