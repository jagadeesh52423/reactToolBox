'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useRegexResult } from '../hooks/useRegexResult';
import type { MatchInfo } from '../utils/evaluateRegex';
import { readRegexLiteral } from '../utils/regexLiteral';
import RegexInputBar from './RegexInputBar';
import TestStringPanel from './TestStringPanel';
import ResultsPanel from './ResultsPanel';

interface Flags {
    g: boolean;
    i: boolean;
    m: boolean;
    s: boolean;
    u: boolean;
}

const EMPTY_MATCHES: MatchInfo[] = [];

export default function RegexTesterTool() {
    const searchParams = useSearchParams();
    const urlPattern = searchParams.get('pattern');
    const urlFlags = searchParams.get('flags');
    const urlTest = searchParams.get('test');

    const [pattern, setPattern] = useLocalStorage('reactToolBox_regexTester_pattern', '');
    const [keepSlashes, setKeepSlashes] = useState(false);
    const [toggledFlags, setFlags] = useState<Flags>({ g: true, i: false, m: false, s: false, u: false });
    const [testString, setTestString] = useLocalStorage('reactToolBox_regexTester_testString', '');

    // URL params take priority on mount
    useEffect(() => {
        if (urlPattern !== null) setPattern(urlPattern);
        if (urlTest !== null) setTestString(urlTest);
        if (urlFlags !== null) {
            setFlags({
                g: urlFlags.includes('g'),
                i: urlFlags.includes('i'),
                m: urlFlags.includes('m'),
                s: urlFlags.includes('s'),
                u: urlFlags.includes('u'),
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const literal = useMemo(() => readRegexLiteral(pattern), [pattern]);
    const applied = keepSlashes ? null : literal;
    const source = applied?.source ?? pattern;
    // A literal carries its own flags, so the buttons show and edit those.
    const flags = useMemo<Flags>(() => applied ? {
        g: applied.flags.includes('g'),
        i: applied.flags.includes('i'),
        m: applied.flags.includes('m'),
        s: applied.flags.includes('s'),
        u: applied.flags.includes('u'),
    } : toggledFlags, [applied, toggledFlags]);

    // Build the flag string from the flags object
    const flagString = useMemo(() => {
        return (Object.keys(flags) as (keyof Flags)[])
            .filter((key) => flags[key])
            .join('');
    }, [flags]);

    const result = useRegexResult(source, flagString, testString);
    const matches = result?.status === 'success' ? result.matches : EMPTY_MATCHES;

    const handleFlagToggle = useCallback((flag: keyof Flags) => {
        if (applied) {
            const next = applied.flags.includes(flag) ? applied.flags.replace(flag, '') : applied.flags + flag;
            setPattern(`/${applied.source}/${next}`);
        } else {
            setFlags((prev) => ({ ...prev, [flag]: !prev[flag] }));
        }
    }, [applied, setPattern]);

    // "Match the slashes" holds only for the pattern it was chosen for.
    const handlePatternChange = useCallback((nextPattern: string) => {
        setPattern(nextPattern);
        setKeepSlashes(false);
    }, [setPattern]);

    return (
        <section className="tool-page flex min-h-[var(--tool-content-height)] min-w-0 flex-col gap-4 p-3 sm:p-4 lg:h-[var(--tool-content-height)]">
            <RegexInputBar
                pattern={pattern}
                flags={flags}
                error={result?.status === 'invalid' ? result.message : null}
                onPatternChange={handlePatternChange}
                onFlagToggle={handleFlagToggle}
                onPresetSelect={handlePatternChange}
                literal={literal}
                keepSlashes={keepSlashes}
                onKeepSlashesChange={setKeepSlashes}
            />
            <div className="grid min-h-0 min-w-0 flex-1 gap-4 lg:grid-cols-2 lg:grid-rows-1">
                <TestStringPanel
                    testString={testString}
                    matches={matches}
                    onTestStringChange={setTestString}
                />
                <ResultsPanel
                    matches={matches}
                    pattern={source}
                    testString={testString}
                    flags={flagString}
                    result={result}
                />
            </div>
        </section>
    );
}
