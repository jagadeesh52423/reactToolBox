import { parseExact } from '../../../lib/exactJson';
import { createStructuredData, getStructuredValue, stringifyJSON, type ParsedData } from './parsedData';

export function parseJSON(text: string): ParsedData {
  if (!text.trim()) return { headers: [], rows: [] };

  let value: unknown;
  try {
    value = parseExact(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Check the input syntax.';
    throw new Error(`Invalid JSON. ${detail}`);
  }

  return createStructuredData(value);
}

export function serializeJSON(data: ParsedData): string {
  return stringifyJSON(getStructuredValue(data), 2);
}
