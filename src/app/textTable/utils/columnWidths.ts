import { cellText, type Sheet } from './tableConversion';

export const MIN_WIDTH = 180;
export const MAX_WIDTH = 720;
export const DEFAULT_WIDTH = 220;

export function columnWidth(requested: number) {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(requested)));
}

// Sample only the prefix that can fit at the maximum width. Count wide glyphs
// conservatively and reserve space for the expand button and textarea padding.
function width(value: string) {
  let longest = 0, current = 0;
  for (const char of value) {
    if (char === '\n' || char === '\r') current = 0;
    else if (char === '\t') current += 8;
    else current += char.codePointAt(0)! >= 0x2e80 ? 2 : 1;
    longest = Math.max(longest, current);
    if (longest * 9 + 68 >= MAX_WIDTH) return MAX_WIDTH;
  }
  return columnWidth(longest * 9 + 68);
}

export function fitColumns(sheet: Sheet) {
  const widths = sheet.headers.map(width);
  for (const row of sheet.rows) {
    row.forEach((value, i) => {
      if (widths[i] < MAX_WIDTH) widths[i] = Math.max(widths[i], width(cellText(value)));
    });
  }
  return widths;
}
