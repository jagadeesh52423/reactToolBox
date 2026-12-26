import { useMemo, useState } from 'react';
import { useFileIO } from '@/hooks/useFileIO';
import CopyButton from '@/components/common/CopyButton';
import TablePreview from './TablePreview';
import CopyTableButton from './CopyTableButton';
import { DownloadIcon } from '@/components/shared/Icons';
import { hasLineBreaks, minimumGridWidth } from '../utils/textTable';
import { writeSheet, type Delimiter, type Sheet, type TargetFormat } from '../utils/tableConversion';
import DelimiterSelect from './DelimiterSelect';

const FORMATS: Record<TargetFormat, { label: string; extension: string; mime: string }> = {
  box: { label: 'Box drawing', extension: 'txt', mime: 'text/plain' },
  ascii: { label: 'ASCII', extension: 'txt', mime: 'text/plain' },
  markdown: { label: 'Markdown', extension: 'md', mime: 'text/markdown' },
  html: { label: 'HTML', extension: 'html', mime: 'text/html;charset=utf-8' },
  slack: { label: 'Slack table', extension: 'txt', mime: 'text/plain' },
  csv: { label: 'CSV', extension: 'csv', mime: 'text/csv' },
  json: { label: 'JSON', extension: 'json', mime: 'application/json' },
  yaml: { label: 'YAML', extension: 'yaml', mime: 'application/yaml' },
};
const WIDTH_PRESETS = [60, 80, 100];
// Approximate a 14–16px font's typical glyph, using portable CSS lengths in email.
const PX_PER_CHARACTER = 8;

type Props = {
  panelId: string;
  sheet: Sheet;
  format: TargetFormat;
  delimiter: Delimiter;
  separatorEveryRow: boolean;
  maxWidth: number;
  onFormat: (format: TargetFormat) => void;
  onDelimiter: (delimiter: Delimiter) => void;
  onSeparator: (value: boolean) => void;
  onMaxWidth: (width: number) => void;
  onReverse: (output: string) => void;
  onUndoReverse?: () => void;
};

export default function TableOutput({
  panelId, sheet, format, delimiter, separatorEveryRow, maxWidth, onFormat, onDelimiter, onSeparator, onMaxWidth,
  onReverse, onUndoReverse,
}: Props) {
  const { downloadFile } = useFileIO();
  const [htmlWidth, setHtmlWidth] = useState(0);
  const htmlMaxWidthPx = htmlWidth * PX_PER_CHARACTER;
  const [htmlView, setHtmlView] = useState<'table' | 'code'>('table');
  const [joinedSheet, setJoinedSheet] = useState<Sheet>();
  const joinSlackLines = joinedSheet === sheet;
  const multiline = useMemo(() => hasLineBreaks(sheet), [sheet]);
  const multilineSlack = format === 'slack' && multiline;
  const [actionError, setActionError] = useState<{ output: string; format: TargetFormat; message: string }>();
  const { output, codeGrid, error } = useMemo(() => {
    try {
      const options = { delimiter, separatorEveryRow, maxWidth, htmlMaxWidthPx, joinSlackLines };
      const output = writeSheet(sheet, format, options);
      const codeGrid = multilineSlack ? writeSheet(sheet, 'box', { ...options, maxWidth: 0 }) : '';
      return { output, codeGrid, error: '' };
    } catch (cause) {
      return { output: '', codeGrid: '', error: cause instanceof Error ? cause.message : 'Could not generate output.' };
    }
  }, [sheet, format, delimiter, separatorEveryRow, maxWidth, htmlMaxWidthPx, joinSlackLines, multilineSlack]);

  const download = () => {
    if (!output) return;
    const { extension, mime } = FORMATS[format];
    try {
      // The fragment has no document head. Mark downloaded HTML as UTF-8 for local viewers.
      downloadFile(format === 'html' ? '\uFEFF' + output : output, `table.${extension}`, mime);
      setActionError(undefined);
    } catch {
      setActionError({ output, format, message: 'Download failed. Copy the output to save it manually.' });
    }
  };

  const reverse = () => {
    try {
      onReverse(output);
      setActionError(undefined);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not reuse this output as input.';
      setActionError({ output, format, message });
    }
  };

  const minWidth = minimumGridWidth(sheet.headers.length);
  const structuredOnly = sheet.shape === 'raw';
  const grid = format === 'ascii' || format === 'box';
  const html = format === 'html';
  const widthValue = html ? htmlWidth : maxWidth;
  const changeWidth = html ? setHtmlWidth : onMaxWidth;
  const rendered = html && htmlView === 'table';

  return (
    <>
      <div className="tool-toolbar shrink-0 rounded-t-[inherit]">
        <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
          Format
          <select aria-label="Output format" value={format} onChange={(event) => {
            setHtmlView('table');
            setJoinedSheet(undefined);
            setActionError(undefined);
            onFormat(event.target.value as TargetFormat);
          }} className="tool-field">
            {(Object.keys(FORMATS) as TargetFormat[]).map((value) => (
              <option key={value} value={value} disabled={structuredOnly && value !== 'json' && value !== 'yaml'}>{FORMATS[value].label}</option>
            ))}
          </select>
        </label>
        {format === 'csv' && <DelimiterSelect label="Output delimiter" value={delimiter} onChange={(value) => { if (value !== 'auto') onDelimiter(value); }} />}
        {html && (
          <div role="group" aria-label="HTML view" className="flex gap-1">
            {(['table', 'code'] as const).map(view => (
              <button key={view} type="button" aria-pressed={htmlView === view}
                className={htmlView === view ? 'tool-primary' : 'tool-secondary'}
                onClick={() => setHtmlView(view)}>
                {view === 'table' ? 'Rendered table' : 'HTML code'}
              </button>
            ))}
          </div>
        )}
        {multilineSlack && (
          <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
            Line breaks
            <select className="tool-field" value={joinSlackLines ? 'join' : 'escape'}
              onChange={event => setJoinedSheet(event.target.value === 'join' ? sheet : undefined)}>
              <option value="escape">Show as \n or \r</option>
              <option value="join">Join with spaces</option>
            </select>
          </label>
        )}
        {rendered ? (
          output && <CopyTableButton key={htmlMaxWidthPx} sheet={sheet} htmlMaxWidthPx={htmlMaxWidthPx} />
        ) : (
          <>
            <CopyButton text={output} label={html ? 'Copy HTML code' : multilineSlack ? 'Copy pipe text' : 'Copy'} ariaLabel={html ? 'Copy HTML code' : 'Copy output'} />
            <button type="button" onClick={download} disabled={!output} className="tool-secondary"
              aria-label={html ? 'Download HTML' : 'Download table output'}>
              <DownloadIcon size={16} /> {html ? 'Download HTML' : 'Download'}
            </button>
          </>
        )}
        {codeGrid && <CopyButton text={codeGrid} label="Copy grid for code block" />}
        {!html && format !== 'slack' && <button type="button" onClick={reverse} disabled={!output} className="tool-secondary">Reverse conversion</button>}
        {onUndoReverse && <button type="button" onClick={onUndoReverse} className="tool-secondary">Undo reverse</button>}
      </div>
      {structuredOnly && (
        <p role="status" className="border-b border-slate-200 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300">
          This data has no editable rows and columns. Convert it between JSON and YAML here.
        </p>
      )}
      {error && <p role="alert" className="px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {actionError?.output === output && actionError.format === format && (
        <p role="alert" className="px-3 py-2 text-sm text-red-700 dark:text-red-300">{actionError.message}</p>
      )}
      {(grid || html) && (
        <div className="tool-toolbar">
          {grid && <label className="flex min-h-9 items-center gap-2 text-sm" title="Rows are always separated for wrapped or multiline content.">
            <input type="checkbox" checked={multiline || separatorEveryRow} disabled={multiline} onChange={(event) => onSeparator(event.target.checked)} className="size-4 accent-blue-600" />
            Separate rows
          </label>}
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label htmlFor={`${panelId}-max-width`} className="text-sm font-medium">
              {html ? 'Max width (approx. characters)' : 'Max width'}
            </label>
            <input
              id={`${panelId}-max-width`}
              type="number"
              min={0}
              value={widthValue || ''}
              placeholder="Off"
              onChange={(event) => changeWidth(Math.max(0, Math.floor(Number(event.target.value)) || 0))}
              className="tool-field w-20"
            />
            {WIDTH_PRESETS.map((width) => (
              <button type="button" key={width} onClick={() => changeWidth(width)} className="tool-secondary" aria-pressed={widthValue === width}>{width}</button>
            ))}
            <button type="button" onClick={() => changeWidth(0)} className="tool-secondary" aria-pressed={widthValue === 0}>Off</button>
          </div>
          {grid && maxWidth > 0 && maxWidth < minWidth && (
            <span role="status" className="text-sm text-amber-700 dark:text-amber-300">
              Using minimum width of {minWidth} for {sheet.headers.length} columns
            </span>
          )}
        </div>
      )}
      {rendered && output && <TablePreview sheet={sheet} htmlMaxWidthPx={htmlMaxWidthPx} />}
      {!rendered && (
        <pre tabIndex={0} aria-label={html ? 'HTML source' : 'Edited table output'}
          style={grid && multiline ? { tabSize: 1 } : undefined}
          className={`max-h-[min(65dvh,38rem)] min-h-[min(50dvh,30rem)] overflow-auto p-3 font-mono text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 ${html ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : ''}`}>
          {output}
        </pre>
      )}
    </>
  );
}
