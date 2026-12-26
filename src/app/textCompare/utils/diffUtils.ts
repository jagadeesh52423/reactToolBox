import { LineDiffAlgorithm } from '../algorithms/LineDiffAlgorithm';
import { WordDiffProcessor } from '../algorithms/WordDiffProcessor';
import type { DiffResult, WordDiffResult } from '../models/DiffModels';

export type { DiffLine, DiffResult, WordDiff } from '../models/DiffModels';

export function computeDiff(leftText: string, rightText: string): DiffResult {
  return new LineDiffAlgorithm().computeDiff(leftText, rightText);
}

export function computeWordDiff(leftLine: string, rightLine: string): WordDiffResult {
  return new WordDiffProcessor().computeWordDiff(leftLine, rightLine);
}
