'use client';

import { SearchOptions } from '../models/JsonModels';
import { SearchIcon } from '@/components/shared/Icons';
import { JSON_SEARCH_SHORTCUT } from '../hooks/useCommandPalette';

interface SearchControlsProps {
    searchOptions: SearchOptions;
    matchCount: number;
    onSearchTextChange: (text: string) => void;
    onSearchLevelChange: (level: string) => void;
    onFilterToggle: (enabled: boolean) => void;
    onFuzzyToggle: (enabled: boolean) => void;
    onCaseSensitiveToggle: (enabled: boolean) => void;
    onRegexToggle: (enabled: boolean) => void;
    onKeysOnlyToggle: (enabled: boolean) => void;
    onSearch: () => void;
    onOpenPalette?: () => void;
}

export default function SearchControls({
    searchOptions,
    matchCount,
    onOpenPalette,
}: SearchControlsProps) {
    return (
        <button
            type="button"
            className="flex w-full shrink-0 items-center gap-2 border-b px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500"
            aria-label="Open JSON search"
            style={{
                borderColor: 'var(--jv-border)',
                background: 'var(--jv-bg-secondary)',
            }}
            onClick={onOpenPalette}
            title={`Open search (${JSON_SEARCH_SHORTCUT})`}
        >
            <span style={{ color: 'var(--jv-text-muted)' }}><SearchIcon size={16} /></span>
            <span
                className="min-w-0 flex-1 truncate text-sm"
                style={{
                    color: searchOptions.searchText ? 'var(--jv-text-primary)' : 'var(--jv-text-muted)',
                    fontFamily: 'var(--jv-font-sans)',
                }}
            >
                {searchOptions.searchText || 'Search...'}
            </span>

            {/* Active filters indicators */}
            {(searchOptions.isCaseSensitive || searchOptions.isRegexEnabled || searchOptions.isFuzzyEnabled || searchOptions.isKeysOnly || searchOptions.isFilterEnabled) && (
                <div className="hidden items-center gap-1 sm:flex">
                    {searchOptions.isCaseSensitive && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono" style={{ background: 'rgba(96, 165, 250, 0.15)', color: 'var(--jv-accent)' }}>Aa</span>
                    )}
                    {searchOptions.isRegexEnabled && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono" style={{ background: 'rgba(96, 165, 250, 0.15)', color: 'var(--jv-accent)' }}>.*</span>
                    )}
                    {searchOptions.isFuzzyEnabled && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono" style={{ background: 'rgba(96, 165, 250, 0.15)', color: 'var(--jv-accent)' }}>~</span>
                    )}
                    {searchOptions.isKeysOnly && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono" style={{ background: 'rgba(96, 165, 250, 0.15)', color: 'var(--jv-accent)' }}>{'{k}'}</span>
                    )}
                    {searchOptions.isFilterEnabled && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono" style={{ background: 'rgba(96, 165, 250, 0.15)', color: 'var(--jv-accent)' }}>⚡</span>
                    )}
                </div>
            )}

            {/* Match count badge */}
            {searchOptions.searchText && (
                <span
                    className="px-2 py-0.5 rounded-full text-xs font-medium"
                    style={{
                        background: matchCount > 0 ? 'rgba(96, 165, 250, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: matchCount > 0 ? 'var(--jv-accent)' : 'var(--jv-danger)',
                        fontFamily: 'var(--jv-font-mono)',
                    }}
                >
                    {matchCount}
                </span>
            )}

            {/* Cmd+K hint */}
            <kbd
                className="px-1.5 py-0.5 rounded text-[10px] border"
                style={{
                    background: 'var(--jv-bg-primary)',
                    borderColor: 'var(--jv-border)',
                    color: 'var(--jv-text-muted)',
                    fontFamily: 'var(--jv-font-mono)',
                }}
            >
                {JSON_SEARCH_SHORTCUT}
            </kbd>
        </button>
    );
}
