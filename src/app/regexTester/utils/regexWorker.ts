import { evaluateRegex, type RegexRequest, type RegexResult } from './evaluateRegex';

export const REGEX_DEBOUNCE_MS = 200;
export const REGEX_TIMEOUT_MS = 1000;
export const REGEX_MATCH_LIMIT = 10000;

const workerSource = `
    const evaluate = (${evaluateRegex.toString()});
    self.onmessage = ({ data }) => self.postMessage(evaluate(data));
`;

export function runRegexWorker(request: RegexRequest, onResult: (result: RegexResult) => void) {
    let worker: Worker | undefined;
    let url: string | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let active = true;

    const cancel = () => {
        if (!active) return;
        active = false;
        clearTimeout(timeout);
        worker?.terminate();
        if (url) URL.revokeObjectURL(url);
    };

    const finish = (result: RegexResult) => {
        if (!active) return;
        cancel();
        onResult(result);
    };

    const unavailable = () => finish({
        status: 'unavailable',
        message: 'The regex worker could not start. Try reloading the page.',
    });

    try {
        url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
        worker = new Worker(url);
        worker.onmessage = (event: MessageEvent<RegexResult>) => finish(event.data);
        worker.onerror = unavailable;
        worker.onmessageerror = unavailable;
        timeout = setTimeout(() => finish({
            status: 'timeout',
            message: 'Matching timed out. Simplify the pattern or shorten the test string.',
        }), REGEX_TIMEOUT_MS);
        worker.postMessage(request);
    } catch {
        unavailable();
    }

    return cancel;
}
