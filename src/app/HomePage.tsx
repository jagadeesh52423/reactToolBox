'use client';

import { useContext, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { searchTools, categoryOrder } from '@/lib/tools';
import { Favorites, FavoriteButton, ToolIcon } from '@/components/ToolsNavigation';

const filters = ['All tools', 'Favorites', ...categoryOrder] as const;

export default function HomePage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<typeof filters[number]>('All tools');
  const { paths } = useContext(Favorites);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const results = searchTools(query, paths).filter(tool =>
    category === 'All tools' || (category === 'Favorites' ? paths.includes(tool.path) : category === tool.category)
  );
  const emptyFavorites = category === 'Favorites' && !paths.length;

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 py-8 sm:py-12">
        <div className="flex flex-col gap-5 md:flex-row md:items-center justify-between">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">Developer tools</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Star your go-to tools to keep them at the top.</p>
          </div>
          <div className="relative w-full md:max-w-sm">
            <svg aria-hidden="true" className="pointer-events-none absolute left-4 top-4 text-slate-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            <input ref={input} aria-label="Search developer tools" value={query} onChange={e => setQuery(e.target.value)}
              onKeyDown={e => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Escape') setQuery('');
                if (e.key === 'Enter' && results.length) router.push(results[0].path);
              }}
              placeholder="Filter by tool, task or format…"
              className="w-full rounded-xl border border-slate-200 bg-white h-[50px] px-11 shadow-sm dark:bg-slate-900 dark:border-slate-700"/>
            {query && <button aria-label="Clear search" onClick={() => { setQuery(''); input.current?.focus(); }} className="absolute top-1 right-1 size-10 text-xl">×</button>}
          </div>
        </div>
        <div role="group" aria-label="Filter tools by category" className="mt-7 flex flex-wrap gap-2">
          {filters.map(filter => <button key={filter} aria-pressed={filter === category} onClick={() => setCategory(filter)}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:border-blue-400 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300 aria-pressed:border-blue-600 aria-pressed:bg-blue-600 aria-pressed:text-white dark:aria-pressed:bg-blue-600 dark:aria-pressed:text-white">
            {filter}{filter === 'Favorites' && paths.length > 0 ? ' · ' + paths.length : ''}
          </button>)}
        </div>
        <p role="status" className="my-5 text-sm text-slate-500 dark:text-slate-400">{results.length} {results.length === 1 ? 'tool' : 'tools'}{query.trim() && results.length > 0 ? ' · Enter opens ' + results[0].name : ''}</p>
        {!results.length && <div className="text-center py-12 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
          <p>{emptyFavorites ? 'Star a tool to add it to your favorites.' : 'No matching tools. Try a different keyword or category.'}</p>
          <button onClick={() => { setQuery(''); setCategory('All tools'); input.current?.focus(); }} className="mt-4 text-blue-600 dark:text-blue-400 font-semibold">Show all tools</button>
        </div>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map(tool => (
            <article key={tool.path} className="relative rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500">
              <Link href={tool.path} className="block p-5 h-full rounded-2xl group">
                <div className="flex items-center gap-3 pr-8">
                  <ToolIcon tool={tool}/>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{tool.category}</p>
                    <h2 className="font-semibold tracking-tight group-hover:text-blue-600 dark:group-hover:text-blue-400">{tool.name}</h2>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{tool.description}</p>
              </Link>
              <div className="absolute top-3 right-2"><FavoriteButton tool={tool}/></div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
