'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import CopyButton from '@/components/common/CopyButton';
import PanelHeader from '@/components/common/PanelHeader';
import { useFileIO } from '@/hooks/useFileIO';
import { DownloadIcon } from '@/components/shared/Icons';

import type { MatchInfo, RegexResult } from '../utils/evaluateRegex';

const MATCHES_PER_PAGE = 50;

interface ResultsPanelProps {
    matches: MatchInfo[];
    pattern: string;
    testString: string;
    flags: string;
    result: RegexResult | null;
}

export default function ResultsPanel({ matches, pattern, testString, flags, result }: ResultsPanelProps) {
    const { downloadFile } = useFileIO();
    const resultsRef = useRef<HTMLDivElement>(null);
    const [pagination, setPagination] = useState<{ matches: MatchInfo[]; page: number }>();
    const page = pagination?.matches === matches ? pagination.page : 0;
    const start = page * MATCHES_PER_PAGE;
    const end = Math.min(start + MATCHES_PER_PAGE, matches.length);
    const truncated = result?.status === 'success' && result.truncated;
    const matchText = useMemo(() => matches.map(match => match.fullMatch).join('\n'), [matches]);

    function changePage(nextPage: number) {
        setPagination({ matches, page: nextPage });
        if (resultsRef.current) resultsRef.current.scrollTop = 0;
    }

    const handleDownload = useCallback(() => {
        const lines = matches.map((m, i) => {
            let entry = `Match ${i + 1}: "${m.fullMatch}" at index ${m.index}`;
            if (m.captures.length > 0) {
                entry += `\n  Captures: ${m.captures.map((c, j) => `$${j + 1}="${c}"`).join(', ')}`;
            }
            if (m.groups && Object.keys(m.groups).length > 0) {
                entry += `\n  Groups: ${Object.entries(m.groups).map(([k, v]) => `${k}="${v}"`).join(', ')}`;
            }
            return entry;
        });
        const report = [
            `Pattern: /${pattern}/${flags}`,
            `Matches included: ${matches.length}`,
            ...(truncated ? ['Additional matches were omitted because the match limit was reached.'] : []),
            '',
            ...lines,
        ].join('\n');
        downloadFile(report, 'regex-matches.txt');
    }, [matches, pattern, flags, truncated, downloadFile]);

    return (
        <div className="tool-panel flex min-h-56 min-w-0 flex-col overflow-hidden lg:min-h-0">
            <PanelHeader title="Results">
                {matches.length > 0 && (
                    <>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            {matches.length.toLocaleString('en-US')} match{matches.length !== 1 ? 'es' : ''}
                        </span>
                        <CopyButton text={matchText} label="Copy matches" />
                        <button type="button" onClick={handleDownload} className="tool-secondary" aria-label="Download match report">
                            <DownloadIcon size={16} />
                            Report
                        </button>
                    </>
                )}
            </PanelHeader>

            {truncated && (
                <p role="status" className="px-4 pt-3 text-xs text-gray-600 dark:text-gray-300">
                    Copy and report include the first {matches.length.toLocaleString('en-US')} matches. The remaining matches were omitted.
                </p>
            )}

            {matches.length === 1 && !matchText && (
                <p className="px-3 pt-2 text-xs text-slate-600 dark:text-slate-300">The match contains no text.</p>
            )}

            <div ref={resultsRef} className="max-h-[24rem] min-h-0 flex-1 overflow-auto p-3 lg:max-h-none">
                {!pattern && (
                    <p className="flex items-center justify-center h-full text-center text-sm text-gray-500 dark:text-slate-400">
                        Enter a regex pattern and test string to see matches
                    </p>
                )}
                {pattern && !result && (
                    <p role="status" className="flex items-center justify-center h-full text-sm text-gray-500 dark:text-slate-400">
                        Checking pattern…
                    </p>
                )}
                {result?.status === 'success' && matches.length === 0 && (
                    <p role="status" className="flex items-center justify-center h-full text-sm text-gray-500 dark:text-slate-400">
                        {testString ? 'No matches' : 'Enter a test string to see matches'}
                    </p>
                )}
                {(result?.status === 'timeout' || result?.status === 'unavailable') && (
                    <p role="status" className="flex items-center justify-center h-full text-center text-sm text-red-600 dark:text-red-400">
                        {result.message}
                    </p>
                )}

                {/* Match results */}
                {matches.length > 0 && (
                    <div className="space-y-2">
                        {matches.slice(start, end).map((match, idx) => (
                            <div
                                key={`${match.index}-${idx}`}
                                className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
                            >
                                {/* Match header */}
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                        Match {start + idx + 1}
                                    </span>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs text-slate-600 dark:text-slate-400">
                                            Index: {match.index}
                                        </span>
                                        {match.fullMatch && (
                                            <CopyButton text={match.fullMatch} ariaLabel={`Copy match ${start + idx + 1}`} />
                                        )}
                                    </div>
                                </div>

                                {/* Full match */}
                                <div className="mb-2">
                                    <span className="break-all whitespace-pre-wrap font-mono text-sm bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-200 px-1.5 py-0.5 rounded">
                                        {match.fullMatch || 'Empty match'}
                                    </span>
                                </div>

                                {/* Capture groups */}
                                {match.captures.length > 0 && (
                                    <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700/50">
                                        <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                                            Capture Groups
                                        </div>
                                        <div className="space-y-1">
                                            {match.captures.map((capture, capIdx) => (
                                                <div key={capIdx} className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                                                    <span className="text-slate-600 dark:text-slate-400 font-mono w-6 text-right">
                                                        ${capIdx + 1}
                                                    </span>
                                                    <span className="min-w-0 break-all whitespace-pre-wrap font-mono text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-900/30 px-1.5 py-0.5 rounded">
                                                        {capture ?? 'undefined'}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Named groups */}
                                {match.groups && Object.keys(match.groups).length > 0 && (
                                    <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700/50">
                                        <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                                            Named Groups
                                        </div>
                                        <div className="space-y-1">
                                            {Object.entries(match.groups).map(([name, value]) => (
                                                <div key={name} className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                                                    <span className="min-w-0 break-all font-mono text-slate-600 dark:text-slate-400">
                                                        {name}
                                                    </span>
                                                    <span className="min-w-0 break-all whitespace-pre-wrap font-mono text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded">
                                                        {value ?? 'undefined'}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
            {matches.length > MATCHES_PER_PAGE && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 px-4 py-2 text-xs text-gray-600 dark:border-slate-700 dark:text-gray-300">
                    <span aria-live="polite">{start + 1}–{end} of {matches.length}</span>
                    <div className="flex gap-2">
                        <button type="button" disabled={page === 0} onClick={() => changePage(page - 1)}
                            className="tool-secondary">
                            Previous
                        </button>
                        <button type="button" disabled={end === matches.length} onClick={() => changePage(page + 1)}
                            className="tool-secondary">
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
