export interface Table {
  headers: string[];
  rows: string[][];
}

export type OutputFormat = 'box' | 'ascii' | 'markdown' | 'slack' | 'csv';

export interface RenderOptions {
  format: OutputFormat;
  joinSlackLines?: boolean;
  separatorEveryRow: boolean;
  /** Max total table width in characters for box/ascii; 0/undefined = no limit. */
  maxWidth?: number;
}

const BOX_VERTICAL = /[│┃║]/;
const BORDER_LINE = /^[┌┬┐├┼┤└┴┘┏┳┓┣╋┫┗┻┛─━═╞╪╡╔╦╗╠╬╣╚╩╝╒╤╕╘╧╛╟╫╢+\-=:|│┃║]+$/;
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
  const width = rows.reduce((widest, row) => Math.max(widest, row.length), headers.length);
  const pad = (cells: string[]) => Array.from({ length: width }, (_, i) => cells[i] ?? '');
  return { headers: pad(headers), rows: rows.map(pad) };
}

function isBorder(line: string): boolean {
  const trimmed = line.trim();
  return !/\s/.test(trimmed) && BORDER_LINE.test(trimmed) && /[─━═=-]/.test(trimmed);
}

export function parse(text: string): Table {
  const lines = text.split(/\r\n|\r|\n/).map((line) => line.trimEnd()).filter((line) => line.trim() !== '');
  if (lines.length === 0) return { headers: [], rows: [] };

  const startsWithGridBorder = /^[┌╔╒┏+]/.test(lines[0].trimStart()) && isBorder(lines[0]);
  if (lines.length > 1 && !startsWithGridBorder && MARKDOWN_SEPARATOR.test(lines[1].trim())) {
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

  const columnCount = blocks.reduce((widest, block) => (
    block.reduce((width, cells) => Math.max(width, cells.length), widest)
  ), 0);
  const [headerBlock, ...bodyBlocks] = blocks;
  // A double header rule identifies wrapped output, even with only one body row.
  const wrapped = lines.some(line => /^[╞+][═=╪+]+[╡+]$/.test(line.trim()));
  const rowBlocks = bodyBlocks.length === 1 && !wrapped ? bodyBlocks[0].map((cells) => [cells]) : bodyBlocks;
  return normalize(
    mergeLines(headerBlock, columnCount),
    rowBlocks.map((block) => mergeLines(block, columnCount)),
  );
}

// Keep the existing code-point width for single-line tables. Actual glyph widths depend on the viewer.
const displayWidth = (value: string) => [...value].length;

const BOX = { top: '┌┬┐', middle: '├┼┤', bottom: '└┴┘', horizontal: '─', vertical: '│' };
const ASCII = { top: '+++', middle: '+++', bottom: '+++', horizontal: '-', vertical: '|' };

// A cell needs one character, two spaces and a divider, plus the left border.
export const minimumGridWidth = (columns: number) => 4 * columns + 1;

function fitWidths(widths: number[], maxWidth: number): number[] {
  if (!maxWidth) return widths;
  const budget = Math.max(widths.length, Math.floor(maxWidth) - 3 * widths.length - 1);
  // Allocate short columns first, then share the remaining space fairly.
  const order = widths.map((_, i) => i).sort((a, b) => widths[a] - widths[b]);
  let remaining = budget;
  const result = [...widths];
  order.forEach((col, i) => {
    result[col] = Math.min(widths[col], Math.floor(remaining / (widths.length - i)));
    remaining -= result[col];
  });
  return result;
}

// Word-wrap at spaces; words longer than `width` are hard-broken.
function wrap(text: string, width: number): string[] {
  if (displayWidth(text) <= width) return [text];
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const rest = [...word];
    if (current && displayWidth(current) + 1 + rest.length <= width) {
      current += ` ${word}`;
      continue;
    }
    if (current) lines.push(current);
    let offset = 0;
    while (rest.length - offset > width) {
      lines.push(rest.slice(offset, offset + width).join(''));
      offset += width;
    }
    current = rest.slice(offset).join('');
  }
  lines.push(current);
  return lines;
}

const BREAK = /\r\n?|\n/;

export function hasLineBreaks(table: { headers: string[]; rows: unknown[][] }) {
  const multiline = (value: unknown) => typeof value === 'string' && BREAK.test(value);
  return table.headers.some(multiline) || table.rows.some(row => row.some(multiline));
}

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : undefined;
function graphemes(value: string) {
  return segmenter && /[^\x00-\x7f]/.test(value)
    ? Array.from(segmenter.segment(value), item => item.segment)
    : [...value];
}

// Wrap each explicit line independently. Never trim, merge or discard blank
// lines: a trailing newline adds a physical line even in a one-column table.
function wrapMultiline(value: string, width: number) {
  return value.split(BREAK).flatMap(line => {
    const units = graphemes(line);
    const parts: string[] = [];
    let start = 0;
    while (units.length - start > width) {
      let end = start + width;
      while (end > start && units[end - 1] !== ' ') end--;
      if (end === start) end = start + width;
      parts.push(units.slice(start, end).join(''));
      start = end;
    }
    parts.push(units.slice(start).join(''));
    return parts;
  });
}

function renderGrid(table: Table, separatorEveryRow: boolean, chars: typeof BOX, maxWidth = 0): string {
  const multiline = hasLineBreaks(table);
  const measure = multiline ? (value: string) => graphemes(value).length : displayWidth;
  const natural = table.headers.map(() => 1);
  function include(cells: string[]) {
    natural.forEach((width, col) => {
      const value = cells[col] ?? '';
      if (!multiline) natural[col] = Math.max(width, measure(value));
      else for (const part of value.split(BREAK)) natural[col] = Math.max(natural[col], measure(part));
    });
  }
  include(table.headers);
  table.rows.forEach(include);
  const widths = fitWidths(natural, maxWidth);
  const wraps = multiline || widths.some((width, col) => width < natural[col]);
  const wrapCell = multiline ? wrapMultiline : wrap;
  const border = ([left, cross, right]: string, horizontal = chars.horizontal) =>
    left + widths.map(width => horizontal.repeat(width + 2)).join(cross) + right;
  const line = (cells: string[]) => {
    const wrapped = widths.map((width, col) => wrapCell(cells[col] ?? '', width));
    return Array.from({ length: Math.max(...wrapped.map((w) => w.length)) }, (_, i) =>
      chars.vertical +
      widths.map((width, col) => ` ${wrapped[col][i] ?? ''}${' '.repeat(width - measure(wrapped[col][i] ?? ''))} `).join(chars.vertical) +
      chars.vertical,
    ).join('\n');
  };

  const out = [border(chars.top), line(table.headers)];
  if (table.rows.length > 0) {
    if (!wraps) out.push(border(chars.middle));
    else out.push(chars === BOX ? border('╞╪╡', '═') : border('+++', '='));
  }
  table.rows.forEach((row, index) => {
    if ((separatorEveryRow || wraps) && index > 0) out.push(border(chars.middle));
    out.push(line(row));
  });
  out.push(border(chars.bottom));
  return out.join('\n');
}

// Escape data before inserting our own breaks. Character references keep
// pipes and backslashes out of the Markdown table delimiter grammar.
function markdownLiteral(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/[|\\`*_~[\]]/g, ch => `&#${ch.charCodeAt(0)};`)
    .replace(/\r\n?|\n/g, '<br>');
}

function renderMarkdown(table: Table): string {
  const encode = hasLineBreaks(table) ? markdownLiteral : (value: string) => value.replace(/\|/g, '\\|');
  const line = (cells: string[]) => `| ${cells.map(encode).join(' | ')} |`;
  return [line(table.headers), `|${table.headers.map(() => ' --- ').join('|')}|`, ...table.rows.map(line)].join('\n');
}

// Slack's compact pipe text uses one physical line per record. Escape literal
// backslashes before encoding breaks so a typed "\n" stays distinct from LF.
export function toSlackTable(rows: string[][], joinLines = false): string {
  if (rows.length === 0) return '';
  const width = rows.reduce((widest, row) => Math.max(widest, row.length), 0);
  const multiline = rows.some(row => row.some(value => BREAK.test(value)));
  function cell(value: string) {
    if (!multiline) return value.trim().replace(/\|/g, '\\|');
    const escaped = value.replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
    return joinLines ? escaped.replace(/\r\n?|\n/g, ' ') : escaped.replace(/\r/g, '\\r').replace(/\n/g, '\\n');
  }
  const line = (cells: string[]) => `| ${Array.from({ length: width }, (_, i) => cell(cells[i] ?? '')).join(' | ')} |`;
  const [header, ...body] = rows;
  return [line(header), `|${'---|'.repeat(width)}`, ...body.map(line)].join('\n');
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
    case 'slack':
      return toSlackTable([table.headers, ...table.rows], options.joinSlackLines);
    case 'csv':
      return renderCsv(table);
    case 'ascii':
      return renderGrid(table, options.separatorEveryRow, ASCII, options.maxWidth);
    default:
      return renderGrid(table, options.separatorEveryRow, BOX, options.maxWidth);
  }
}
