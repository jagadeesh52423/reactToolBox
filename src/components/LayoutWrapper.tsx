'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import ToolsNavigation, { tools } from './ToolsNavigation';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';

interface LayoutWrapperProps {
  children: React.ReactNode;
}

const LayoutWrapper: React.FC<LayoutWrapperProps> = ({ children }) => {
  const pathname = usePathname();
  const isHomePage = pathname === '/';
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const navigationRef = useRef<HTMLElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const currentTool = tools.find((tool) => tool.path === pathname);

  useEffect(() => {
    try {
      setIsSidebarCollapsed(localStorage.getItem('sidebarCollapsed') === 'true');
    } catch { /* Navigation still works when storage is unavailable. */ }
  }, []);

  useEffect(() => { setIsMobileOpen(false); }, [pathname]);

  const focusSearch = useCallback(() => {
    if (isHomePage) return;
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setIsSidebarCollapsed(false);
    } else {
      setIsMobileOpen(true);
    }
    requestAnimationFrame(() => navigationRef.current?.querySelector('input')?.focus());
  }, [isHomePage]);

  useKeyboardShortcut('k', focusSearch, { ctrl: true });

  const toggleSidebar = () => {
    const next = !isSidebarCollapsed;
    setIsSidebarCollapsed(next);
    try { localStorage.setItem('sidebarCollapsed', String(next)); } catch { /* Optional preference. */ }
  };

  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-3 focus:text-white">
        Skip to content
      </a>
      <div className="flex w-full flex-col lg:flex-row">
        {!isHomePage && (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-900 lg:hidden">
              <span className="truncate text-sm font-medium">{currentTool?.name ?? 'Developer tools'}</span>
              <button ref={mobileToggleRef} type="button" aria-expanded={isMobileOpen} aria-controls="tool-navigation" onClick={() => setIsMobileOpen(!isMobileOpen)} className="min-h-11 shrink-0 rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium dark:border-gray-700 dark:bg-gray-800">
                {isMobileOpen ? 'Close tools' : 'Browse tools'} <span aria-hidden="true">{isMobileOpen ? '▴' : '▾'}</span>
              </button>
            </div>
            <aside
              id="tool-navigation"
              ref={navigationRef}
              aria-label="Tool navigation"
              onKeyDown={(event) => {
                if (event.key === 'Escape' && isMobileOpen) {
                  setIsMobileOpen(false);
                  mobileToggleRef.current?.focus();
                }
              }}
              className={`${isMobileOpen ? 'block' : 'hidden'} ${isSidebarCollapsed ? 'lg:hidden' : 'lg:block'} shrink-0 border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900 lg:w-60 lg:border-b-0 lg:border-r`}
            >
              <div className="max-h-[65dvh] overflow-y-auto lg:sticky lg:top-24 lg:max-h-[calc(100dvh-6rem)]">
                <ToolsNavigation onNavigate={() => setIsMobileOpen(false)} />
              </div>
            </aside>
          </>
        )}
        <div className="min-w-0 flex-1">
          {!isHomePage && (
            <div className="hidden border-b border-gray-200 px-4 py-2 dark:border-gray-800 lg:flex">
              <button type="button" onClick={toggleSidebar} aria-expanded={!isSidebarCollapsed} aria-controls="tool-navigation" className="rounded-md px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800">
                {isSidebarCollapsed ? 'Show tools' : 'Hide tools'} <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">Ctrl / ⌘ K to search</span>
              </button>
            </div>
          )}
          <main id="main-content" tabIndex={-1} className="min-w-0 focus:outline-none">{children}</main>
        </div>
      </div>
    </>
  );
};

export default LayoutWrapper;
