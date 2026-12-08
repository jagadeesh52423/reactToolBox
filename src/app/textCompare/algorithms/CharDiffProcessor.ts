import { WordDiff, WordDiffResult } from '../models/DiffModels';

/**
 * Processor for computing character-level differences using LCS algorithm
 * Follows the same structure as WordDiffProcessor but tokenizes by character
 */
export class CharDiffProcessor {
  /**
   * Computes character-level diff between two lines
   */
  public computeCharDiff(leftLine: string, rightLine: string): WordDiffResult {
    const leftChars = this.tokenize(leftLine);
    const rightChars = this.tokenize(rightLine);

    const lcs = this.computeLCS(leftChars, rightChars);

    return this.backtrackLCS(leftChars, rightChars, lcs);
  }

  /**
   * Tokenizes a line into individual characters
   */
  private tokenize(line: string): string[] {
    return line.split('');
  }

  /**
   * Computes Longest Common Subsequence table using dynamic programming
   */
  private computeLCS(leftChars: string[], rightChars: string[]): number[][] {
    const m = leftChars.length;
    const n = rightChars.length;
    const dp: number[][] = Array(m + 1)
      .fill(null)
      .map(() => Array(n + 1).fill(0));

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (leftChars[i - 1] === rightChars[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
        }
      }
    }

    return dp;
  }

  /**
   * Backtracks through the LCS table to build character-level diff
   */
  private backtrackLCS(
    leftChars: string[],
    rightChars: string[],
    lcs: number[][]
  ): WordDiffResult {
    let i = leftChars.length;
    let j = rightChars.length;

    const leftResult: WordDiff[] = [];
    const rightResult: WordDiff[] = [];

    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && leftChars[i - 1] === rightChars[j - 1]) {
        leftResult.unshift({ text: leftChars[i - 1], type: 'unchanged' });
        rightResult.unshift({ text: rightChars[j - 1], type: 'unchanged' });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || lcs[i][j - 1] >= lcs[i - 1][j])) {
        rightResult.unshift({ text: rightChars[j - 1], type: 'changed' });
        j--;
      } else if (i > 0) {
        leftResult.unshift({ text: leftChars[i - 1], type: 'changed' });
        i--;
      }
    }

    return {
      left: leftResult,
      right: rightResult,
    };
  }
}
