import { useRef, useState } from 'react';

type Props = {
  label: string;
  value: string;
  header?: boolean;
  highlight: string;
  onChange: (text: string) => void;
};

export default function GridCell({ label, value, header, highlight, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  function open() {
    setDraft(value);
    setExpanded(true);
  }

  return (
    <div className="relative">
      <textarea
        rows={header ? 1 : Math.min(4, value.split('\n').length)}
        cols={8}
        wrap="off"
        value={value}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'F2') {
            event.preventDefault();
            open();
          }
        }}
        aria-label={label}
        aria-keyshortcuts="F2"
        className={`tool-field block min-h-10 w-full min-w-28 rounded-none pr-10 font-mono focus-visible:ring-inset ${header ? 'resize-none font-semibold' : 'resize-y'} ${highlight}`}
        spellCheck={false}
      />
      <button type="button" title="Edit full value (F2)" aria-label={`Expand ${label}`} onClick={open}
        className="absolute right-1 top-1 size-7 rounded text-slate-500 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700">
        <svg aria-hidden="true" className="mx-auto size-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M9 2h5v5M14 2 9 7M7 14H2V9m0 5 5-5" />
        </svg>
      </button>
      {expanded && (
        <dialog ref={element => {
          dialog.current = element;
          if (element && !element.open) element.showModal();
        }} aria-label={`Edit ${label}`} onClose={() => setExpanded(false)}
          className="tool-panel m-auto w-[min(92vw,52rem)] p-4 text-left text-slate-900 backdrop:bg-slate-950/50 dark:text-slate-100">
          <label className="block text-sm font-semibold">
            {label}
            <textarea autoFocus value={draft} onChange={event => setDraft(event.target.value)}
              spellCheck={false} className="tool-field mt-3 block h-[45dvh] w-full resize-y font-mono font-normal [overflow-wrap:anywhere]" />
          </label>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-sm font-normal">
            <span className="mr-auto">{draft.length} characters</span>
            <button type="button" className="tool-secondary" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="button" className="tool-primary" onClick={() => {
              if (draft !== value) onChange(draft);
              dialog.current?.close();
            }}>Save</button>
          </div>
        </dialog>
      )}
    </div>
  );
}
