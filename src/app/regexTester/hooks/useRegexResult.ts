import { useEffect, useMemo, useState } from 'react';
import type { RegexRequest, RegexResult } from '../utils/evaluateRegex';
import { REGEX_DEBOUNCE_MS, REGEX_MATCH_LIMIT, runRegexWorker } from '../utils/regexWorker';

export function useRegexResult(pattern: string, flags: string, testString: string) {
    const request = useMemo(() => ({ pattern, flags, testString, matchLimit: REGEX_MATCH_LIMIT }), [pattern, flags, testString]);
    const [outcome, setOutcome] = useState<{ request: RegexRequest; result: RegexResult }>();

    useEffect(() => {
        if (!request.pattern) return;

        let cancelWorker: (() => void) | undefined;
        const debounce = setTimeout(() => {
            cancelWorker = runRegexWorker(request, (result) => setOutcome({ request, result }));
        }, REGEX_DEBOUNCE_MS);

        return () => {
            clearTimeout(debounce);
            cancelWorker?.();
        };
    }, [request]);

    return outcome?.request === request ? outcome.result : null;
}
