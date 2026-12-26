import { findTokenMatches } from '../../../lib/tokenDiff';
import { CompareMode } from '../models/DiffModels';
import type { DiffOptions, WordDiff, WordDiffResult } from '../models/DiffModels';
import { normalizeComparisonText } from './comparisonText';

const MAX_INLINE_LENGTH = 16_000;
const MAX_HIGHLIGHTS = 64;
const MAX_SMART_GROUP_LENGTH = 120;
const MAX_SMART_EDITS = 4;
const ASCII_ONLY = /^\p{ASCII}*$/u;
const segmenters = typeof Intl.Segmenter === 'function' ? {
  character: new Intl.Segmenter('und', { granularity: 'grapheme' }),
  word: new Intl.Segmenter('und', { granularity: 'word' }),
} : undefined;

type InlineMode = CompareMode.SMART | CompareMode.WORD | CompareMode.CHAR;

interface Range {
  start: number;
  end: number;
}

interface TextToken extends Range {
  key: string;
}

interface TokenGap {
  left: Range;
  right: Range;
}

export function compareInlineText(left: string, right: string, mode: InlineMode, options?: DiffOptions): WordDiffResult {
  if (left === right || normalizeComparisonText(left, options) === normalizeComparisonText(right, options)) {
    return { left: renderSegments(left, []), right: renderSegments(right, []) };
  }

  let ranges = Math.max(left.length, right.length) <= MAX_INLINE_LENGTH
    ? findChangedRanges(left, right, mode, options)
    : findOversizedChanges(left, right, mode, options);
  if (Math.max(ranges.left.length, ranges.right.length) > MAX_HIGHLIGHTS) {
    ranges = findOversizedChanges(left, right, mode, options, false);
  }
  return {
    left: renderSegments(left, ranges.left),
    right: renderSegments(right, ranges.right),
  };
}

function tokenize(
  text: string,
  offset: number,
  granularity: 'character' | 'word',
  options?: DiffOptions,
  ascii = ASCII_ONLY.test(text),
): TextToken[] {
  const tokens: TextToken[] = [];
  const add = (segment: string, index: number) => {
    const key = normalizeComparisonText(segment, options);
    if (key) tokens.push({ start: offset + index, end: offset + index + segment.length, key });
  };

  if (ascii) {
    if (granularity === 'word') {
      for (const match of text.matchAll(/\w+|\s+|[^\w\s]/g)) add(match[0], match.index);
    } else {
      for (let index = 0; index < text.length;) {
        const length = text[index] === '\r' && text[index + 1] === '\n' ? 2 : 1;
        add(text.slice(index, index + length), index);
        index += length;
      }
    }
  } else if (segmenters) {
    for (const { segment, index } of segmenters[granularity].segment(text)) add(segment, index);
  } else {
    add(text, 0);
  }
  return tokens;
}

function findGaps(left: TextToken[], right: TextToken[]): TokenGap[] {
  const matches = findTokenMatches(left.map(({ key }) => key), right.map(({ key }) => key));
  const gaps: TokenGap[] = [];
  let leftStart = 0;
  let rightStart = 0;
  for (const match of matches) {
    if (leftStart < match.leftStart || rightStart < match.rightStart) {
      gaps.push({ left: { start: leftStart, end: match.leftStart }, right: { start: rightStart, end: match.rightStart } });
    }
    leftStart = match.leftStart + match.length;
    rightStart = match.rightStart + match.length;
  }
  if (leftStart < left.length || rightStart < right.length) {
    gaps.push({ left: { start: leftStart, end: left.length }, right: { start: rightStart, end: right.length } });
  }
  return gaps;
}

function appendRange(ranges: Range[], start: number, end: number): void {
  const previous = ranges[ranges.length - 1];
  if (previous?.end === start) {
    previous.end = end;
  } else if (start < end) {
    ranges.push({ start, end });
  }
}

function appendTokenRanges(ranges: Range[], tokens: TextToken[], { start, end }: Range): void {
  for (let index = start; index < end; index++) {
    appendRange(ranges, tokens[index].start, tokens[index].end);
  }
}

function findChangedRanges(left: string, right: string, mode: InlineMode, options?: DiffOptions): TokenGapResult {
  const granularity = mode === CompareMode.CHAR ? 'character' : 'word';
  const ascii = ASCII_ONLY.test(left) && ASCII_ONLY.test(right);
  const leftTokens = tokenize(left, 0, granularity, options, ascii);
  const rightTokens = tokenize(right, 0, granularity, options, ascii);
  const ranges: TokenGapResult = { left: [], right: [] };

  for (const gap of findGaps(leftTokens, rightTokens)) {
    if (granularity === 'word' && (mode === CompareMode.SMART || options?.ignoreWhitespace)) {
      const refined = refineGap(left, right, leftTokens.slice(gap.left.start, gap.left.end),
        rightTokens.slice(gap.right.start, gap.right.end), mode, options);
      if (refined) {
        for (const { start, end } of refined.left) appendRange(ranges.left, start, end);
        for (const { start, end } of refined.right) appendRange(ranges.right, start, end);
        continue;
      }
    }
    appendTokenRanges(ranges.left, leftTokens, gap.left);
    appendTokenRanges(ranges.right, rightTokens, gap.right);
  }
  return ranges;
}

interface TokenGapResult {
  left: Range[];
  right: Range[];
}

function hasShiftedSpacing(left: TextToken[], right: TextToken[], gaps: TokenGap[]): boolean {
  let i = 0;
  let j = 0;
  // Ignored whitespace leaves a gap in the original offsets between matched characters.
  for (let n = 0; n <= gaps.length; n++) {
    const gap = gaps[n];
    const end = gap?.left.start ?? left.length;
    for (let k = 1; i + k < end; k++) {
      const leftSpace = left[i + k - 1].end < left[i + k].start;
      const rightSpace = right[j + k - 1].end < right[j + k].start;
      if (leftSpace !== rightSpace) return true;
    }
    if (gap) {
      i = gap.left.end;
      j = gap.right.end;
    }
  }
  return false;
}

function refineGap(
  left: string,
  right: string,
  leftWords: TextToken[],
  rightWords: TextToken[],
  mode: InlineMode,
  options?: DiffOptions,
): TokenGapResult | undefined {
  if (leftWords.length === 0 || rightWords.length === 0) return;
  const leftStart = leftWords[0].start;
  const rightStart = rightWords[0].start;
  const leftEnd = leftWords[leftWords.length - 1].end;
  const rightEnd = rightWords[rightWords.length - 1].end;
  const smallGroup = Math.max(leftEnd - leftStart, rightEnd - rightStart) <= MAX_SMART_GROUP_LENGTH;
  if (!smallGroup && !options?.ignoreWhitespace) return;

  const leftTokens = tokenize(left.slice(leftStart, leftEnd), leftStart, 'character', options);
  const rightTokens = tokenize(right.slice(rightStart, rightEnd), rightStart, 'character', options);
  const gaps = findGaps(leftTokens, rightTokens);
  let removed = 0;
  let added = 0;
  for (const { left: leftGap, right: rightGap } of gaps) {
    removed += leftGap.end - leftGap.start;
    added += rightGap.end - rightGap.start;
  }

  const edits = Math.max(removed, added);
  const count = Math.max(leftTokens.length, rightTokens.length);
  const smallEdit = mode === CompareMode.SMART && edits <= MAX_SMART_EDITS && edits * 2 <= count;
  const reflowedWords = options?.ignoreWhitespace && (
    edits === 0 || leftWords.length !== rightWords.length ||
    hasShiftedSpacing(leftTokens, rightTokens, gaps)
  );
  if (!smallEdit && !reflowedWords) return;

  const ranges: TokenGapResult = { left: [], right: [] };
  for (const gap of gaps) {
    appendTokenRanges(ranges.left, leftTokens, gap.left);
    appendTokenRanges(ranges.right, rightTokens, gap.right);
  }
  return ranges;
}

function findOversizedChanges(
  left: string, right: string, mode: InlineMode, options?: DiffOptions, refine = true,
): TokenGapResult {
  if (!refine && (options?.ignoreCase || options?.ignoreWhitespace)) return { left: [], right: [] };

  let sharedStart = 0;
  const shortest = Math.min(left.length, right.length);
  while (sharedStart < shortest && left[sharedStart] === right[sharedStart]) sharedStart++;
  sharedStart = Math.min(findBoundary(left, sharedStart, 'start'), findBoundary(right, sharedStart, 'start'));

  let sharedEnd = 0;
  while (sharedEnd < shortest - sharedStart && left[left.length - 1 - sharedEnd] === right[right.length - 1 - sharedEnd]) {
    sharedEnd++;
  }
  const leftEnd = findBoundary(left, left.length - sharedEnd, 'end');
  const rightEnd = findBoundary(right, right.length - sharedEnd, 'end');
  sharedEnd = Math.min(left.length - leftEnd, right.length - rightEnd);
  if (findBoundary(left, left.length - sharedEnd, 'end') !== left.length - sharedEnd ||
      findBoundary(right, right.length - sharedEnd, 'end') !== right.length - sharedEnd) {
    sharedEnd = 0;
  }

  const leftMiddle = left.slice(sharedStart, left.length - sharedEnd);
  const rightMiddle = right.slice(sharedStart, right.length - sharedEnd);
  if (refine && Math.max(leftMiddle.length, rightMiddle.length) <= MAX_INLINE_LENGTH) {
    const ranges = findChangedRanges(leftMiddle, rightMiddle, mode, options);
    return {
      left: ranges.left.map(({ start, end }) => ({ start: sharedStart + start, end: sharedStart + end })),
      right: ranges.right.map(({ start, end }) => ({ start: sharedStart + start, end: sharedStart + end })),
    };
  }
  if (options?.ignoreCase || options?.ignoreWhitespace) return { left: [], right: [] };
  return {
    left: [{ start: sharedStart, end: left.length - sharedEnd }],
    right: [{ start: sharedStart, end: right.length - sharedEnd }],
  };
}

function findBoundary(text: string, index: number, direction: 'start' | 'end'): number {
  if (index === 0 || index === text.length) return index;
  if (ASCII_ONLY.test(text)) {
    if (text[index - 1] === '\r' && text[index] === '\n') return direction === 'start' ? index - 1 : index + 1;
    return index;
  }
  const segment = segmenters?.character.segment(text).containing(index);
  if (!segment) return direction === 'start' ? 0 : text.length;
  if (index === segment.index || direction === 'start') return segment.index;
  return segment.index + segment.segment.length;
}

function renderSegments(text: string, ranges: Range[]): WordDiff[] {
  const segments: WordDiff[] = [];
  let cursor = 0;
  for (const { start, end } of ranges) {
    if (start === end) continue;
    if (cursor < start) segments.push({ text: text.slice(cursor, start), type: 'unchanged' });
    segments.push({ text: text.slice(start, end), type: 'changed' });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), type: 'unchanged' });
  return segments;
}
