import { CompareMode } from '../models/DiffModels';
import type { DiffOptions, WordDiffResult } from '../models/DiffModels';
import { compareInlineText } from './inlineTextDiff';

export class WordDiffProcessor {
  public computeWordDiff(leftLine: string, rightLine: string, options?: DiffOptions): WordDiffResult {
    return compareInlineText(leftLine, rightLine, CompareMode.WORD, options);
  }

  public computeSmartDiff(leftLine: string, rightLine: string, options?: DiffOptions): WordDiffResult {
    return compareInlineText(leftLine, rightLine, CompareMode.SMART, options);
  }
}
