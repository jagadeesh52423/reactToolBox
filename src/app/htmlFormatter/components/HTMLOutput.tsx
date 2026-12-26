'use client';

import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';
import { DownloadIcon } from '@/components/shared/Icons';

interface HTMLOutputProps {
  highlightedHTML: string;
  formattedHTML: string;
  onDownload: () => void;
  onReuse: () => void;
}

export function HTMLOutput({ highlightedHTML, formattedHTML, onDownload, onReuse }: HTMLOutputProps) {
  return (
    <div className="tool-panel flex min-w-0 flex-col overflow-hidden">
      <PanelHeader title="Formatted Output">
        <button type="button" onClick={onReuse} disabled={!formattedHTML} className="tool-secondary">
          Use as input
        </button>
        <CopyButton text={formattedHTML} ariaLabel="Copy formatted HTML" />
        <button
          type="button"
          onClick={onDownload}
          disabled={!formattedHTML}
          className="tool-secondary"
          aria-label="Download formatted HTML"
        >
          <DownloadIcon size={16} />
          Download
        </button>
      </PanelHeader>

      {formattedHTML ? (
        <pre className="h-56 overflow-auto p-4 font-mono text-sm leading-6 text-slate-800 dark:text-slate-200 lg:h-0 lg:min-h-56 lg:flex-1">
          <code dangerouslySetInnerHTML={{ __html: highlightedHTML }} />
        </pre>
      ) : (
        <p className="flex min-h-56 flex-1 items-center justify-center p-4 text-center text-sm text-slate-600 dark:text-slate-400">
          Format the input to see the result here.
        </p>
      )}
    </div>
  );
}
