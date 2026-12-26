import { ITextDiffAlgorithm } from '../algorithms/ITextDiffAlgorithm';
import { LineDiffAlgorithm } from '../algorithms/LineDiffAlgorithm';
import { WordDiffProcessor } from '../algorithms/WordDiffProcessor';
import { CharDiffProcessor } from '../algorithms/CharDiffProcessor';
import { DiffResult, DiffStatistics, DiffOptions, WordDiffResult, DiffType } from '../models/DiffModels';

/**
 * Service class for text comparison operations
 * Implements the Facade pattern to provide a simple interface
 * Coordinates between diff algorithms and word-level processing
 */
export class TextCompareService {
  private diffAlgorithm: ITextDiffAlgorithm;
  private wordDiffProcessor: WordDiffProcessor;
  private charDiffProcessor: CharDiffProcessor;

  constructor(algorithm?: ITextDiffAlgorithm) {
    this.diffAlgorithm = algorithm || new LineDiffAlgorithm();
    this.wordDiffProcessor = new WordDiffProcessor();
    this.charDiffProcessor = new CharDiffProcessor();
  }

  /**
   * Compares two texts and returns diff result
   */
  public compareTexts(leftText: string, rightText: string, options?: DiffOptions): DiffResult {
    return this.diffAlgorithm.computeDiff(leftText, rightText, options);
  }

  /**
   * Computes word-level diff for a pair of lines
   */
  public compareWords(leftLine: string, rightLine: string, options?: DiffOptions): WordDiffResult {
    return this.wordDiffProcessor.computeWordDiff(leftLine, rightLine, options);
  }

  public compareChars(leftLine: string, rightLine: string, options?: DiffOptions): WordDiffResult {
    return this.charDiffProcessor.computeCharDiff(leftLine, rightLine, options);
  }

  public compareSmart(leftLine: string, rightLine: string, options?: DiffOptions): WordDiffResult {
    return this.wordDiffProcessor.computeSmartDiff(leftLine, rightLine, options);
  }

  /**
   * Calculates statistics about the diff
   */
  public calculateStatistics(diffResult: DiffResult): DiffStatistics {
    let added = 0;
    let removed = 0;
    let modified = 0;
    let unchanged = 0;
    let leftLines = 0;
    let rightLines = 0;

    for (const line of diffResult.left) {
      if (line.type !== DiffType.PLACEHOLDER) leftLines++;
      if (line.type === DiffType.REMOVED) removed++;
      if (line.type === DiffType.CHANGED) modified++;
      if (line.type === DiffType.UNCHANGED) unchanged++;
    }
    for (const line of diffResult.right) {
      if (line.type !== DiffType.PLACEHOLDER) rightLines++;
      if (line.type === DiffType.ADDED) added++;
    }

    const totalLines = Math.max(leftLines, rightLines);
    const similarity = unchanged === totalLines
      ? 100
      : Math.min(99.9, Math.round((unchanged / totalLines) * 1_000) / 10);

    return {
      totalLines: {
        left: leftLines,
        right: rightLines,
      },
      changes: {
        added,
        removed,
        modified,
        unchanged,
      },
      similarity,
    };
  }

  /**
   * Sets a different diff algorithm
   */
  public setAlgorithm(algorithm: ITextDiffAlgorithm): void {
    this.diffAlgorithm = algorithm;
  }

  /**
   * Gets the current algorithm name
   */
  public getCurrentAlgorithmName(): string {
    return this.diffAlgorithm.getName();
  }
}
