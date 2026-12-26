import { writeSheet, type Sheet } from './tableConversion';

export function tableClipboard(sheet: Sheet, htmlMaxWidthPx = 0) {
  const options = { delimiter: '\t', separatorEveryRow: false, maxWidth: 0, htmlMaxWidthPx } as const;
  return { html: writeSheet(sheet, 'html', options), plain: writeSheet(sheet, 'csv', options) };
}

export async function copyTable(sheet: Sheet, htmlMaxWidthPx = 0) {
  const { html, plain } = tableClipboard(sheet, htmlMaxWidthPx);
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      })]);
      return 'rich';
    } catch {
      // Some browsers allow plain text but reject HTML clipboard items.
    }
  }
  await navigator.clipboard.writeText(plain);
  return 'plain';
}
