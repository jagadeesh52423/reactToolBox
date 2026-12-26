import { serializeCSV } from './csvParser';
import { serializeJSON } from './jsonToCsv';
import { serializeYAML } from './yamlParser';
import type { ParsedData } from './parsedData';

export type Format = 'csv' | 'json' | 'yaml';
export type Delimiter = ',' | '\t' | ';' | '|';

const EXAMPLE: ParsedData = {
  headers: ['service', 'environment', 'status'],
  rows: [
    { service: 'API', environment: 'production', status: 'healthy' },
    { service: 'Worker', environment: 'staging', status: 'paused' },
  ],
};

export function getConversionExample(format: Format, delimiter: Delimiter) {
  switch (format) {
    case 'csv': return serializeCSV(EXAMPLE, delimiter);
    case 'json': return serializeJSON(EXAMPLE);
    case 'yaml': return serializeYAML(EXAMPLE);
  }
}
