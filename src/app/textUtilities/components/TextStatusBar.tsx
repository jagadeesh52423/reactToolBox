'use client';
import React from 'react';

interface TextStats {
  characters: number;
  words: number;
  lines: number;
  sentences: number;
}

interface TextStatusBarProps {
  inputStats: TextStats;
  outputStats: TextStats;
  hasOutput: boolean;
}

const TextStatusBar: React.FC<TextStatusBarProps> = ({ inputStats, outputStats, hasOutput }) => {
  return (
    <footer className="px-3 py-3 sm:px-6 border-t border-gray-200/50 dark:border-slate-800/50 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Input Stats */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-6">
          <span className="font-medium text-slate-600 dark:text-slate-400">Input:</span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-600 dark:text-slate-400">Characters:</span>
              <span className="font-mono font-medium text-gray-700 dark:text-slate-300">
                {inputStats.characters.toLocaleString('en-US')}
              </span>
            </div>
            <div className="hidden h-3 w-px bg-gray-300 dark:bg-slate-600 sm:block" />
            <div className="flex items-center gap-1.5">
              <span className="text-slate-600 dark:text-slate-400">Words:</span>
              <span className="font-mono font-medium text-gray-700 dark:text-slate-300">
                {inputStats.words.toLocaleString('en-US')}
              </span>
            </div>
            <div className="hidden h-3 w-px bg-gray-300 dark:bg-slate-600 sm:block" />
            <div className="flex items-center gap-1.5">
              <span className="text-slate-600 dark:text-slate-400">Lines:</span>
              <span className="font-mono font-medium text-gray-700 dark:text-slate-300">
                {inputStats.lines.toLocaleString('en-US')}
              </span>
            </div>
            <div className="hidden h-3 w-px bg-gray-300 dark:bg-slate-600 sm:block" />
            <div className="flex items-center gap-1.5">
              <span className="text-slate-600 dark:text-slate-400">Sentences:</span>
              <span className="font-mono font-medium text-gray-700 dark:text-slate-300">
                {inputStats.sentences.toLocaleString('en-US')}
              </span>
            </div>
          </div>
        </div>

        {/* Output Stats */}
        {hasOutput && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-6">
            <span className="font-medium text-indigo-700 dark:text-indigo-300">Output:</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-600 dark:text-slate-400">Characters:</span>
                <span className="font-mono font-medium text-indigo-600 dark:text-indigo-300">
                  {outputStats.characters.toLocaleString('en-US')}
                </span>
              </div>
              <div className="hidden h-3 w-px bg-gray-300 dark:bg-slate-600 sm:block" />
              <div className="flex items-center gap-1.5">
                <span className="text-slate-600 dark:text-slate-400">Words:</span>
                <span className="font-mono font-medium text-indigo-600 dark:text-indigo-300">
                  {outputStats.words.toLocaleString('en-US')}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </footer>
  );
};

export default TextStatusBar;
