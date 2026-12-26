'use client';
import React, { useState } from 'react';
import { colorsIn, toHex, type Item, type Property, type Selection } from '../utils/selection';

interface GradientStop {
  offset: string;
  color: string;
}

interface StylePanelProps {
  /** The items belong to an older diagram. Undo and redo stay available. */
  disabled: boolean;
  items: Record<Item['type'], Array<{ id: string; name: string }>>;
  list: Item['type'];
  onListChange: (type: Item['type']) => void;
  selection: Selection;
  /** What the diagram shows for the selection; '' when the items differ. */
  values: Partial<Record<Property, string>>;
  onSelect: (item: Item, additive: boolean) => void;
  onSelectAll: (type: Item['type']) => void;
  onClear: () => void;
  onStyleChange: (property: Property, value: string) => void;
  /** In Gradient, nodes can also take two colour stops. */
  gradientNodes: boolean;
  onGradientChange: (property: Property, stops: GradientStop[]) => void;
  hasOverrides: boolean;
  onRemoveOverrides: () => void;
  onResetAllStyles: () => void;
  /** Set when exactly one edge is selected. */
  edgeLabel?: string;
  onLabelChange: (label: string) => void;
  /** Undefined when there is nothing to undo or redo. */
  onUndo?: () => void;
  onRedo?: () => void;
}

const COLORS = [
  { name: 'Red', code: '#f87171' },
  { name: 'Orange', code: '#fb923c' },
  { name: 'Amber', code: '#fbbf24' },
  { name: 'Yellow', code: '#fde047' },
  { name: 'Lime', code: '#a3e635' },
  { name: 'Green', code: '#4ade80' },
  { name: 'Emerald', code: '#34d399' },
  { name: 'Teal', code: '#2dd4bf' },
  { name: 'Cyan', code: '#22d3ee' },
  { name: 'Sky', code: '#38bdf8' },
  { name: 'Blue', code: '#60a5fa' },
  { name: 'Indigo', code: '#818cf8' },
  { name: 'Violet', code: '#a78bfa' },
  { name: 'Purple', code: '#c084fc' },
  { name: 'Fuchsia', code: '#e879f9' },
  { name: 'Pink', code: '#f472b6' },
  { name: 'Rose', code: '#fb7185' },
];

const PROPERTIES: Record<Item['type'], Array<{ property: Exclude<Property, 'stroke-width'>; label: string }>> = {
  node: [{ property: 'fill', label: 'Fill' }, { property: 'stroke', label: 'Border' }, { property: 'color', label: 'Text' }],
  edge: [{ property: 'stroke', label: 'Line' }, { property: 'color', label: 'Label text' }],
};

const FIELD = 'h-9 w-12 shrink-0 cursor-pointer rounded border border-slate-300 dark:border-slate-600';
const MUTED = 'text-xs text-slate-600 dark:text-slate-400';

const ICON_BUTTON = 'grid size-9 place-items-center rounded-lg text-slate-700 transition-colors enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:enabled:hover:bg-slate-800';

const HistoryIcon = ({ redo = false }) => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={redo ? '-scale-x-100' : ''}>
    <path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  </svg>
);

function HexField({ value, label, onCommit }: { value: string; label: string; onCommit: (hex: string) => void }) {
  const [text, setText] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const [shown, setShown] = useState(value);
  // Not a key on the field: a new field would lose the focus after Enter.
  if (shown !== value) {
    setShown(value);
    setText(value);
    setInvalid(false);
  }
  const commit = () => {
    if (!text.trim() || text === value) return setInvalid(false);
    const hex = toHex(text.trim().startsWith('#') ? text.trim() : `#${text.trim()}`);
    setInvalid(!hex);
    if (hex) onCommit(hex);
  };
  return (
    <input
      type="text"
      aria-label={`${label} hex colour`}
      aria-invalid={invalid}
      value={text}
      placeholder="#hex"
      maxLength={7}
      autoComplete="off"
      spellCheck={false}
      onChange={event => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={event => { if (event.key === 'Enter') commit(); }}
      className={`tool-field min-w-0 flex-1 font-mono ${invalid ? '!border-red-500' : ''}`}
    />
  );
}

function LabelField({ label, onCommit }: { label: string; onCommit: (label: string) => void }) {
  const [text, setText] = useState(label);
  return (
    <label className="block text-sm font-medium">
      Label
      <input
        type="text"
        value={text}
        placeholder="Edge label"
        onChange={event => setText(event.target.value)}
        onBlur={() => { if (text !== label) onCommit(text); }}
        onKeyDown={event => {
          if (event.key === 'Enter') event.currentTarget.blur();
          else if (event.key === 'Escape') {
            event.stopPropagation();
            setText(label);
          }
        }}
        className="tool-field mt-1 w-full"
      />
    </label>
  );
}

export default function StylePanel({
  disabled, items, list, onListChange, selection, values, onSelect, onSelectAll, onClear, onStyleChange,
  gradientNodes, onGradientChange, hasOverrides, onRemoveOverrides, onResetAllStyles, edgeLabel, onLabelChange, onUndo, onRedo,
}: StylePanelProps) {
  const [open, setOpen] = useState<Property | null>(null);
  // On a phone the panel is only its top row until something is selected or a list is opened.
  const [listOpen, setListOpen] = useState(false);
  const count = selection.ids.length;
  const type = selection.type;
  const name = count === 1 ? items[type].find(item => item.id === selection.ids[0])?.name : `${count} ${type}s`;
  const width = Number(values['stroke-width']) || 1;
  const widthLabel = type === 'node' ? 'Border width' : 'Line width';
  const gradient = gradientNodes && type === 'node';

  const colorControls = (property: Property, label: string, value: string) => {
    const key = `${selection.ids.join()}:${property}`;
    const [from = '#60a5fa', ...rest] = colorsIn(value);
    const to = rest.at(-1) ?? (value ? from : '#a78bfa');
    const apply = (first: string, last: string) => onGradientChange(property, [{ offset: '0%', color: first }, { offset: '100%', color: last }]);
    const hex = toHex(value) || colorsIn(value)[0] || '';
    return (
      <>
        <div className="grid grid-cols-9 gap-1">
          {COLORS.map(color => (
            <button key={color.code} type="button" title={color.name} aria-label={`${label} ${color.name}`} style={{ backgroundColor: color.code }}
              className="aspect-square w-full max-w-7 rounded-full border border-slate-200 transition-transform hover:scale-110 dark:border-slate-600"
              onClick={() => onStyleChange(property, color.code)} />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input type="color" aria-label={`${label} colour`} value={hex || '#000000'} onChange={event => onStyleChange(property, event.target.value)} className={FIELD} />
          <HexField key={key} label={label} value={hex} onCommit={next => onStyleChange(property, next)} />
        </div>
        {gradient && (
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-2 dark:border-slate-700">
            <span className="text-xs font-medium">Gradient</span>
            <label className="flex items-center gap-2 text-xs">From<input type="color" aria-label={`${label} from`} value={from} onChange={event => apply(event.target.value, to)} className={FIELD} /></label>
            <label className="flex items-center gap-2 text-xs">To<input type="color" aria-label={`${label} to`} value={to} onChange={event => apply(from, event.target.value)} className={FIELD} /></label>
          </div>
        )}
      </>
    );
  };

  return (
    <>
      <div className="flex shrink-0 border-b border-slate-200 dark:border-slate-700">
        {(['node', 'edge'] as const).map(kind => (
          <button key={kind} type="button" aria-pressed={list === kind}
            onClick={() => { setListOpen(list !== kind || !listOpen); onListChange(kind); }}
            className={`flex-1 px-2 py-3 text-sm font-medium ${list === kind
              ? 'border-b-2 border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'}`}>
            {kind === 'node' ? 'Nodes' : 'Edges'} ({items[kind].length})
          </button>
        ))}
        <div className="flex shrink-0 items-center gap-1 px-2">
          <button type="button" className={ICON_BUTTON} aria-label="Undo" title="Undo (Ctrl/⌘ Z)" disabled={!onUndo} onClick={onUndo}><HistoryIcon /></button>
          <button type="button" className={ICON_BUTTON} aria-label="Redo" title="Redo (Ctrl/⌘ Shift Z)" disabled={!onRedo} onClick={onRedo}><HistoryIcon redo /></button>
        </div>
      </div>

      <div className={`custom-scrollbar min-h-0 flex-auto overflow-auto overscroll-contain p-4 ${count || listOpen ? '' : 'max-md:hidden'}`}>
        <fieldset disabled={disabled} className="min-w-0 space-y-4 transition-opacity disabled:opacity-50 disabled:delay-700">
          {count === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-300">Click a node or an arrow in the diagram, or pick one below. Shift-click adds or removes items.</p>
          ) : (
            <div role="group" aria-label={`Style of ${name}`} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="min-w-0 break-words text-sm font-semibold">{name}</h2>
                <button type="button" className="tool-secondary shrink-0" onClick={onClear}>Deselect</button>
              </div>
              {PROPERTIES[type].map(({ property, label }) => {
                const value = values[property] ?? '';
                return (
                  <div key={property} className="rounded-lg border border-slate-200 dark:border-slate-700">
                    <button type="button" aria-expanded={open === property} onClick={() => setOpen(open === property ? null : property)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium">
                      <span aria-hidden="true" className="size-5 shrink-0 rounded border border-slate-300 dark:border-slate-600" style={{ background: value || 'transparent' }} />
                      <span className="flex-1">{label}</span>
                      <span className={`truncate font-mono ${MUTED}`}>
                        {value.startsWith('linear') ? 'gradient' : value || (count > 1 ? 'mixed' : 'none')}
                      </span>
                    </button>
                    {open === property && <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-700">{colorControls(property, label, value)}</div>}
                  </div>
                );
              })}
              <label className="block text-sm font-medium">
                {widthLabel}: {values['stroke-width'] ? `${width}px` : 'mixed'}
                <input type="range" min="1" max="10" step="1" value={Math.round(width)} className="w-full"
                  onChange={event => onStyleChange('stroke-width', `${Math.round(Number(event.target.value))}px`)} />
              </label>
              {edgeLabel !== undefined && <LabelField key={`${selection.ids[0]}:${edgeLabel}`} label={edgeLabel} onCommit={onLabelChange} />}
              {hasOverrides && <button type="button" className="tool-secondary" onClick={onRemoveOverrides}>Remove gradient overrides</button>}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
            <button type="button" className="tool-secondary" disabled={!items[list].length} onClick={() => onSelectAll(list)}>Select all {list}s</button>
            <button type="button" className="tool-secondary !text-red-700 dark:!text-red-400" onClick={onResetAllStyles}
              title="Remove all manual style overrides (nodes and edges) so theme styles apply">Reset all styles</button>
          </div>

          <ul aria-label={list === 'node' ? 'Nodes' : 'Edges'} className="space-y-1">
            {items[list].map(item => {
              const selected = type === list && selection.ids.includes(item.id);
              return (
                <li key={item.id}>
                  <button type="button" aria-pressed={selected} onClick={event => onSelect({ type: list, id: item.id }, event.shiftKey)}
                    className={`w-full truncate rounded-lg border px-3 py-2 text-left text-sm font-medium ${selected
                      ? 'border-blue-500 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200'
                      : 'border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800'}`}>
                    {item.name}
                  </button>
                </li>
              );
            })}
            {!items[list].length && <li className={MUTED}>No {list}s in this diagram.</li>}
          </ul>
        </fieldset>
      </div>
    </>
  );
}
