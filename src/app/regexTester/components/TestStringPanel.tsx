'use client';

import React, { useRef, useCallback, useMemo } from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import type { MatchInfo } from '../utils/evaluateRegex';

const HIGHLIGHT_LIMIT = 1000;

interface TestStringPanelProps {
    testString: string;
    matches: MatchInfo[];
    onTestStringChange: (value: string) => void;
}

/**
 * TestStringPanel Component
 *
 * Left panel containing the test string input with a match highlighting overlay.
 * Uses a layered approach: a background div renders highlighted match regions,
 * while a transparent textarea sits on top for editing.
 */
export default function TestStringPanel({
    testString,
    matches,
    onTestStringChange,
}: TestStringPanelProps) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const highlightRef = useRef<HTMLDivElement>(null);

    const handleScroll = useCallback(() => {
        if (textareaRef.current && highlightRef.current) {
            highlightRef.current.scrollTop = textareaRef.current.scrollTop;
            highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
        }
    }, []);

    const highlightSummary = matches.length > HIGHLIGHT_LIMIT
        ? `Highlights limited to the first ${HIGHLIGHT_LIMIT.toLocaleString('en-US')} matches`
        : `${matches.length} match${matches.length !== 1 ? 'es' : ''}`;

    const highlights = useMemo(() => {
        const segments: React.ReactNode[] = [];
        let cursor = 0;

        for (const match of matches.slice(0, HIGHLIGHT_LIMIT)) {
            if (!match.fullMatch.length) continue;

            segments.push(testString.slice(cursor, match.index));
            cursor = match.index + match.fullMatch.length;
            segments.push(
                <mark key={match.index} className="bg-yellow-200 dark:bg-yellow-700/50 text-transparent rounded-sm">
                    {testString.slice(match.index, cursor)}
                </mark>
            );
        }

        segments.push(testString.slice(cursor), '\n');
        return segments;
    }, [matches, testString]);

    return (
        <div className="tool-panel flex min-h-0 min-w-0 flex-col overflow-hidden">
            <PanelHeader title="Test String">
                {matches.length > 0 && (
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                        {highlightSummary}
                    </span>
                )}
            </PanelHeader>

            <div className="relative h-56 overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1">
                {/* Highlight overlay (behind the textarea) */}
                <div
                    ref={highlightRef}
                    className="absolute inset-0 px-4 py-4 font-mono text-sm overflow-auto pointer-events-none whitespace-pre-wrap break-words text-transparent"
                    style={{ lineHeight: '24px' }}
                    aria-hidden="true"
                >
                    {highlights}
                </div>

                {/* Transparent textarea (on top for editing) */}
                <textarea
                    ref={textareaRef}
                    value={testString}
                    onChange={(e) => onTestStringChange(e.target.value)}
                    onScroll={handleScroll}
                    placeholder="Enter test string to match against..."
                    className="relative w-full h-full px-4 py-4 font-mono text-sm bg-transparent text-gray-900 dark:text-slate-100 resize-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 overflow-auto whitespace-pre-wrap break-words"
                    style={{ lineHeight: '24px', caretColor: 'auto' }}
                    spellCheck={false}
                    aria-label="Test string input"
                />
            </div>
        </div>
    );
}
