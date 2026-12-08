'use client';

import React, { useState, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';
import { tools, categoryOrder, type ToolCategory } from '@/components/ToolsNavigation';

const categoryIcons: Record<ToolCategory, string> = {
  'Data & JSON': '{ }',
  'Text': 'Aa',
  'Web & Code': '</>',
  'Design & Visual': '🎨',
  'Utilities': '⚙',
};

export default function HomePage() {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ToolCategory | 'All'>('All');
  const searchRef = useRef<HTMLInputElement>(null);
  const focusSearch = useCallback(() => searchRef.current?.focus(), []);
  useKeyboardShortcut('k', focusSearch, { ctrl: true });
  const resetFilters = () => { setSearch(''); setCategoryFilter('All'); searchRef.current?.focus(); };

  const filteredTools = useMemo(() => {
    const candidates = categoryFilter === 'All' ? tools : tools.filter((tool) => tool.category === categoryFilter);
    if (!search.trim()) return candidates;
    const query = search.trim().toLowerCase();
    return candidates.filter(
      (t) =>
        t.name.toLowerCase().includes(query) ||
        t.description.toLowerCase().includes(query) ||
        t.category.toLowerCase().includes(query)
    );
  }, [search, categoryFilter]);

  const toolsByCategory = useMemo(() => {
    const map = new Map<ToolCategory, typeof tools>();
    for (const cat of categoryOrder) {
      const catTools = filteredTools.filter((t) => t.category === cat);
      if (catTools.length > 0) {
        map.set(cat, catTools);
      }
    }
    return map;
  }, [filteredTools]);

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold mb-3">React ToolBox</h1>
        <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto mb-6">
          Everyday developer tasks, one toolbox. Find a tool to compare, convert, format, or create.
        </p>

        {/* Search */}
        <div className="max-w-md mx-auto relative">
          <input
            ref={searchRef}
            type="search"
            aria-label="Search developer tools"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, task, or category…"
            className="w-full pl-4 pr-12 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
          />
          {search && (
            <button
              aria-label="Clear search"
              onClick={() => { setSearch(''); searchRef.current?.focus(); }}
              className="absolute right-1 h-11 w-11 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div role="group" aria-label="Filter tools by category" className="mb-5 flex flex-wrap justify-center gap-2">
        {(['All', ...categoryOrder] as const).map((category) => (
          <button key={category} type="button" aria-pressed={categoryFilter === category} onClick={() => setCategoryFilter(category)} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${categoryFilter === category ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-blue-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'}`}>
            {category}
          </button>
        ))}
      </div>
      <p role="status" className="mb-6 text-center text-sm text-gray-500 dark:text-gray-400">
        {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}{search.trim() ? ` matching “${search.trim()}”` : ' available'}
      </p>
      {toolsByCategory.size === 0 && (
        <div className="text-center text-gray-500 dark:text-gray-400 py-8">
          <p className="mb-2 font-medium text-gray-900 dark:text-gray-100">No tools match your search.</p>
          <p>Try another keyword or reset your filters.</p>
          <button type="button" onClick={resetFilters} className="mt-4 min-h-11 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">Show all tools</button>
        </div>
      )}

      <div className="space-y-8">
        {Array.from(toolsByCategory.entries()).map(([category, catTools]) => (
          <section key={category}>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3 flex items-center gap-2">
              <span className="font-mono text-base">{categoryIcons[category]}</span>
              {category}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {catTools.map((tool) => (
                <Link
                  key={tool.path}
                  href={tool.path}
                  className="group p-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md transition-all"
                >
                  <div className="flex items-center gap-3 mb-1">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950 text-lg font-mono text-blue-600 dark:text-blue-400">
                      {tool.icon}
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {tool.name}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-3 leading-relaxed">
                    {tool.description}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
