'use client';

import { Fragment, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDownIcon, PlusCircleIcon, TrashIcon } from '@/components/shared/Icons';

interface RowActionsProps {
  rowIndex: number;
  rowCount: number;
  onInsert: (index: number) => void;
  onMove: (index: number, delta: number) => void;
  onDelete: (index: number) => void;
}

interface ColumnActionsProps {
  columnIndex: number;
  columnCount: number;
  onInsert: (index: number) => void;
  onDelete: (index: number) => void;
  onMove: (index: number, delta: number) => void;
}

interface MenuAction {
  label: string;
  icon: ReactNode;
  run: () => void;
  disabled?: boolean;
  destructive?: boolean;
  removesTrigger?: boolean;
}

const MENU_GAP = 4;
const VIEWPORT_GUTTER = 8;
const MENU_ITEM = 'flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm font-medium focus-visible:-outline-offset-2 enabled:hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:enabled:hover:bg-slate-800';

function enabledItems(menu: HTMLDivElement) {
  return Array.from(menu.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:enabled'));
}

function TableActionMenu({ axis, number, actions }: { axis: 'row' | 'column'; number: number; actions: MenuAction[] }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const focusLast = useRef(false);
  const label = `${axis === 'row' ? 'Row' : 'Column'} ${number} actions`;

  useLayoutEffect(() => {
    const anchor = trigger.current;
    const popup = menu.current;
    if (!open || !anchor || !popup) return;

    const bounds = anchor.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const width = popup.offsetWidth;
    const height = popup.offsetHeight;
    const left = Math.max(VIEWPORT_GUTTER, Math.min(bounds.left, clientWidth - width - VIEWPORT_GUTTER));
    const below = clientHeight - bounds.bottom;
    const above = bounds.top;
    const preferredTop = below < height + MENU_GAP + VIEWPORT_GUTTER && above > below
      ? bounds.top - height - MENU_GAP
      : bounds.bottom + MENU_GAP;
    const top = Math.max(VIEWPORT_GUTTER, Math.min(preferredTop, clientHeight - height - VIEWPORT_GUTTER));
    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;

    const items = enabledItems(popup);
    const item = focusLast.current ? items.at(-1) : items[0];
    item?.focus({ preventScroll: true });

    const closeOutside = (event: Event) => {
      if (!(event.target instanceof Node)) return;
      if (!menu.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false);
    };
    const closeOnViewportChange = (event: Event) => {
      if (event.target instanceof Node && menu.current?.contains(event.target)) return;
      if (event.type === 'scroll') {
        // Focusing the trigger can queue a scroll event before the menu opens.
        const current = anchor.getBoundingClientRect();
        if (current.left === bounds.left && current.top === bounds.top) return;
      }
      if (menu.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
      setOpen(false);
    };

    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('focusin', closeOutside);
    window.addEventListener('scroll', closeOnViewportChange, true);
    window.addEventListener('resize', closeOnViewportChange);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('focusin', closeOutside);
      window.removeEventListener('scroll', closeOnViewportChange, true);
      window.removeEventListener('resize', closeOnViewportChange);
    };
  }, [open]);

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
      }
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;

    event.preventDefault();
    const items = enabledItems(event.currentTarget);
    const index = items.findIndex(item => item === document.activeElement);
    let next = index + (event.key === 'ArrowUp' ? -1 : 1);
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = items.length - 1;
    items[(next + items.length) % items.length]?.focus();
  }

  function runAction(action: MenuAction) {
    setOpen(false);
    const anchor = trigger.current;
    if (action.removesTrigger) {
      const previousCell = anchor?.closest(axis === 'row' ? 'tr' : 'th')?.previousElementSibling;
      const previousTrigger = previousCell?.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]');
      const grid = anchor?.closest<HTMLElement>('[role="region"]');
      (previousTrigger ?? grid)?.focus({ preventScroll: true });
    } else {
      anchor?.focus({ preventScroll: true });
    }
    action.run();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={`inline-flex min-h-10 w-full min-w-11 items-center justify-between gap-1 rounded-lg border border-transparent px-1.5 font-semibold tabular-nums text-slate-700 hover:bg-slate-100 aria-expanded:border-slate-300 aria-expanded:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:aria-expanded:border-slate-600 dark:aria-expanded:bg-slate-800 ${axis === 'column' ? 'text-xs' : 'text-sm'}`}
        onClick={() => {
          focusLast.current = false;
          setOpen(!open);
        }}
        onKeyDown={event => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          focusLast.current = event.key === 'ArrowUp';
          setOpen(true);
        }}
      >
        <span>{axis === 'column' && <>Col<span className="hidden sm:inline">umn</span> </>}{number}</span>
        <svg aria-hidden="true" className="size-4 shrink-0 text-slate-500 dark:text-slate-400" viewBox="0 0 16 16" fill="currentColor">
          <circle cx="3" cy="8" r="1.15" />
          <circle cx="8" cy="8" r="1.15" />
          <circle cx="13" cy="8" r="1.15" />
        </svg>
      </button>
      {open && createPortal(
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={handleMenuKeyDown}
          className="tool-panel fixed z-[60] max-h-[calc(100dvh-1rem)] w-52 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain p-1 text-slate-800 shadow-lg dark:text-slate-200"
        >
          {actions.map(action => (
            <Fragment key={action.label}>
              {action.destructive && <div role="separator" className="my-1 border-t border-slate-200 dark:border-slate-700" />}
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={action.disabled}
                className={`${MENU_ITEM} ${action.destructive ? 'text-red-700 dark:text-red-300' : ''}`}
                onClick={() => runAction(action)}
              >
                <span aria-hidden="true" className={action.destructive ? undefined : 'text-slate-500 dark:text-slate-400'}>{action.icon}</span>
                {action.label}
              </button>
            </Fragment>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

export default function RowActions({ rowIndex, rowCount, onInsert, onMove, onDelete }: RowActionsProps) {
  return <TableActionMenu axis="row" number={rowIndex + 1} actions={[
    { label: 'Insert row above', icon: <PlusCircleIcon />, run: () => onInsert(rowIndex) },
    { label: 'Insert row below', icon: <PlusCircleIcon />, run: () => onInsert(rowIndex + 1) },
    { label: 'Move row up', icon: <ChevronDownIcon className="rotate-180" />, run: () => onMove(rowIndex, -1), disabled: rowIndex === 0 },
    { label: 'Move row down', icon: <ChevronDownIcon />, run: () => onMove(rowIndex, 1), disabled: rowIndex + 1 === rowCount },
    { label: 'Delete row', icon: <TrashIcon />, run: () => onDelete(rowIndex), destructive: true, removesTrigger: rowIndex + 1 === rowCount },
  ]} />;
}

export function ColumnActions({ columnIndex, columnCount, onInsert, onMove, onDelete }: ColumnActionsProps) {
  return <TableActionMenu axis="column" number={columnIndex + 1} actions={[
    { label: 'Insert column left', icon: <PlusCircleIcon />, run: () => onInsert(columnIndex) },
    { label: 'Insert column right', icon: <PlusCircleIcon />, run: () => onInsert(columnIndex + 1) },
    { label: 'Move column left', icon: <ChevronDownIcon className="rotate-90" />, run: () => onMove(columnIndex, -1), disabled: columnIndex === 0 },
    { label: 'Move column right', icon: <ChevronDownIcon className="-rotate-90" />, run: () => onMove(columnIndex, 1), disabled: columnIndex + 1 === columnCount },
    { label: 'Delete column', icon: <TrashIcon />, run: () => onDelete(columnIndex), disabled: columnCount === 1, destructive: true, removesTrigger: columnIndex + 1 === columnCount },
  ]} />;
}
