import { useRef } from 'react';
import { tableCellColors } from '../utils/tableHtml';
import { cellText, type Sheet } from '../utils/tableConversion';

const CELL = 'border border-slate-400 px-2.5 py-1.5 text-left align-top whitespace-pre-wrap [overflow-wrap:anywhere]';

export default function TablePreview({ sheet, htmlMaxWidthPx = 0 }: { sheet: Sheet; htmlMaxWidthPx?: number }) {
  const cellClass = htmlMaxWidthPx ? CELL : `min-w-24 ${CELL}`;
  const wrapping = htmlMaxWidthPx ? { wordWrap: 'break-word', overflowWrap: 'anywhere' } as const : {};
  const table = useRef<HTMLTableElement>(null);

  function selectTable() {
    const selection = window.getSelection();
    if (!selection || !table.current) return;
    const range = document.createRange();
    range.selectNode(table.current);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  return (
    <div className="border-b border-slate-200 p-3 dark:border-slate-700">
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="tool-secondary" onClick={selectTable}>Select table</button>
        <span>Select the table, then press Ctrl+C or ⌘C to copy it manually.</span>
      </div>
      <div className="max-h-[50dvh] overflow-auto bg-white text-slate-900" tabIndex={0} role="region" aria-label="Table preview">
        <table ref={table} className={`select-text border-collapse text-sm ${htmlMaxWidthPx ? '' : 'w-max max-w-full'}`}
          style={htmlMaxWidthPx ? { maxWidth: htmlMaxWidthPx } : undefined}>
          <thead>
            <tr>{sheet.headers.map((value, index) =>
              <th key={index} scope="col" className={cellClass} style={{ ...wrapping, ...tableCellColors('header') }}><strong>{value}</strong></th>
            )}</tr>
          </thead>
          <tbody>
            {sheet.rows.map((row, i) => (
              <tr key={i}>
                {sheet.headers.map((_, j) => (
                  <td key={j} className={cellClass} style={{ ...wrapping, ...tableCellColors(i) }}>{cellText(row[j])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
