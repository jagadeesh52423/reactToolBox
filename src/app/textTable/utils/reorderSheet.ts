import type { Sheet } from './tableConversion';

export type ReorderAxis = 'row' | 'column';

export function canReorder(sheet: Sheet, axis: ReorderAxis, from: number, to: number): boolean {
  const length = axis === 'row' ? sheet.rows.length : sheet.headers.length;
  return sheet.shape !== 'raw'
    && Number.isInteger(from) && Number.isInteger(to)
    && from !== to && from >= 0 && to >= 0 && from < length && to < length;
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const result = items.slice();
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}

export function reorderSheet(sheet: Sheet, axis: ReorderAxis, from: number, to: number): Sheet {
  if (!canReorder(sheet, axis, from, to)) return sheet;
  if (axis === 'row') return { ...sheet, rows: moveItem(sheet.rows, from, to) };

  return {
    ...sheet,
    headers: moveItem(sheet.headers, from, to),
    rows: sheet.rows.map((row) => {
      const cells = row.length < sheet.headers.length
        ? Array.from({ length: sheet.headers.length }, (_, index) => row[index])
        : row;
      return moveItem(cells, from, to);
    }),
  };
}
