const MAX_LCS_CELLS = 250_000;
const MYERS_OVERLAP_CHECK_DISTANCE = 32;
const MAX_MYERS_EDIT_DISTANCE = 512;
const MIN_MYERS_MATCH_BUDGET = 250_000;
const MYERS_MATCH_BUDGET_PER_TOKEN = 4;

export interface TokenMatch {
  leftStart: number;
  rightStart: number;
  length: number;
}

export interface InlineSegment {
  text: string;
  changed: boolean;
}

export interface InlineSegments {
  left: InlineSegment[];
  right: InlineSegment[];
}

export function tokenizeWords(text: string): string[] {
  return text.match(/\w+|\s+|[^\w\s]/gu) ?? [];
}

export function findTokenMatches(
  left: readonly string[],
  right: readonly string[],
  findAnchors?: (start: number, leftEnd: number, rightEnd: number) => TokenMatch[],
): TokenMatch[] {
  let start = 0;
  while (start < left.length && start < right.length && left[start] === right[start]) {
    start++;
  }

  let leftEnd = left.length;
  let rightEnd = right.length;
  while (leftEnd > start && rightEnd > start && left[leftEnd - 1] === right[rightEnd - 1]) {
    leftEnd--;
    rightEnd--;
  }

  const matches: TokenMatch[] = [];
  if (start > 0) matches.push({ leftStart: 0, rightStart: 0, length: start });
  if (leftEnd > start && rightEnd > start) {
    const cellCount = (leftEnd - start + 1) * (rightEnd - start + 1);
    const middle = cellCount <= MAX_LCS_CELLS
      ? findExactMatches(left, right, start, leftEnd, rightEnd)
      : findMyersMatches(left, right, start, leftEnd, rightEnd)
        ?? findSubsequenceMatches(left, right, start, leftEnd, rightEnd)
        ?? findAnchors?.(start, leftEnd, rightEnd)
        ?? [];
    for (const match of middle) matches.push(match);
  }
  if (leftEnd < left.length) {
    matches.push({ leftStart: leftEnd, rightStart: rightEnd, length: left.length - leftEnd });
  }
  return matches;
}

function findMyersMatches(
  left: readonly string[],
  right: readonly string[],
  start: number,
  leftEnd: number,
  rightEnd: number,
): TokenMatch[] | undefined {
  const leftLength = leftEnd - start;
  const rightLength = rightEnd - start;
  if (Math.abs(leftLength - rightLength) > MAX_MYERS_EDIT_DISTANCE) return;

  let matchBudget = Math.max(MIN_MYERS_MATCH_BUDGET, (leftLength + rightLength) * MYERS_MATCH_BUDGET_PER_TOKEN);
  // Both common edges have already been trimmed, so the zero-edit frontier starts at the origin.
  const frontiers = [Int32Array.of(0)];
  const maxDistance = Math.min(leftLength + rightLength, MAX_MYERS_EDIT_DISTANCE);
  for (let distance = 1; distance <= maxDistance; distance++) {
    if (distance === MYERS_OVERLAP_CHECK_DISTANCE && !haveCommonTokens(left, right, start, leftEnd, rightEnd)) {
      return [];
    }
    const previous = frontiers[distance - 1];
    const frontier = new Int32Array(distance + 1);
    for (let index = 0; index <= distance; index++) {
      const diagonal = index * 2 - distance;
      let leftIndex = followsInsertion(previous, index) ? previous[index] : previous[index - 1] + 1;
      let rightIndex = leftIndex - diagonal;
      while (leftIndex < leftLength && rightIndex < rightLength && left[start + leftIndex] === right[start + rightIndex]) {
        leftIndex++;
        rightIndex++;
        if (--matchBudget === 0) return;
      }
      if (leftIndex >= leftLength && rightIndex >= rightLength) {
        return backtrackMyersMatches(frontiers, leftIndex, rightIndex, start);
      }
      frontier[index] = leftIndex;
    }
    frontiers.push(frontier);
  }
}

function followsInsertion(previous: Int32Array, index: number): boolean {
  return index === 0 || (index < previous.length && previous[index - 1] < previous[index]);
}

function haveCommonTokens(
  left: readonly string[],
  right: readonly string[],
  start: number,
  leftEnd: number,
  rightEnd: number,
): boolean {
  const [shorter, longer] = leftEnd <= rightEnd ? [left, right] : [right, left];
  const tokens = new Set<string>();
  for (let index = start; index < Math.min(leftEnd, rightEnd); index++) tokens.add(shorter[index]);
  for (let index = start; index < Math.max(leftEnd, rightEnd); index++) {
    if (tokens.has(longer[index])) return true;
  }
  return false;
}

function findSubsequenceMatches(
  left: readonly string[],
  right: readonly string[],
  start: number,
  leftEnd: number,
  rightEnd: number,
): TokenMatch[] | undefined {
  if (leftEnd === rightEnd) return;
  const leftIsShorter = leftEnd < rightEnd;
  const [shorter, longer] = leftIsShorter ? [left, right] : [right, left];
  const shorterEnd = Math.min(leftEnd, rightEnd);
  const longerEnd = Math.max(leftEnd, rightEnd);
  const matches: TokenMatch[] = [];
  let shorterIndex = start;
  for (let longerIndex = start; longerIndex < longerEnd; longerIndex++) {
    if (shorter[shorterIndex] !== longer[longerIndex]) continue;
    const leftStart = leftIsShorter ? shorterIndex : longerIndex;
    const rightStart = leftIsShorter ? longerIndex : shorterIndex;
    const previous = matches[matches.length - 1];
    if (previous && previous.leftStart + previous.length === leftStart && previous.rightStart + previous.length === rightStart) {
      previous.length++;
    } else {
      matches.push({ leftStart, rightStart, length: 1 });
    }
    if (++shorterIndex === shorterEnd) return matches;
  }
}

function backtrackMyersMatches(
  frontiers: Int32Array[],
  leftIndex: number,
  rightIndex: number,
  start: number,
): TokenMatch[] {
  const matches: TokenMatch[] = [];
  for (let distance = frontiers.length; distance > 0; distance--) {
    const diagonal = leftIndex - rightIndex;
    const index = (diagonal + distance) / 2;
    const previous = frontiers[distance - 1];
    const insertion = followsInsertion(previous, index);
    const previousLeft = insertion ? previous[index] : previous[index - 1];
    const previousRight = previousLeft - diagonal + (insertion ? -1 : 1);
    const length = Math.min(leftIndex - previousLeft, rightIndex - previousRight);
    if (length > 0) {
      matches.push({ leftStart: start + leftIndex - length, rightStart: start + rightIndex - length, length });
    }
    leftIndex = previousLeft;
    rightIndex = previousRight;
  }
  return matches.reverse();
}

function findExactMatches(
  left: readonly string[],
  right: readonly string[],
  start: number,
  leftEnd: number,
  rightEnd: number,
): TokenMatch[] {
  const leftLength = leftEnd - start;
  const rightLength = rightEnd - start;
  const stride = rightLength + 1;
  const lcs = new Uint32Array((leftLength + 1) * stride);

  for (let i = 1; i <= leftLength; i++) {
    for (let j = 1; j <= rightLength; j++) {
      const cell = i * stride + j;
      lcs[cell] = left[start + i - 1] === right[start + j - 1]
        ? lcs[cell - stride - 1] + 1
        : Math.max(lcs[cell - 1], lcs[cell - stride]);
    }
  }

  const reversedMatches: TokenMatch[] = [];
  let i = leftLength;
  let j = rightLength;
  while (i > 0 && j > 0) {
    if (left[start + i - 1] === right[start + j - 1]) {
      const leftStart = start + i - 1;
      const rightStart = start + j - 1;
      const last = reversedMatches[reversedMatches.length - 1];
      if (last && last.leftStart === leftStart + 1 && last.rightStart === rightStart + 1) {
        last.leftStart = leftStart;
        last.rightStart = rightStart;
        last.length++;
      } else {
        reversedMatches.push({ leftStart, rightStart, length: 1 });
      }
      i--;
      j--;
    } else if (lcs[i * stride + j - 1] >= lcs[(i - 1) * stride + j]) {
      j--;
    } else {
      i--;
    }
  }
  return reversedMatches.reverse();
}

export function diffInlineTokens(left: string[], right: string[]): InlineSegments {
  const matches = findTokenMatches(left, right);
  return {
    left: makeSegments(left, matches, 'leftStart'),
    right: makeSegments(right, matches, 'rightStart'),
  };
}

function makeSegments(
  tokens: string[],
  matches: TokenMatch[],
  side: 'leftStart' | 'rightStart',
): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let cursor = 0;
  let unchangedEnd = 0;
  for (const match of matches) {
    const start = match[side];
    if (start > unchangedEnd) {
      if (cursor < unchangedEnd) {
        segments.push({ text: tokens.slice(cursor, unchangedEnd).join(''), changed: false });
      }
      segments.push({ text: tokens.slice(unchangedEnd, start).join(''), changed: true });
      cursor = start;
    }
    unchangedEnd = start + match.length;
  }
  if (cursor < unchangedEnd) {
    segments.push({ text: tokens.slice(cursor, unchangedEnd).join(''), changed: false });
  }
  if (unchangedEnd < tokens.length) {
    segments.push({ text: tokens.slice(unchangedEnd).join(''), changed: true });
  }
  return segments;
}
