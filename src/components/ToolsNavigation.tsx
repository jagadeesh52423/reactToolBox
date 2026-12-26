'use client';

import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { searchTools, type Tool, type ToolCategory } from '@/lib/tools';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';

export const Favorites = createContext<{ paths: string[]; toggle: (path: string) => void }>({
  paths: [], toggle: () => {},
});

const colors: Record<ToolCategory, string> = {
  'Data & JSON': 'bg-blue-100 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300',
  Text: 'bg-teal-100 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300',
  'Web & Code': 'bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
  'Design & Visual': 'bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
  Utilities: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
};

export function ToolIcon({ tool, small = false }: { tool: Tool; small?: boolean }) {
  return <span aria-hidden="true" className={['inline-grid place-items-center shrink-0 rounded-lg font-mono font-semibold', small ? 'size-7 text-xs' : 'size-10 text-base', colors[tool.category]].join(' ')}>{tool.icon}</span>;
}

export function FavoriteButton({ tool }: { tool: Tool }) {
  const { paths, toggle } = useContext(Favorites);
  const active = paths.includes(tool.path);
  const label = active ? 'Remove ' + tool.name + ' from favorites' : 'Add ' + tool.name + ' to favorites';
  return (
    <button type="button" onClick={() => toggle(tool.path)} title={label} aria-label={label}
      className={'grid size-11 shrink-0 place-items-center rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/40 ' + (active ? 'text-amber-700 dark:text-amber-300' : 'text-slate-600 hover:text-amber-700 dark:text-slate-300 dark:hover:text-amber-300')}>
      <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" fill={active ? 'currentColor' : 'none'} aria-hidden="true">
        <path d="m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1Z"/>
      </svg>
    </button>
  );
}

export function ToolSwitcher() {
  const { paths } = useContext(Favorites);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const results = searchTools(query, paths);
  const show = useCallback(() => {
    setQuery('');
    setIndex(0);
    dialog.current?.showModal();
    input.current?.focus();
    dialog.current?.querySelector('ul')?.scrollTo(0, 0);
  }, []);
  useKeyboardShortcut('k', show);

  useEffect(() => {
    if (dialog.current?.open) document.getElementById('option-' + index)?.scrollIntoView({ block: 'nearest' });
  }, [index, query]);

  function openTool(tool: Tool) {
    dialog.current?.close();
    router.push(tool.path);
  }

  return (
    <>
      <button type="button" onClick={show} aria-label="Find a tool" aria-keyshortcuts="Control+K Meta+K" title="Find a tool (Ctrl or ⌘ K)" className="tool-secondary min-h-11 min-w-11 px-2 sm:px-3">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <span className="hidden sm:inline">Find a tool</span>
        <kbd aria-hidden="true" className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-xs md:inline dark:bg-slate-800">Ctrl / ⌘ K</kbd>
      </button>
      <dialog ref={dialog} aria-label="Find a tool" className="tool-panel m-auto max-h-[90dvh] w-[min(94vw,34rem)] overflow-auto text-slate-900 backdrop:bg-slate-950/50 dark:text-white"
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div className="flex gap-2 border-b border-slate-200 p-3 dark:border-slate-700">
          <input ref={input} value={query} onChange={e => { setQuery(e.target.value); setIndex(0); }} placeholder="Search tools or tasks…" aria-label="Find a tool"
            role="combobox" aria-expanded="true" aria-controls="tool-results" aria-autocomplete="list" aria-activedescendant={results[index] ? 'option-' + index : undefined}
            className="tool-field min-w-0 flex-1 !text-base sm:!text-sm"
            onKeyDown={e => {
              if (e.nativeEvent.isComposing || !results.length) return;
              if (e.key === 'Enter' && results[index]) openTool(results[index]);
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setIndex((index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
              }
            }}/>
          <button type="button" aria-label="Close search" onClick={() => dialog.current?.close()} className="tool-secondary min-h-11">Esc</button>
        </div>
        <ul role="listbox" aria-label="Tools" id="tool-results" className="max-h-[55dvh] overflow-y-auto overscroll-contain p-2">
          {results.map((tool, i) => (
            <li role="option" aria-selected={i === index} id={'option-' + i} key={tool.path}
              onClick={() => openTool(tool)} className="flex items-center gap-3 cursor-pointer p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 aria-selected:bg-blue-100 dark:aria-selected:bg-blue-950">
              <ToolIcon tool={tool} small/><span className="min-w-0 flex-1 text-sm font-medium">{tool.name}</span>
              {tool.path === pathname && <span className="text-xs text-slate-600 dark:text-slate-300">Current</span>}
              {paths.includes(tool.path) && <span aria-label="Favorite" className="text-amber-700 dark:text-amber-300">★</span>}
              <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">{tool.category}</span>
            </li>
          ))}
        </ul>
        {!results.length && <p role="status" className="p-5 pt-1 text-sm">No tools found. Try “diff” or “epoch”.</p>}
        <p className="flex flex-wrap justify-center gap-x-3 gap-y-1 border-t border-slate-200 p-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
          <span><kbd>Ctrl / ⌘ K</kbd> to search</span>
          <span><kbd>↑ ↓</kbd> to navigate</span>
          <span><kbd>Enter</kbd> to open</span>
        </p>
      </dialog>
    </>
  );
}

export default function ToolsNavigation() {
  const pathname = usePathname();
  const { paths } = useContext(Favorites);
  return (
    <nav aria-label="Developer tools" className="p-3">
      {searchTools('', paths).map((tool, i) => (
        <div key={tool.path}>
          {(i === 0 || i === paths.length) && <h2 className="px-3 pt-3 pb-2 text-xs uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">{i < paths.length ? 'Favorites' : 'Tools'}</h2>}
          <Link href={tool.path} aria-current={pathname === tool.path ? 'page' : undefined} title={tool.description}
            className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 aria-[current=page]:bg-blue-100 aria-[current=page]:text-blue-900 dark:aria-[current=page]:bg-blue-950 dark:aria-[current=page]:text-blue-200">
            <ToolIcon tool={tool} small/>{tool.name}
          </Link>
        </div>
      ))}
    </nav>
  );
}
