'use client';
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDownIcon } from '@/components/shared/Icons';

export const MENU_ITEM = 'flex min-h-9 w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-slate-100 focus-visible:-outline-offset-2 dark:hover:bg-slate-700';

interface MenuProps {
  /** The button's accessible name, when its content does not say enough. */
  label?: string;
  button: ReactNode;
  buttonClass?: string;
  disabled?: boolean;
  /** Buttons with `MENU_ITEM`; mark the current one with aria-current. */
  children: (close: () => void) => ReactNode;
}

/** A button with a drop-down list. The native popover brings Escape, outside click and returning focus. */
export default function Menu({ label, button, buttonClass = 'tool-secondary', disabled, children }: MenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const place = () => {
    if (!trigger.current || !list.current) return;
    const box = trigger.current.getBoundingClientRect();
    const room = window.innerHeight - box.bottom;
    // Page coordinates, so that the list scrolls with its button.
    list.current.style.top = `${box.bottom + window.scrollY + 4}px`;
    list.current.style.left = `max(0.5rem, min(${box.left}px, 100vw - 16.5rem))`;
    list.current.style.maxHeight = `${Math.max(160, Math.min(420, room - 12))}px`;
  };

  const move = (event: KeyboardEvent) => {
    if (!open) return;
    // Escape closes this list; it must not also clear the diagram's selection.
    if (event.key === 'Escape') event.stopPropagation();
    const items = [...list.current?.querySelectorAll<HTMLElement>('button') ?? []];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items.at(next % items.length)?.focus();
  };

  return (
    <div className="relative min-w-0" onKeyDown={move}>
      <button ref={trigger} type="button" className={buttonClass} disabled={disabled} popoverTarget={id} aria-label={label} aria-expanded={open}>
        {button}
        <ChevronDownIcon className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div
        ref={list}
        id={id}
        popover="auto"
        onBeforeToggle={event => { if (event.newState === 'open') place(); }}
        onToggle={event => {
          const opened = event.newState === 'open';
          setOpen(opened);
          if (opened) (list.current?.querySelector<HTMLElement>('[aria-current="true"]') ?? list.current?.querySelector('button'))?.focus();
        }}
        className="custom-scrollbar absolute inset-auto m-0 w-64 overflow-auto overscroll-contain rounded-lg border border-slate-300 bg-white py-1 text-slate-900 shadow-lg dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
      >
        {children(() => list.current?.hidePopover())}
      </div>
    </div>
  );
}
