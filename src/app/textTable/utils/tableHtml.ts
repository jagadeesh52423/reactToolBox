import { formatCell } from '../../csvConverter/utils/parsedData';
import type { Sheet } from './tableConversion';

// Apply colors directly to each cell so rich-text clients need no stylesheet.
export function tableCellColors(row: 'header' | number) {
  if (row === 'header') return { backgroundColor: '#404040', color: '#ffffff', fontWeight: 700 };
  const backgroundColor = row % 2 === 0 ? '#ffffff' : '#ededed';
  return { backgroundColor, color: '#0f172a' };
}

function cell(row: 'header' | number, value: unknown, wrap: boolean) {
  const tag = row === 'header' ? 'th' : 'td';
  const { backgroundColor, color, fontWeight } = tableCellColors(row);
  // Only insert values into text positions. Breaks are generated after escaping.
  const content = formatCell(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replace(/\r\n?|\n/g, '<br>');
  const style = `border:1px solid #94a3b8;padding:6px 10px;text-align:left;vertical-align:top;white-space:pre-wrap;background-color:${backgroundColor};color:${color}`;
  const wrapping = wrap ? ';word-wrap:break-word;overflow-wrap:anywhere' : '';
  const weight = fontWeight ? `;font-weight:${fontWeight}` : '';
  const text = tag === 'th' ? `<strong>${content}</strong>` : content;
  return `      <${tag}${tag === 'th' ? ' scope="col"' : ''} style="${style}${weight}${wrapping}">${text}</${tag}>`;
}

export function tableHtml({ headers, rows }: Sheet, htmlMaxWidthPx = 0) {
  const wrap = Number.isSafeInteger(htmlMaxWidthPx) && htmlMaxWidthPx > 0;
  const limit = wrap ? `;max-width:${htmlMaxWidthPx}px` : '';
  const row = (cells: string[]) => ['    <tr>', ...cells, '    </tr>'].join('\n');
  return [
    `<table style="border-collapse:collapse${limit}">`,
    '  <thead>',
    row(headers.map(header => cell('header', header, wrap))),
    '  </thead>',
    '  <tbody>',
    ...rows.map((values, index) => row(headers.map((_, i) => cell(index, values[i], wrap)))),
    '  </tbody>',
    '</table>',
  ].join('\n');
}
