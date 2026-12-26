'use client';

import React from 'react';
import PresetsDropdown from './PresetsDropdown';

interface Flags {
    g: boolean;
    i: boolean;
    m: boolean;
    s: boolean;
    u: boolean;
}

interface RegexInputBarProps {
    pattern: string;
    flags: Flags;
    error: string | null;
    onPatternChange: (pattern: string) => void;
    onFlagToggle: (flag: keyof Flags) => void;
    onPresetSelect: (pattern: string) => void;
    literal: { source: string; flags: string } | null;
    keepSlashes: boolean;
    onKeepSlashesChange: (keep: boolean) => void;
}

/**
 * RegexInputBar Component
 *
 * Top bar containing the regex pattern input field, flag toggle buttons,
 * and a presets dropdown for quick pattern selection.
 */
export default function RegexInputBar({
    pattern,
    flags,
    error,
    onPatternChange,
    onFlagToggle,
    onPresetSelect,
    literal,
    keepSlashes,
    onKeepSlashesChange,
}: RegexInputBarProps) {
    const flagKeys: (keyof Flags)[] = ['g', 'i', 'm', 's', 'u'];
    const flagLabels = {
        g: { name: 'Global', help: 'Find every match' },
        i: { name: 'Ignore case', help: 'Match uppercase and lowercase equally' },
        m: { name: 'Multiline', help: 'Match ^ and $ at line boundaries' },
        s: { name: 'Dot all', help: 'Let . match line breaks' },
        u: { name: 'Unicode', help: 'Match whole characters such as emoji and enable \\p{L}' },
    };

    return (
        <div className="tool-panel relative">
            <div className="tool-toolbar rounded-t-[inherit] border-b-0">
                {/* Regex delimiters and input */}
                <div className="flex min-w-0 flex-[1_1_16rem] items-center">
                    <span className="text-lg font-mono text-gray-400 dark:text-slate-500 mr-1">/</span>
                    <input
                        type="text"
                        value={pattern}
                        onChange={(e) => onPatternChange(e.target.value)}
                        placeholder="Enter regex pattern..."
                        className="tool-field min-h-9 min-w-0 flex-1 font-mono aria-invalid:border-red-500"
                        spellCheck={false}
                        aria-label="Regular expression pattern"
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? "regex-pattern-error" : undefined}
                    />
                    <span className="text-lg font-mono text-gray-400 dark:text-slate-500 ml-1">/</span>
                </div>

                {/* Flag toggles */}
                <div role="group" aria-label="Regular expression flags" className="flex flex-wrap items-center gap-2">
                    {flagKeys.map((flag) => (
                        <button
                            key={flag}
                            type="button"
                            onClick={() => onFlagToggle(flag)}
                            className={flags[flag] ? 'tool-primary' : 'tool-secondary'}
                            title={flagLabels[flag].help}
                            aria-pressed={flags[flag]}
                        >
                            <span className="font-mono" aria-hidden="true">{flag}</span>
                            {flagLabels[flag].name}
                        </button>
                    ))}
                </div>

                {/* Presets dropdown */}
                <PresetsDropdown onSelect={onPresetSelect} />
            </div>

            {literal && (
                <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                    <p role="status" className="min-w-0 break-all">
                        {keepSlashes
                            ? 'The slashes are matched as characters.'
                            : <>Read as pattern <code>{literal.source}</code> with {literal.flags ? <>flags <code>{literal.flags}</code></> : 'no flags'}.</>}
                    </p>
                    <button type="button" className="tool-secondary" onClick={() => onKeepSlashesChange(!keepSlashes)}>
                        {keepSlashes ? 'Read as /pattern/flags' : 'Match the slashes instead'}
                    </button>
                </div>
            )}

            {/* Error message */}
            {error && (
                <div role="status" id="regex-pattern-error" className="border-t border-red-200 bg-red-50 px-3 py-2 dark:border-red-900 dark:bg-red-950">
                    <p className="break-words font-mono text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
            )}
        </div>
    );
}
