import { parseCSV, serializeCSV } from './csvParser';
import { parseJSON, serializeJSON } from './jsonToCsv';
import { parseYAML, serializeYAML } from './yamlParser';
import type { Delimiter, Format } from './conversionExample';
import type { ParsedData } from './parsedData';

const PARSERS: Record<Format, (input: string, delimiter: Delimiter) => ParsedData> = {
  csv: parseCSV,
  json: parseJSON,
  yaml: parseYAML,
};

const SERIALIZERS: Record<Format, (data: ParsedData, delimiter: Delimiter) => string> = {
  csv: serializeCSV,
  json: serializeJSON,
  yaml: serializeYAML,
};

export interface ConversionInput {
  input: string;
  inputFormat: Format;
  outputFormat: Format;
}

export function hasConversionInput(input: string, format: Format, delimiter: Delimiter) {
  return Boolean(input.trim() || (format === 'csv' && input.includes(delimiter)));
}

export function convertData({ input, inputFormat, outputFormat }: ConversionInput, delimiter: Delimiter) {
  if (!hasConversionInput(input, inputFormat, delimiter)) return { output: '', rows: [], headers: [] };

  const parse = PARSERS[inputFormat];
  const serialize = SERIALIZERS[outputFormat];
  const data = parse(input, delimiter);
  return { output: serialize(data, delimiter), rows: data.rows, headers: data.headers };
}

export function reverseConversion(output: string, inputFormat: Format, outputFormat: Format, delimiter: Delimiter): ConversionInput | null {
  if (inputFormat === outputFormat || !hasConversionInput(output, outputFormat, delimiter)) return null;
  const reversed = { input: output, inputFormat: outputFormat, outputFormat: inputFormat };
  convertData(reversed, delimiter);
  return reversed;
}
