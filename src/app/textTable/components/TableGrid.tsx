import { useId, useLayoutEffect, useRef, type ComponentProps, type MutableRefObject } from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import type { ReorderAxis } from '../utils/reorderSheet';
import { cellText, type Sheet } from '../utils/tableConversion';
import RowActions, { ColumnActions } from './RowActions';
import useGridReorder from './useGridReorder';
import GridCell from './GridCell';
import ColumnSeparator from './ColumnSeparator';
import { fitColumns } from '../utils/columnWidths';

const ROW_CONTROL_WIDTH = 96;
const GRIP = 'inline-flex h-9 w-8 shrink-0 touch-none select-none items-center justify-center rounded-md text-slate-500 enabled:cursor-grab enabled:hover:bg-slate-100 enabled:active:cursor-grabbing disabled:opacity-40 dark:text-slate-400 dark:enabled:hover:bg-slate-800';
const REORDER_COLOR = {
  source: '!bg-blue-50 dark:!bg-blue-950',
  destination: '!bg-blue-100 !text-blue-950 dark:!bg-blue-900 dark:!text-blue-50',
};
export const ROW_PAGE_SIZE = 50;
export const COLUMN_PAGE_SIZE = 12;

type PageControl = {
  index: number;
  setIndex: (index: number) => void;
};

type Props = {
  sheet: Sheet;
  widths: number[];
  onWidths: (widths: number[]) => void;
  rowPage: PageControl;
  columnPage: PageControl;
  scroll: MutableRefObject<{ top: number; left: number }>;
  onHeader: (column: number, value: string) => void;
  onCell: (row: number, column: number, value: string) => void;
  onInsertRow: (row: number) => void;
  onDeleteRow: (row: number) => void;
  onMoveRow: (row: number, delta: number) => void;
  onInsertColumn: (column: number) => void;
  onDeleteColumn: (column: number) => void;
  onMoveColumn: (column: number, delta: number) => void;
  onOutput: () => void;
};

function DragGrip(props: ComponentProps<'button'>) {
  return (
    <button {...props} type="button" className={GRIP}>
      <svg aria-hidden="true" className="size-4" viewBox="0 0 16 16" fill="currentColor">
        <circle cx="5" cy="3" r="1.25" /><circle cx="11" cy="3" r="1.25" />
        <circle cx="5" cy="8" r="1.25" /><circle cx="11" cy="8" r="1.25" />
        <circle cx="5" cy="13" r="1.25" /><circle cx="11" cy="13" r="1.25" />
      </svg>
    </button>
  );
}

function PageControls({ name, page, count, size }: { name: 'rows' | 'columns'; page: PageControl; count: number; size: number }) {
  if (count <= size) return null;

  const start = page.index * size;
  return (
    <div role="group" aria-label={`Page through ${name}`} className="flex flex-wrap items-center gap-2 text-sm">
      <button type="button" className="tool-secondary" onClick={() => page.setIndex(page.index - 1)} disabled={start === 0}>Previous {name}</button>
      <span role="status">{start + 1}–{Math.min(start + size, count)} of {count} {name}</span>
      <button type="button" className="tool-secondary" onClick={() => page.setIndex(page.index + 1)} disabled={start + size >= count}>Next {name}</button>
    </div>
  );
}

export default function TableGrid({
  sheet, widths, onWidths, rowPage, columnPage, scroll, onHeader, onCell, onInsertRow, onDeleteRow, onMoveRow, onInsertColumn, onDeleteColumn, onMoveColumn, onOutput,
}: Props) {
  const gridRef = useRef<HTMLDivElement>(null);
  const instructionsId = useId();
  const previousPages = useRef({ row: rowPage.index, column: columnPage.index });
  const destinationFocus = useRef<{ selector: string; preventScroll: boolean } | null>(null);

  useLayoutEffect(() => {
    gridRef.current?.scrollTo(scroll.current);
  }, [scroll]);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    if (previousPages.current.row !== rowPage.index) grid.scrollTop = 0;
    if (previousPages.current.column !== columnPage.index) grid.scrollLeft = 0;
    previousPages.current = { row: rowPage.index, column: columnPage.index };

    const destination = destinationFocus.current;
    if (destination) {
      destinationFocus.current = null;
      grid.querySelector<HTMLButtonElement>(destination.selector)?.focus({ preventScroll: destination.preventScroll });
    }
  }, [sheet, rowPage.index, columnPage.index]);

  const rowOffset = rowPage.index * ROW_PAGE_SIZE;
  const columnOffset = columnPage.index * COLUMN_PAGE_SIZE;
  const visibleHeaders = sheet.headers.slice(columnOffset, columnOffset + COLUMN_PAGE_SIZE);
  const visibleWidths = widths.slice(columnOffset, columnOffset + COLUMN_PAGE_SIZE);
  const tableWidth = visibleWidths.reduce((total, width) => total + width, ROW_CONTROL_WIDTH);

  const reorder = useGridReorder(gridRef, { row: sheet.rows.length, column: sheet.headers.length }, (axis, index, delta, preventScroll) => {
    destinationFocus.current = { selector: `[data-reorder-grip="${axis}-${index + delta}"]`, preventScroll };
    (axis === 'row' ? onMoveRow : onMoveColumn)(index, delta);
  });

  const moveFromMenu = (axis: ReorderAxis, index: number, delta: number) => {
    destinationFocus.current = { selector: `[data-reorder-${axis}="${index + delta}"] button[aria-haspopup="menu"]`, preventScroll: false };
    (axis === 'row' ? onMoveRow : onMoveColumn)(index, delta);
  };

  return (
    <>
      <PanelHeader title={`${sheet.rows.length} rows × ${sheet.headers.length} columns`}>
        <button type="button" className="tool-secondary" onClick={() => onWidths(fitColumns(sheet))}>Auto-fit columns</button>
        <button type="button" className="tool-secondary" onClick={() => onWidths([])}>Reset widths</button>
        <button type="button" onClick={() => { onInsertRow(sheet.rows.length); rowPage.setIndex(Math.floor(sheet.rows.length / ROW_PAGE_SIZE)); }} className="tool-secondary" aria-label="Add row">+ Row</button>
        <button type="button" onClick={() => { onInsertColumn(sheet.headers.length); columnPage.setIndex(Math.floor(sheet.headers.length / COLUMN_PAGE_SIZE)); }} className="tool-secondary" aria-label="Add column">+ Column</button>
        <button type="button" onClick={onOutput} className="tool-primary">Show output</button>
      </PanelHeader>
      {(sheet.rows.length > ROW_PAGE_SIZE || sheet.headers.length > COLUMN_PAGE_SIZE) && (
        <div className="tool-toolbar">
          <PageControls name="rows" page={rowPage} count={sheet.rows.length} size={ROW_PAGE_SIZE} />
          <PageControls name="columns" page={columnPage} count={sheet.headers.length} size={COLUMN_PAGE_SIZE} />
        </div>
      )}
      <div
        ref={gridRef}
        onScroll={(event) => { scroll.current = { top: event.currentTarget.scrollTop, left: event.currentTarget.scrollLeft }; }}
        className="min-h-44 max-h-[min(65dvh,38rem)] overflow-auto scroll-pl-24 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500"
        tabIndex={0}
        role="region"
        aria-label="Editable table grid"
      >
        <p id={instructionsId} className="sr-only">Drag within this page or use the arrow keys to move one position.</p>
        <p role="status" className="sr-only">{reorder.announcement}</p>
        <table className="table-fixed border-separate border-spacing-0" style={{ width: tableWidth }}>
          <caption className="sr-only">Editable table</caption>
          <colgroup>
            <col style={{ width: ROW_CONTROL_WIDTH }} />
            {visibleWidths.map((width, index) => <col key={index} style={{ width }} />)}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" data-row-heading className="sticky left-0 z-10 min-w-[5.5rem] bg-white px-2 text-left text-xs dark:bg-slate-900">Row</th>
              {visibleHeaders.map((header, index) => {
                const column = columnOffset + index;
                const mark = reorder.mark('column', column);
                const highlight = mark ? REORDER_COLOR[mark] : '';
                return (
                  <th key={column} scope="col" data-reorder-column={column} data-reorder-state={mark} className="p-0 align-bottom">
                    <div className={`flex items-center bg-slate-50 pl-1 dark:bg-slate-900 ${highlight}`}>
                      <DragGrip {...reorder.gripProps('column', column)} aria-describedby={instructionsId} disabled={sheet.headers.length < 2} />
                      <div className="min-w-0 flex-1 py-1">
                        <ColumnActions columnIndex={column} columnCount={sheet.headers.length} onInsert={onInsertColumn} onMove={(index, delta) => moveFromMenu('column', index, delta)} onDelete={onDeleteColumn} />
                      </div>
                      <ColumnSeparator column={column} width={widths[column]}
                        onResize={next => onWidths(widths.map((width, i) => i === column ? next : width))} />
                    </div>
                    <GridCell header value={header} onChange={text => onHeader(column, text)} label={`Header ${column + 1}`} highlight={highlight} />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.slice(rowOffset, rowOffset + ROW_PAGE_SIZE).map((row, index) => {
              const rowIndex = rowOffset + index;
              const rowMark = reorder.mark('row', rowIndex);
              return (
                <tr key={rowIndex} data-reorder-row={rowIndex} data-reorder-state={rowMark}>
                  <td className={`sticky left-0 z-10 border-r border-slate-200 bg-white px-1 dark:border-slate-700 dark:bg-slate-900 ${rowMark ? REORDER_COLOR[rowMark] : ''}`}>
                    <div className="flex items-center">
                      <DragGrip {...reorder.gripProps('row', rowIndex)} aria-describedby={instructionsId} disabled={sheet.rows.length < 2} />
                      <RowActions rowIndex={rowIndex} rowCount={sheet.rows.length} onInsert={onInsertRow} onMove={(index, delta) => moveFromMenu('row', index, delta)} onDelete={onDeleteRow} />
                    </div>
                  </td>
                  {visibleHeaders.map((_, columnIndex) => {
                    const column = columnOffset + columnIndex;
                    const value = cellText(row[column]);
                    const mark = rowMark ?? reorder.mark('column', column);
                    return (
                      <td key={column} className="p-0">
                        <GridCell label={`Row ${rowIndex + 1}, column ${column + 1}`} value={value}
                          onChange={text => onCell(rowIndex, column, text)} highlight={mark ? REORDER_COLOR[mark] : ''} />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
