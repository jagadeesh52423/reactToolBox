'use client';
import React from 'react';
import { DiffResult, DiffType, CompareMode } from '../models/DiffModels';
import { DiffLineDisplay } from './DiffLineDisplay';
import { TextCompareService } from '../services/TextCompareService';

interface DiffResultDisplayProps {
  diffResult: DiffResult;
  compareService: TextCompareService;
  compareMode: CompareMode;
}

export const DiffResultDisplay: React.FC<DiffResultDisplayProps> = ({
  diffResult,
  compareService,
  compareMode,
}) => {
  const getInlineDiff = (leftText: string, rightText: string, side: 'left' | 'right') => {
    if (compareMode === CompareMode.LINE) return undefined;

    if (compareMode === CompareMode.CHAR) {
      const result = compareService.compareChars(leftText, rightText);
      return side === 'left' ? result.left : result.right;
    }

    // WORD mode (default)
    const result = compareService.compareWords(leftText, rightText);
    return side === 'left' ? result.left : result.right;
  };

  return (
    <div className="mt-6">
      <h2 className="text-xl font-bold mb-4 text-gray-800 dark:text-slate-200">Differences</h2>

      <div className="flex flex-col lg:flex-row gap-4 border dark:border-slate-700 rounded-lg overflow-hidden shadow-sm">
        {/* Left Side */}
        <div className="w-full lg:w-1/2 border-r dark:border-slate-700">
          <div className="bg-gradient-to-r from-gray-100 to-gray-200 dark:from-slate-800 dark:to-slate-700 p-3 font-semibold border-b dark:border-slate-700 text-gray-800 dark:text-slate-200 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Original Text
          </div>
          <div className="overflow-auto">
            {diffResult.left.map((line, index) => {
              const rightLine = diffResult.right[index];
              const wordDiff =
                line.type === DiffType.CHANGED && rightLine?.text
                  ? getInlineDiff(line.text, rightLine.text, 'left')
                  : undefined;

              return (
                <DiffLineDisplay
                  key={`left-${index}`}
                  line={line}
                  wordDiff={wordDiff}
                />
              );
            })}
          </div>
        </div>

        {/* Right Side */}
        <div className="w-full lg:w-1/2">
          <div className="bg-gradient-to-r from-gray-100 to-gray-200 dark:from-slate-800 dark:to-slate-700 p-3 font-semibold border-b dark:border-slate-700 text-gray-800 dark:text-slate-200 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Modified Text
          </div>
          <div className="overflow-auto">
            {diffResult.right.map((line, index) => {
              const leftLine = diffResult.left[index];
              const wordDiff =
                line.type === DiffType.CHANGED && leftLine?.text
                  ? getInlineDiff(leftLine.text, line.text, 'right')
                  : undefined;

              return (
                <DiffLineDisplay
                  key={`right-${index}`}
                  line={line}
                  wordDiff={wordDiff}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-lg p-4">
        <div className="flex flex-wrap gap-6">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-red-100 dark:bg-red-900/40 border border-red-300 dark:border-red-700 rounded"></div>
            <span className="text-sm font-medium text-gray-700 dark:text-slate-300">Removed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-green-100 dark:bg-green-900/40 border border-green-300 dark:border-green-700 rounded"></div>
            <span className="text-sm font-medium text-gray-700 dark:text-slate-300">Added</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-yellow-100 dark:bg-yellow-900/40 border border-yellow-300 dark:border-yellow-700 rounded"></div>
            <span className="text-sm font-medium text-gray-700 dark:text-slate-300">Modified</span>
          </div>
          {compareMode !== CompareMode.LINE && (
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-yellow-300 dark:bg-yellow-600/60 border border-yellow-400 dark:border-yellow-500 rounded"></div>
              <span className="text-sm font-medium text-gray-700 dark:text-slate-300">
                {compareMode === CompareMode.CHAR ? 'Character-level changes' : 'Word-level changes'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
