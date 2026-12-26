import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import React, { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { DiffResultDisplay } from '../components/DiffResultDisplay';
import TextDiffViewer from '../components/TextDiffViewer';
import { CompareMode, DiffLine, DiffResult, DiffType } from '../models/DiffModels';
import { TextCompareService } from '../services/TextCompareService';

const compareService = new TextCompareService();

function withWorkspace(run: (workspace: {
  root: ReturnType<typeof createRoot>;
  container: HTMLElement;
  window: JSDOM['window'];
  scrolled: HTMLElement[];
  click: (name: string, within?: Element) => void;
}) => void) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
  const globals = {
    React,
    window: dom.window,
    document: dom.window.document,
    Element: dom.window.Element,
    IS_REACT_ACT_ENVIRONMENT: true,
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
  };
  const previousGlobals = Object.fromEntries(Object.keys(globals).map((key) => [key, Reflect.get(globalThis, key)]));
  Object.assign(globalThis, globals);

  const container = dom.window.document.getElementById('root')!;
  const root = createRoot(container);
  const scrolled: HTMLElement[] = [];
  Object.defineProperty(dom.window.HTMLElement.prototype, 'scrollIntoView', {
    value(this: HTMLElement) {
      scrolled.push(this);
    },
  });

  function click(name: string, within = container as Element) {
    const button = Array.from(within.querySelectorAll('button')).find((element) => (
      element.getAttribute('aria-label') ?? element.textContent?.trim()
    ) === name);
    assert.ok(button, `Missing button ${name}`);
    assert.equal(button.disabled, false, `Disabled button ${name}`);
    act(() => button.click());
  }

  try {
    run({ root, container, window: dom.window, scrolled, click });
  } finally {
    act(() => root.unmount());
    for (const [key, value] of Object.entries(previousGlobals)) {
      if (value === undefined) Reflect.deleteProperty(globalThis, key);
      else Reflect.set(globalThis, key, value);
    }
    dom.window.close();
  }
}

function pairedResult(lines: number, changeAt: (index: number) => boolean): DiffResult {
  const side = (name: 'old' | 'new'): DiffLine[] => Array.from({ length: lines }, (_, index) => ({
    lineNumber: index + 1,
    type: changeAt(index) ? DiffType.CHANGED : DiffType.UNCHANGED,
    text: changeAt(index) ? `${name} line ${index + 1}` : `common line ${index + 1}`,
  }));
  return { left: side('old'), right: side('new') };
}

function tableRows(container: Element, view: 'Split' | 'Unified'): Element[] {
  const table = container.querySelector(`[aria-label="${view} diff"]`);
  assert.ok(table);
  return Array.from(table.children).slice(1);
}

function openSettings(container: Element) {
  const summary = container.querySelector<HTMLElement>('details > summary[aria-label="Settings"]');
  assert.ok(summary);
  const details = summary.parentElement as HTMLDetailsElement;
  assert.equal(details.open, false);
  act(() => summary.click());
  assert.equal(details.open, true);
  return { details, summary };
}

test('unified view keeps removals ahead of additions across pages and retains both line numbers', () => {
  withWorkspace(({ root, container, click }) => {
    const diffResult = pairedResult(102, (index) => index > 0);
    act(() => root.render(createElement(DiffResultDisplay, { diffResult, compareService, compareMode: CompareMode.LINE })));
    click('Unified');

    const firstPage = tableRows(container, 'Unified');
    assert.equal(firstPage.length, 100);
    assert.deepEqual(Array.from(firstPage[0].firstElementChild!.children).slice(0, 2).map((cell) => cell.textContent), ['1', '1']);
    assert.match(firstPage[99].textContent ?? '', /-Removed old line 100$/);
    assert.doesNotMatch(firstPage.map((row) => row.textContent).join('\n'), /Added/);

    click('Next page');
    const secondPage = tableRows(container, 'Unified');
    assert.match(secondPage[0].textContent ?? '', /-Removed old line 101$/);
    assert.match(secondPage[1].textContent ?? '', /-Removed old line 102$/);
    assert.match(secondPage[2].textContent ?? '', /\+Added new line 2$/);
    assert.deepEqual(Array.from(secondPage[2].firstElementChild!.children).slice(0, 2).map((cell) => cell.textContent), ['', '2']);
    assert.match(container.querySelector('[role="status"]')?.textContent ?? '', /Page 2 of 3 · Change 1 of 1/);

    click('Next page');
    const lastPage = tableRows(container, 'Unified');
    assert.equal(lastPage.length, 3);
    assert.match(lastPage[2].textContent ?? '', /\+Added new line 102$/);
  });
});

test('change navigation finds distant edits and retains the selection through view and filter switches', () => {
  withWorkspace(({ root, container, scrolled, click }) => {
    const diffResult = pairedResult(310, (index) => index === 130 || index === 300);
    act(() => root.render(createElement(DiffResultDisplay, { diffResult, compareService, compareMode: CompareMode.LINE })));
    const navigation = container.querySelector('[aria-label="Diff navigation"]');
    const buttons = Array.from(navigation?.querySelectorAll('button') ?? []);
    assert.deepEqual(buttons.map((button) => button.getAttribute('aria-label')), [
      'First change', 'Previous change', 'Next change', 'Previous page', 'Next page',
    ]);
    assert.ok(buttons.every((button) => button.title === button.getAttribute('aria-label') && button.querySelector('[aria-hidden="true"]')));

    function assertSelected(text: RegExp, position: RegExp) {
      const active = container.querySelector('[aria-current="true"]');
      assert.ok(active);
      assert.match(active.textContent ?? '', text);
      assert.match(container.querySelector('[role="status"]')?.textContent ?? '', position);
      assert.equal(scrolled.at(-1), active);
    }

    click('First change');
    assertSelected(/old line 131/, /Page 2 of 4 · Change 1 of 2/);
    click('Next change');
    assertSelected(/old line 301/, /Page 4 of 4 · Change 2 of 2/);
    click('Unified');
    assertSelected(/old line 301/, /Page 4 of 4 · Change 2 of 2/);

    const filter = Array.from(container.querySelectorAll('label')).find((label) => label.textContent?.trim() === 'Changes only');
    assert.ok(filter?.control);
    act(() => filter.control!.click());
    assertSelected(/old line 301/, /Rows 1–4 of 4 · Change 2 of 2/);
    click('Previous change');
    assertSelected(/old line 131/, /Change 1 of 2/);
    act(() => filter.control!.click());
    assertSelected(/old line 131/, /Page 2 of 4 · Change 1 of 2/);
    click('Previous page');
    assert.equal(container.querySelector('[aria-current="true"]'), null);
    assert.match(scrolled.at(-1)?.textContent ?? '', /common line 1$/);
  });
});

test('comparison focuses results, applies settings there, and restores focus to the inputs', () => {
  withWorkspace(({ root, container, window, click }) => {
    window.localStorage.setItem('reactToolBox_textCompare_left', JSON.stringify('Hello old world\t'));
    window.localStorage.setItem('reactToolBox_textCompare_right', JSON.stringify('hello new world\t'));
    act(() => root.render(createElement(TextDiffViewer)));
    click('Compare Text');

    const result = container.querySelector<HTMLElement>('[aria-label="Text comparison result"]');
    const inputs = container.querySelector<HTMLElement>('[aria-label="Comparison inputs"]');
    assert.ok(result);
    assert.ok(inputs?.hidden);
    assert.equal(window.document.activeElement, result);
    const { details, summary } = openSettings(result);
    assert.equal(result.querySelector('select')?.value, CompareMode.SMART);
    assert.match(result.textContent ?? '', /line similarity/);

    const ignoreCase = Array.from(result.querySelectorAll('label')).find((label) => label.textContent?.trim() === 'Ignore case');
    assert.ok(ignoreCase?.control);
    act(() => ignoreCase.control!.click());
    assert.equal(result.querySelector('.bg-red-200')?.textContent, 'old');
    assert.equal(result.querySelector('.bg-emerald-200')?.textContent, 'new');

    const showWhitespace = Array.from(result.querySelectorAll('label')).find((label) => label.textContent?.trim() === 'Show whitespace');
    assert.ok(showWhitespace?.control);
    act(() => showWhitespace.control!.click());
    assert.equal(result.querySelector('span[class*="radial-gradient"]')?.textContent, ' ');
    assert.equal(result.querySelector('span[class*="before:content"]')?.textContent, '\t');

    act(() => showWhitespace.control!.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    assert.equal(details.open, false);
    assert.equal(window.document.activeElement, summary);
    openSettings(result);
    assert.equal((showWhitespace.control as HTMLInputElement).checked, true);

    click('Back to inputs', result);
    assert.equal(inputs.hidden, false);
    assert.equal(window.document.activeElement, inputs);
    assert.equal(inputs.querySelector('textarea')?.value, 'Hello old world\t');
  });
});

test('line gutters fit six-digit numbers and whitespace markup stays bounded', () => {
  withWorkspace(({ root, container }) => {
    const text = 'word \t'.repeat(1_000);
    const line = { lineNumber: 100_000, type: DiffType.UNCHANGED, text };
    const lines = [line, { ...line, lineNumber: 100_001, text: '\t'.repeat(1_000) }];
    act(() => root.render(createElement(DiffResultDisplay, {
      diffResult: { left: lines, right: lines },
      compareService,
      compareMode: CompareMode.LINE,
    })));
    openSettings(container);
    const control = Array.from(container.querySelectorAll('label')).find((label) => label.textContent?.trim() === 'Show whitespace');
    assert.ok(control?.control);
    act(() => control.control!.click());

    const diff = container.querySelector<HTMLElement>('[aria-label="Split diff"]');
    assert.equal(diff?.style.getPropertyValue('--diff-line-number-width'), '8ch');
    const row = tableRows(container, 'Split')[0];
    assert.equal(row.querySelector('span')?.textContent, '100000');
    assert.equal(row.querySelector('span[class*="radial-gradient"]'), null);
    assert.match(row.textContent ?? '', /word \t$/);
    const denseRow = tableRows(container, 'Split')[1];
    assert.equal(denseRow.querySelectorAll('span[class*="before:content"]').length, 0);
    assert.ok(denseRow.textContent?.endsWith(lines[1].text));
  });
});

test('resizing and soft wrapping preserve source text, line counts and diff rows', () => {
  withWorkspace(({ root, container, window, click }) => {
    const text = 'long'.repeat(100) + '\nsecond line';
    window.localStorage.setItem('reactToolBox_textCompare_left', JSON.stringify(text));
    act(() => root.render(createElement(TextDiffViewer)));
    const original = container.querySelector('textarea')!;
    const toggle = (name: string) => {
      const label = [...container.querySelectorAll('label')].find(item => item.textContent?.trim() === name);
      assert.ok(label?.control);
      act(() => label.control!.click());
    };
    click('Increase Original Text height');
    assert.equal(original.parentElement!.parentElement!.style.height, '320px');
    toggle('Wrap inputs');
    assert.ok([...container.querySelectorAll('textarea')].every(area => area.wrap === 'soft'));
    assert.equal(original.value, text);
    assert.match(container.textContent!, /2 lines · 412 characters/);
    click('Compare Text');
    const before = tableRows(container, 'Split').map(row => row.textContent);
    toggle('Wrap results');
    assert.deepEqual(tableRows(container, 'Split').map(row => row.textContent), before);
    assert.ok(container.querySelector('.overflow-x-auto.whitespace-pre'));
    click('Back to inputs');
    toggle('Wrap inputs');
    assert.equal(original.wrap, 'off');
    assert.equal(original.value, text);
  });
});
