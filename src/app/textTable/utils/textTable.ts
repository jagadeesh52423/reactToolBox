export interface Table {
  headers: string[];
  rows: string[][];
}

export type OutputFormat = 'box' | 'ascii' | 'markdown' | 'csv';

export interface RenderOptions {
  format: OutputFormat;
  separatorEveryRow: boolean;
}

const BOX_VERTICAL = /[│┃║]/;
const BORDER_LINE = /^[┌┬┐├┼┤└┴┘─━═╞╪╡╔╦╗╠╬╣╚╩╝╒╤╕╘╧╛╟╫╢+\-=:|│║]+$/;
const MARKDOWN_SEPARATOR = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;

function splitCells(line: string, isMarkdown: boolean): string[] {
  const parts = isMarkdown ? line.trim().split(/(?<!\\)\|/) : line.split(BOX_VERTICAL.test(line) ? BOX_VERTICAL : '|');
  if (parts.length > 1 && parts[0].trim() === '') parts.shift();
  if (parts.length > 1 && parts[parts.length - 1].trim() === '') parts.pop();
  return parts.map((cell) => (isMarkdown ? cell.replace(/\\\|/g, '|') : cell).trim());
}

function mergeLines(cellLines: string[][], columnCount: number): string[] {
  return Array.from({ length: columnCount }, (_, col) =>
    cellLines.map((cells) => cells[col] ?? '').filter(Boolean).join(' '),
  );
}

function normalize(headers: string[], rows: string[][]): Table {
  const width = Math.max(headers.length, ...rows.map((row) => row.length));
  const pad = (cells: string[]) => Array.from({ length: width }, (_, i) => cells[i] ?? '');
  return { headers: pad(headers), rows: rows.map(pad) };
}

function isBorder(line: string): boolean {
  const trimmed = line.trim();
  return !/\s/.test(trimmed) && BORDER_LINE.test(trimmed) && /[─━═-]/.test(trimmed);
}

export function parse(text: string): Table {
  const lines = text.split(/\r?\n/).map((line) => line.trimEnd()).filter((line) => line.trim() !== '');
  if (lines.length === 0) return { headers: [], rows: [] };

  if (lines.length > 1 && !/[┌├└+]/.test(lines[0]) && MARKDOWN_SEPARATOR.test(lines[1].trim())) {
    const [headerLine, , ...rest] = lines;
    return normalize(splitCells(headerLine, true), rest.map((line) => splitCells(line, true)));
  }

  // Content lines between border lines form one logical row; a border-free body means one row per line.
  const blocks: string[][][] = [[]];
  let sawBorder = false;
  for (const line of lines) {
    if (isBorder(line)) {
      sawBorder = true;
      if (blocks[blocks.length - 1].length > 0) blocks.push([]);
    } else {
      blocks[blocks.length - 1].push(splitCells(line, false));
    }
  }
  if (blocks[blocks.length - 1].length === 0) blocks.pop();
  if (blocks.length === 0) return { headers: [], rows: [] };
  if (!sawBorder) {
    const [headerLine, ...rest] = blocks[0];
    return normalize(headerLine, rest);
  }

  const columnCount = Math.max(...blocks.flat().map((cells) => cells.length));
  const [headerBlock, ...bodyBlocks] = blocks;
  // ponytail: a single bordered body block is read as line-per-row, so a lone multi-line data row splits; fine for real tables.
  const rowBlocks = bodyBlocks.length === 1 ? bodyBlocks[0].map((cells) => [cells]) : bodyBlocks;
  return normalize(
    mergeLines(headerBlock, columnCount),
    rowBlocks.map((block) => mergeLines(block, columnCount)),
  );
}

// ponytail: width = code-point count; CJK/emoji double-width cells will misalign, add an East-Asian-width table if needed.
const displayWidth = (value: string) => [...value].length;

const BOX = { top: '┌┬┐', middle: '├┼┤', bottom: '└┴┘', horizontal: '─', vertical: '│' };
const ASCII = { top: '+++', middle: '+++', bottom: '+++', horizontal: '-', vertical: '|' };

function renderGrid(table: Table, separatorEveryRow: boolean, chars: typeof BOX): string {
  const widths = table.headers.map((header, col) =>
    Math.max(1, displayWidth(header), ...table.rows.map((row) => displayWidth(row[col] ?? ''))),
  );
  const border = ([left, cross, right]: string) =>
    left + widths.map((width) => chars.horizontal.repeat(width + 2)).join(cross) + right;
  const line = (cells: string[]) =>
    chars.vertical +
    widths.map((width, col) => ` ${cells[col] ?? ''}${' '.repeat(width - displayWidth(cells[col] ?? ''))} `).join(chars.vertical) +
    chars.vertical;

  const out = [border(chars.top), line(table.headers)];
  if (table.rows.length > 0) out.push(border(chars.middle));
  table.rows.forEach((row, index) => {
    if (separatorEveryRow && index > 0) out.push(border(chars.middle));
    out.push(line(row));
  });
  out.push(border(chars.bottom));
  return out.join('\n');
}

function renderMarkdown(table: Table): string {
  const line = (cells: string[]) => `| ${cells.map((cell) => cell.replace(/\|/g, '\\|')).join(' | ')} |`;
  return [line(table.headers), `|${table.headers.map(() => ' --- ').join('|')}|`, ...table.rows.map(line)].join('\n');
}

function renderCsv(table: Table): string {
  const escape = (cell: string) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);
  return [table.headers, ...table.rows].map((cells) => cells.map(escape).join(',')).join('\n');
}

export function render(table: Table, options: RenderOptions): string {
  if (table.headers.length === 0) return '';
  switch (options.format) {
    case 'markdown':
      return renderMarkdown(table);
    case 'csv':
      return renderCsv(table);
    case 'ascii':
      return renderGrid(table, options.separatorEveryRow, ASCII);
    default:
      return renderGrid(table, options.separatorEveryRow, BOX);
  }
}
