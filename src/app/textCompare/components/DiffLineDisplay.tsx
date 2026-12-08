'use client';
import React from 'react';
import { DiffLine, DiffType, WordDiff } from '../models/DiffModels';

interface DiffLineDisplayProps {
  line: DiffLine;
  wordDiff?: WordDiff[];
}

/**
 * Component for displaying a single diff line
 * Follows Single Responsibility Principle
 */
export const DiffLineDisplay: React.FC<DiffLineDisplayProps> = ({ line, wordDiff }) => {
  const getBackgroundColor = (type: DiffType): string => {
    switch (type) {
      case DiffType.ADDED:
        return 'bg-green-100 dark:bg-green-900/30';
      case DiffType.REMOVED:
        return 'bg-red-100 dark:bg-red-900/30';
      case DiffType.CHANGED:
        return 'bg-yellow-100 dark:bg-yellow-900/30';
      case DiffType.PLACEHOLDER:
        return 'bg-gray-50 dark:bg-slate-800/50';
      default:
        return 'dark:bg-slate-900/20';
    }
  };

  const getTextColor = (type: DiffType): string => {
    switch (type) {
      case DiffType.ADDED:
        return 'text-green-800 dark:text-green-300';
      case DiffType.REMOVED:
        return 'text-red-800 dark:text-red-300';
      case DiffType.CHANGED:
        return 'text-yellow-800 dark:text-yellow-300';
      default:
        return 'text-gray-800 dark:text-slate-300';
    }
  };

  const bgColor = getBackgroundColor(line.type);
  const textColor = getTextColor(line.type);

  return (
    <div className={`py-1 ${bgColor} ${textColor} px-2 font-mono whitespace-pre-wrap break-all flex border-b border-gray-100 dark:border-slate-700/50 last:border-b-0`}>
      {line.lineNumber > 0 && (
        <div className="w-10 flex-shrink-0 text-gray-400 dark:text-slate-600 text-xs mr-2 text-right pr-2 border-r border-gray-300 dark:border-slate-700">
          {line.lineNumber}
        </div>
      )}
      <div className="flex-grow">
        {wordDiff ? (
          // Render word-level/char-level diff
          wordDiff.map((token, index) => (
            <span
              key={index}
              className={
                token.type === 'changed'
                  ? 'bg-yellow-300 dark:bg-yellow-600/70 text-yellow-900 dark:text-yellow-100 font-semibold px-0.5 rounded'
                  : ''
              }
            >
              {token.text}
            </span>
          ))
        ) : (
          // Render plain line
          line.text || <span className="text-gray-400 dark:text-slate-600 italic">(empty line)</span>
        )}
      </div>
    </div>
  );
};
