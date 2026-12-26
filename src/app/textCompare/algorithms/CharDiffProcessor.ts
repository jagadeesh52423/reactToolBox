import { CompareMode } from '../models/DiffModels';
import type { DiffOptions, WordDiffResult } from '../models/DiffModels';
import { compareInlineText } from './inlineTextDiff';

export class CharDiffProcessor {
  public computeCharDiff(leftLine: string, rightLine: string, options?: DiffOptions): WordDiffResult {
    return compareInlineText(leftLine, rightLine, CompareMode.CHAR, options);
  }
}
