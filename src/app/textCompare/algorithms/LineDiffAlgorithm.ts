import { findTokenMatches } from '../../../lib/tokenDiff';
import type { TokenMatch } from '../../../lib/tokenDiff';
import type { ITextDiffAlgorithm } from './ITextDiffAlgorithm';
import { DiffType } from '../models/DiffModels';
import type { DiffResult, DiffOptions } from '../models/DiffModels';
import { normalizeComparisonText } from './comparisonText';

const MAX_LINE_PAIRING_CELLS = 4_096;
const MAX_LINE_PAIRING_CHARACTERS = 120;
const LINE_SIMILARITY_WEIGHT = 4;

export class LineDiffAlgorithm implements ITextDiffAlgorithm {
  public getName(): string {
    return 'Line-by-Line Diff';
  }

  public getDescription(): string {
    return 'Aligns matching lines to identify insertions, deletions, and modifications';
  }

  public computeDiff(leftText: string, rightText: string, options?: DiffOptions): DiffResult {
    const left = leftText === '' ? [] : leftText.split(/\r\n?|\n/);
    const right = rightText === '' ? [] : rightText.split(/\r\n?|\n/);
    const normalize = (line: string) => normalizeComparisonText(line, options);
    const leftKeys = left.map(normalize);
    const rightKeys = right.map(normalize);
    const matches = findTokenMatches(leftKeys, rightKeys, (start, leftEnd, rightEnd) =>
      findLineAnchors(leftKeys, rightKeys, start, leftEnd, rightEnd),
    );
    const result: DiffResult = { left: [], right: [] };
    let leftIndex = 0;
    let rightIndex = 0;

    const addRemovedRows = (leftEnd: number) => {
      while (leftIndex < leftEnd) {
        result.left.push({ text: left[leftIndex], type: DiffType.REMOVED, lineNumber: ++leftIndex });
        result.right.push({ text: '', type: DiffType.PLACEHOLDER, lineNumber: 0 });
      }
    };
    const addAddedRows = (rightEnd: number) => {
      while (rightIndex < rightEnd) {
        result.left.push({ text: '', type: DiffType.PLACEHOLDER, lineNumber: 0 });
        result.right.push({ text: right[rightIndex], type: DiffType.ADDED, lineNumber: ++rightIndex });
      }
    };
    const addPairedRow = () => {
      // The bounded fallback can leave matching lines between anchors.
      const type = leftKeys[leftIndex] === rightKeys[rightIndex] ? DiffType.UNCHANGED : DiffType.CHANGED;
      result.left.push({ text: left[leftIndex], type, lineNumber: ++leftIndex });
      result.right.push({ text: right[rightIndex], type, lineNumber: ++rightIndex });
    };

    const addChangedRows = (leftEnd: number, rightEnd: number) => {
      const pairs = findChangedLinePairs(leftKeys, rightKeys, leftIndex, rightIndex, leftEnd, rightEnd);
      if (pairs) {
        for (const pair of pairs) {
          addRemovedRows(pair.leftIndex);
          addAddedRows(pair.rightIndex);
          addPairedRow();
        }
      } else {
        while (leftIndex < leftEnd && rightIndex < rightEnd) addPairedRow();
      }
      addRemovedRows(leftEnd);
      addAddedRows(rightEnd);
    };

    for (const match of matches) {
      addChangedRows(match.leftStart, match.rightStart);
      for (let offset = 0; offset < match.length; offset++) {
        result.left.push({ text: left[leftIndex], type: DiffType.UNCHANGED, lineNumber: ++leftIndex });
        result.right.push({ text: right[rightIndex], type: DiffType.UNCHANGED, lineNumber: ++rightIndex });
      }
    }
    addChangedRows(left.length, right.length);
    return result;
  }
}

interface LinePair {
  leftIndex: number;
  rightIndex: number;
}

function findChangedLinePairs(
  left: string[],
  right: string[],
  leftStart: number,
  rightStart: number,
  leftEnd: number,
  rightEnd: number,
): LinePair[] | undefined {
  const leftLength = leftEnd - leftStart;
  const rightLength = rightEnd - rightStart;
  const stride = rightLength + 1;
  const cellCount = (leftLength + 1) * stride;
  if (leftLength === 0 || rightLength === 0 || (leftLength === 1 && rightLength === 1) || cellCount > MAX_LINE_PAIRING_CELLS) return;

  const leftBigrams = left.slice(leftStart, leftEnd).map(getLineBigrams);
  const rightBigrams = right.slice(rightStart, rightEnd).map(getLineBigrams);
  const scores = new Uint16Array(cellCount);
  const paired = new Uint8Array(cellCount);
  for (let i = leftLength - 1; i >= 0; i--) {
    for (let j = rightLength - 1; j >= 0; j--) {
      const cell = i * stride + j;
      const pairedScore = scores[cell + stride + 1] + getLinePairScore(leftBigrams[i], rightBigrams[j]);
      const skippedScore = Math.max(scores[cell + stride], scores[cell + 1]);
      scores[cell] = Math.max(pairedScore, skippedScore);
      paired[cell] = Number(pairedScore >= skippedScore);
    }
  }

  const pairs: LinePair[] = [];
  let i = 0;
  let j = 0;
  while (i < leftLength && j < rightLength) {
    const cell = i * stride + j;
    if (paired[cell]) {
      pairs.push({ leftIndex: leftStart + i, rightIndex: rightStart + j });
      i++;
      j++;
    } else if (scores[cell + stride] >= scores[cell + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return pairs;
}

function getLineBigrams(line: string): Set<string> {
  const sample = line.trim().slice(0, MAX_LINE_PAIRING_CHARACTERS);
  const bigrams = new Set<string>();
  for (let index = 1; index < sample.length; index++) {
    bigrams.add(sample.slice(index - 1, index + 1));
  }
  return bigrams;
}

function getLinePairScore(left: Set<string>, right: Set<string>): number {
  const total = left.size + right.size;
  if (total === 0) return 1;
  let shared = 0;
  for (const bigram of left) {
    if (right.has(bigram)) shared++;
  }
  const similarity = (2 * shared) / total;
  // Keep positional pairing when there is no stronger evidence for an offset.
  return 1 + Math.round(similarity * LINE_SIMILARITY_WEIGHT);
}

function indexUniqueLines(lines: string[], start: number, end: number): Map<string, number> {
  const indexes = new Map<string, number>();
  for (let index = start; index < end; index++) {
    const line = lines[index];
    indexes.set(line, indexes.has(line) ? -1 : index);
  }
  return indexes;
}

interface LineAnchor {
  match: TokenMatch;
  previous?: LineAnchor;
}

function trimAbsentLineKeys(lines: string[], start: number, end: number, otherIndexes: Map<string, number>) {
  while (start < end && !otherIndexes.has(lines[start])) start++;
  while (end > start && !otherIndexes.has(lines[end - 1])) end--;
  return { start, end };
}

function findLineAnchors(
  left: string[],
  right: string[],
  start: number,
  leftEnd: number,
  rightEnd: number,
): TokenMatch[] {
  const leftIndexes = indexUniqueLines(left, start, leftEnd);
  const rightIndexes = indexUniqueLines(right, start, rightEnd);
  const tails: LineAnchor[] = [];

  // The lowest right-side endpoint at each length leaves the most room for the next anchor.
  for (const [line, leftStart] of leftIndexes) {
    const rightStart = rightIndexes.get(line) ?? -1;
    if (leftStart === -1 || rightStart === -1) continue;
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (tails[middle].match.rightStart < rightStart) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    tails[low] = { match: { leftStart, rightStart, length: 1 }, previous: tails[low - 1] };
  }

  const matches: TokenMatch[] = [];
  for (let anchor: LineAnchor | undefined = tails[tails.length - 1]; anchor; anchor = anchor.previous) {
    matches.push(anchor.match);
  }
  matches.reverse();

  const leftRange = trimAbsentLineKeys(left, start, leftEnd, rightIndexes);
  const rightRange = trimAbsentLineKeys(right, start, rightEnd, leftIndexes);
  let leftCursor = leftRange.start;
  let rightCursor = rightRange.start;
  const expanded: TokenMatch[] = [];
  for (let index = 0; index <= matches.length; index++) {
    const anchor = matches[index];
    const leftLimit = anchor?.leftStart ?? leftRange.end;
    const rightLimit = anchor?.rightStart ?? rightRange.end;
    let leftStart = leftLimit;
    let rightStart = rightLimit;
    while (leftStart > leftCursor && rightStart > rightCursor && left[leftStart - 1] === right[rightStart - 1]) {
      leftStart--;
      rightStart--;
    }
    while (leftCursor < leftStart && rightCursor < rightStart) {
      if (left[leftCursor] !== right[rightCursor]) {
        leftCursor++;
        rightCursor++;
        continue;
      }
      const match = { leftStart: leftCursor, rightStart: rightCursor, length: 0 };
      do {
        match.length++;
        leftCursor++;
        rightCursor++;
      } while (leftCursor < leftStart && rightCursor < rightStart && left[leftCursor] === right[rightCursor]);
      expanded.push(match);
    }

    const length = leftLimit - leftStart + (anchor ? 1 : 0);
    if (length > 0) expanded.push({ leftStart, rightStart, length });
    leftCursor = leftLimit + 1;
    rightCursor = rightLimit + 1;
  }
  return expanded;
}
