'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { getFavoriteToolPaths, tools } from '@/lib/tools';
import { ThemeToggle } from './ThemeToggle';
import ToolsNavigation, { Favorites, FavoriteButton, ToolSwitcher } from './ToolsNavigation';

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const tool = tools.find(t => t.path === pathname);
  const [collapsed, setCollapsed] = useLocalStorage('sidebarCollapsed', false);
  const [saved, setSaved] = useLocalStorage<string[]>('reactToolBox_favorites', []);
  const paths = getFavoriteToolPaths(saved);
  // The Base64 tool used to save its input, which may be a password.
  useEffect(() => { try { localStorage.removeItem('reactToolBox_base64_input'); } catch { /* storage is blocked */ } }, []);
  function toggle(path: string) {
    setSaved(previous => {
      const favorites = getFavoriteToolPaths(previous);
      return favorites.includes(path) ? favorites.filter(favorite => favorite !== path) : [...favorites, path];
    });
  }

  return (
    <Favorites.Provider value={{ paths, toggle }}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-3 focus:text-white">Skip to content</a>
      <header className={`sticky top-0 z-50 border-b border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 ${tool ? 'h-[var(--tool-header-height)]' : 'h-16'}`}>
        <div className="flex h-16 items-center gap-1 px-2 sm:gap-2 sm:px-4">
          {tool && (
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              aria-expanded={!collapsed}
              aria-controls="tool-navigation"
              aria-label={collapsed ? 'Show tool sidebar' : 'Hide tool sidebar'}
              title={collapsed ? 'Show tool sidebar' : 'Hide tool sidebar'}
              className="hidden size-11 shrink-0 place-items-center rounded-lg hover:bg-slate-100 lg:grid dark:hover:bg-slate-800"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M9 4v16"/></svg>
            </button>
          )}
          <nav aria-label={tool ? 'Breadcrumb' : 'Home'} className="flex min-w-0 items-center gap-3">
            <Link href="/" aria-label="React Toolbox home" className="flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-lg px-1 text-sm font-semibold tracking-tight">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-blue-700 font-mono text-base text-white">&lt;/&gt;</span>
              <span className="hidden sm:inline">React Toolbox</span>
            </Link>
            {tool && (
              <div className="absolute inset-x-0 top-16 flex h-[37px] min-w-0 items-center gap-2 border-t border-slate-200 px-3 text-sm dark:border-slate-800 md:static md:h-auto md:border-l md:border-t-0 md:px-3">
                <Link href="/" className="inline-flex h-full shrink-0 items-center text-slate-600 hover:underline md:hidden dark:text-slate-300">Tools</Link>
                <span aria-hidden="true" className="text-slate-500 md:hidden dark:text-slate-400">/</span>
                <h1 id="tool-title" className="min-w-0 font-semibold" aria-current="page">{tool.name}</h1>
              </div>
            )}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            {tool && <FavoriteButton tool={tool} />}
            <ToolSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="flex w-full flex-1">
        {tool && <aside id="tool-navigation" className={'hidden w-56 shrink-0 border-r border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-800 ' + (collapsed ? '' : 'lg:block')}>
          <div className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto custom-scrollbar"><ToolsNavigation/></div>
        </aside>}
        <main id="main-content" aria-labelledby={tool ? 'tool-title' : undefined} tabIndex={-1} className="min-w-0 flex-1 scroll-mt-[var(--tool-header-height)] focus:outline-none">
          {children}
        </main>
      </div>
    </Favorites.Provider>
  );
}
