import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { runInNewContext } from 'node:vm';
import { evaluateRegex, type RegexRequest, type RegexResult } from './evaluateRegex';
import { REGEX_MATCH_LIMIT, REGEX_TIMEOUT_MS, runRegexWorker } from './regexWorker';

const request: RegexRequest = {
    pattern: '(?<letter>a)(b)?',
    flags: 'gi',
    testString: 'Ab a',
    matchLimit: REGEX_MATCH_LIMIT,
};

test('retains match positions and participating and optional captures', () => {
    const result = evaluateRegex(request);
    assert.equal(result.status, 'success');
    assert.deepEqual(result.matches.map((match) => [match.fullMatch, match.index, match.captures, match.groups?.letter]), [
        ['Ab', 0, ['A', 'b'], 'A'],
        ['a', 3, ['a', undefined], 'a'],
    ]);

    const first = evaluateRegex({ ...request, flags: 'i' });
    assert.equal(first.status, 'success');
    assert.deepEqual(first.matches.map((match) => match.index), [0]);
});

test('validates empty test strings and supports native multiline and dot-all flags', () => {
    const empty = evaluateRegex({ ...request, testString: '' });
    assert.deepEqual(empty, { status: 'success', matches: [], truncated: false });
    assert.equal(evaluateRegex({ ...request, pattern: '[', testString: '' }).status, 'invalid');

    const result = evaluateRegex({ ...request, pattern: '^a.b$', flags: 'gms', testString: 'x\na\nb\nx' });
    assert.equal(result.status, 'success');
    assert.equal(result.matches[0].fullMatch, 'a\nb');
});

test('advances zero-length matches by Unicode code point and handles no matches', () => {
    const zeroLength = evaluateRegex({ ...request, pattern: '(?:)', flags: 'gu', testString: '😀x' });
    assert.equal(zeroLength.status, 'success');
    assert.deepEqual(zeroLength.matches.map((match) => match.index), [0, 2, 3]);
    assert.deepEqual(evaluateRegex({ ...request, pattern: 'q' }), { status: 'success', matches: [], truncated: false });
});

test('reports truncation only when matches were omitted', () => {
    const many = { ...request, pattern: 'a', testString: 'a'.repeat(REGEX_MATCH_LIMIT) };
    const exact = evaluateRegex(many);
    assert.equal(exact.status, 'success');
    assert.equal(exact.matches.length, REGEX_MATCH_LIMIT);
    assert.equal(exact.truncated, false);

    const beyond = evaluateRegex({ ...many, testString: many.testString + 'a' });
    assert.equal(beyond.status, 'success');
    assert.equal(beyond.matches.length, REGEX_MATCH_LIMIT);
    assert.equal(beyond.truncated, true);
});

class WorkerDouble {
    onmessage?: (event: { data: RegexResult }) => void;
    onerror?: () => void;
    onmessageerror?: () => void;
    terminated = false;

    constructor(readonly url: string) {}
    postMessage() {}
    terminate() {
        this.terminated = true;
    }
}

function installWorker(t: TestContext) {
    class TestWorker extends WorkerDouble {
        static current: WorkerDouble;

        constructor(url: string) {
            super(url);
            TestWorker.current = this;
        }
    }

    const originalWorker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
    Object.defineProperty(globalThis, 'Worker', { configurable: true, value: TestWorker });
    t.after(() => {
        if (originalWorker) Object.defineProperty(globalThis, 'Worker', originalWorker);
        else Reflect.deleteProperty(globalThis, 'Worker');
    });
    return () => TestWorker.current;
}

test('executes the same evaluator in the generated local worker script', async (t) => {
    const getWorker = installWorker(t);
    const onResult = t.mock.fn();
    const cancel = runRegexWorker(request, onResult);
    t.after(cancel);
    const worker = getWorker();
    const source = await (await fetch(worker.url)).text();
    const scope = { postMessage: (data: RegexResult) => worker.onmessage?.({ data }) };
    runInNewContext(source + '\nself.onmessage({ data: request });', { self: scope, request });

    assert.equal(onResult.mock.calls[0].arguments[0].matches[0].fullMatch, 'Ab');
    assert.equal(worker.terminated, true);
    await assert.rejects(fetch(worker.url));
});

test('terminates a timed-out worker and ignores messages after cancellation', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const getWorker = installWorker(t);
    const onResult = t.mock.fn();
    const cancel = runRegexWorker(request, onResult);
    const staleWorker = getWorker();
    cancel();
    staleWorker.onmessage?.({ data: evaluateRegex(request) });
    assert.equal(staleWorker.terminated, true);
    assert.equal(onResult.mock.calls.length, 0);

    runRegexWorker(request, onResult);
    const slowWorker = getWorker();
    t.mock.timers.tick(REGEX_TIMEOUT_MS);
    assert.equal(slowWorker.terminated, true);
    assert.equal(onResult.mock.calls[0].arguments[0].status, 'timeout');
    slowWorker.onmessage?.({ data: evaluateRegex(request) });
    assert.equal(onResult.mock.calls.length, 1);
});

test('reports worker startup errors and releases its resources', (t) => {
    const getWorker = installWorker(t);
    const onResult = t.mock.fn();
    runRegexWorker(request, onResult);
    const worker = getWorker();
    worker.onerror?.();
    assert.equal(worker.terminated, true);
    assert.equal(onResult.mock.calls[0].arguments[0].status, 'unavailable');
});

test('the u flag matches Unicode properties and whole characters, and reports stricter syntax', () => {
    const letters = evaluateRegex({ ...request, pattern: '\\p{L}+', flags: 'gu', testString: 'héllo 1' });
    assert.equal(letters.status, 'success');
    assert.deepEqual(letters.matches.map((match) => match.fullMatch), ['héllo']);

    const emoji = evaluateRegex({ ...request, pattern: '.', flags: 'gu', testString: '😀' });
    assert.equal(emoji.status, 'success');
    assert.deepEqual(emoji.matches.map((match) => match.fullMatch), ['😀']);

    assert.equal(evaluateRegex({ ...request, pattern: '\\-', flags: 'gu' }).status, 'invalid');
    assert.equal(evaluateRegex({ ...request, pattern: '\\-', flags: 'g' }).status, 'success');
});
