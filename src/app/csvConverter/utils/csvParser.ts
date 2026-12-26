import { formatCell, getCell, type DataRow, type ParsedData } from './parsedData';

export type { ParsedData } from './parsedData';

interface CsvRecord {
  line: number;
  fields: string[];
}

function* readRecords(text: string, delimiter: string): Generator<CsvRecord> {
  let state: 'unquoted' | 'quoted' | 'closed' = 'unquoted';
  let fields: string[] = [];
  let field = '';
  let line = 1;
  let recordLine = 1;

  const finishField = () => {
    fields.push(state === 'closed' ? field : field.trim());
    field = '';
    state = 'unquoted';
  };

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    const newline = char === '\n' || char === '\r';

    if (state === 'quoted') {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        state = 'closed';
      } else {
        field += char;
        if (newline && (char !== '\r' || text[index + 1] !== '\n')) line++;
      }
      continue;
    }

    if (char === delimiter) {
      finishField();
    } else if (newline) {
      if (fields.length > 0 || field.trim() || state === 'closed') {
        finishField();
        yield { line: recordLine, fields };
      }
      field = '';
      fields = [];
      if (char === '\r' && text[index + 1] === '\n') index++;
      line++;
      recordLine = line;
    } else if (state === 'closed') {
      throw new Error(`CSV line ${line}, column ${fields.length + 1} has text after a closing quote. Add a delimiter or escape the quote with "".`);
    } else if (char === '"') {
      if (field.length > 0) {
        throw new Error(`CSV line ${line}, column ${fields.length + 1} has a quote in an unquoted field. Quote the entire field and write embedded quotes as "".`);
      }
      state = 'quoted';
    } else {
      field += char;
    }
  }

  if (state === 'quoted') {
    throw new Error(`CSV record starting on line ${recordLine}, column ${fields.length + 1} has an unclosed quote. Add a closing double quote.`);
  }
  if (fields.length > 0 || field.trim() || state === 'closed') {
    finishField();
    yield { line: recordLine, fields };
  }
}

export function parseCSV(text: string, delimiter = ','): ParsedData {
  const records = readRecords(text.replace(/^\uFEFF/, ''), delimiter);
  const first = records.next();
  if (first.done) return { headers: [], rows: [] };

  const { fields: headers, line } = first.value;
  const seen = new Set<string>();
  for (const header of headers) {
    if (seen.has(header)) {
      throw new Error(`CSV line ${line} has duplicate header ${JSON.stringify(header)}. Give each column a unique name.`);
    }
    seen.add(header);
  }

  const rows: DataRow[] = [];
  for (const record of records) {
    if (record.fields.length > headers.length) {
      throw new Error(`CSV line ${record.line} has ${record.fields.length} fields but the header has ${headers.length}. Remove extra fields or add column headers.`);
    }
    rows.push(Object.fromEntries(headers.map((header, index) => [header, record.fields[index] ?? ''])));
  }

  return { headers, rows };
}

export function serializeCSV(data: ParsedData, delimiter = ','): string {
  const { headers, rows } = data;
  if (data.tabular === false) {
    throw new Error('CSV requires an object or an array of objects. Use JSON or YAML for other data.');
  }
  if (headers.length === 0) {
    if (rows.length > 0) {
      throw new Error('CSV needs at least one column. Add a field to an object or use JSON or YAML.');
    }
    return '';
  }

  const escapeField = (value: string): string => {
    if (
      (value === '' && headers.length === 1) ||
      value !== value.trim() ||
      value.includes(delimiter) ||
      /["\n\r]/.test(value)
    ) {
      return '"' + value.replace(/"/g, '""') + '"';
    }
    return value;
  };

  const headerLine = headers.map(escapeField).join(delimiter);
  const dataLines = rows.map((row) =>
    headers.map((header) => escapeField(formatCell(getCell(row, header)))).join(delimiter)
  );
  return [headerLine, ...dataLines].join('\n');
}
