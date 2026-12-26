import { useState } from 'react';
import { copyTable } from '../utils/tableClipboard';
import type { Sheet } from '../utils/tableConversion';

export default function CopyTableButton({ sheet, htmlMaxWidthPx = 0 }: { sheet: Sheet; htmlMaxWidthPx?: number }) {
  const [feedback, setFeedback] = useState<{ sheet: Sheet; message: string }>();
  const [busy, setBusy] = useState(false);
  async function copy() {
    setBusy(true);
    try {
      const kind = await copyTable(sheet, htmlMaxWidthPx);
      setFeedback({ sheet, message: kind === 'rich' ? 'Table copied for rich-text paste.' : 'Copied tab-separated text only. For formatting, copy manually from the table preview.' });
    } catch {
      setFeedback({ sheet, message: 'Could not copy the table. Use Select table to copy manually.' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" disabled={busy} className="tool-secondary" onClick={copy}
        title="Copy all rows and columns for rich-text email or documents">Copy as table</button>
      <span role="status" className="text-xs empty:hidden">{feedback?.sheet === sheet && feedback.message}</span>
    </>
  );
}
