import { diffInlineTokens, tokenizeWords } from '../../../lib/tokenDiff';
import type { InlineSegment, InlineSegments } from '../../../lib/tokenDiff';

export type InlineDiffSegment = InlineSegment;
export type InlineDiffResult = InlineSegments;

export const computeInlineDiff = (left: string, right: string): InlineDiffResult =>
  diffInlineTokens(tokenizeWords(left), tokenizeWords(right));
