export interface RegexRequest {
    pattern: string;
    flags: string;
    testString: string;
    matchLimit: number;
}

export interface MatchInfo {
    fullMatch: string;
    index: number;
    groups: Record<string, string | undefined> | null;
    captures: (string | undefined)[];
}

export type RegexResult =
    | { status: 'success'; matches: MatchInfo[]; truncated: boolean }
    | { status: 'invalid' | 'timeout' | 'unavailable'; message: string };

// The Blob worker serializes this function, so it must only reference its parameters and built-ins.
export function evaluateRegex({ pattern, flags, testString, matchLimit }: RegexRequest): RegexResult {
    try {
        const regex = new RegExp(pattern, flags);
        const matches: MatchInfo[] = [];
        if (!testString) return { status: 'success', matches, truncated: false };

        const candidates = regex.global ? testString.matchAll(regex) : [regex.exec(testString)];
        for (const match of candidates) {
            if (!match) break;
            if (matches.length === matchLimit) return { status: 'success', matches, truncated: true };

            matches.push({
                fullMatch: match[0],
                index: match.index,
                groups: match.groups ?? null,
                captures: match.slice(1),
            });
        }

        return { status: 'success', matches, truncated: false };
    } catch (error) {
        return {
            status: 'invalid',
            message: error instanceof Error ? error.message : 'Invalid regular expression',
        };
    }
}
