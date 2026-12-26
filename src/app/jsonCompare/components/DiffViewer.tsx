'use client';
import React from 'react';
import { CheckCircleIcon } from '@/components/shared/Icons';
import InlineDiff from './InlineDiff';
import { isContainer, stringifyExact } from '@/lib/exactJson';

import type { Difference } from '../utils/compareJson';

const DiffViewer = ({ differences }: { differences: Difference[] }) => {
  const getTypeStyles = (type: 'added' | 'removed' | 'changed') => {
    switch (type) {
      case 'added':
        return 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20';
      case 'removed':
        return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20';
      case 'changed':
        return 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20';
    }
  };

  return (
    <div className="rounded-lg overflow-hidden">
      {differences.length === 0 ? (
        <div className="p-6 text-center bg-emerald-50 dark:bg-emerald-900/20 rounded-lg border border-emerald-200 dark:border-emerald-500/30">
          <CheckCircleIcon size={32} className="mx-auto mb-2 text-emerald-500 dark:text-emerald-400" />
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
            JSON objects are identical!
          </span>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white dark:bg-slate-800/50 rounded-lg overflow-hidden">
            <thead className="bg-gray-100 dark:bg-slate-700/50">
              <tr>
                <th className="px-4 py-3 text-left text-gray-700 dark:text-slate-200 font-medium border-b border-gray-200 dark:border-slate-600">
                  Path
                </th>
                <th className="px-4 py-3 text-left text-gray-700 dark:text-slate-200 font-medium border-b border-gray-200 dark:border-slate-600">
                  Type
                </th>
                <th className="px-4 py-3 text-left text-gray-700 dark:text-slate-200 font-medium border-b border-gray-200 dark:border-slate-600">
                  Left Value
                </th>
                <th className="px-4 py-3 text-left text-gray-700 dark:text-slate-200 font-medium border-b border-gray-200 dark:border-slate-600">
                  Right Value
                </th>
              </tr>
            </thead>
            <tbody>
              {differences.map((diff, index) => {
                const canInlineDiff =
                  diff.type === 'changed' &&
                  diff.leftValue != null &&
                  diff.rightValue != null &&
                  !isContainer(diff.leftValue) &&
                  !isContainer(diff.rightValue);

                return (
                <tr
                  key={index}
                  className="hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors"
                >
                  <td className="px-4 py-3 border-b border-gray-200 dark:border-slate-700 font-mono text-sm text-gray-800 dark:text-slate-200">
                    {diff.path}
                  </td>
                  <td className="px-4 py-3 border-b border-gray-200 dark:border-slate-700">
                    <span className={`inline-flex px-2 py-1 rounded-md text-xs font-medium ${getTypeStyles(diff.type)}`}>
                      {diff.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 border-b border-gray-200 dark:border-slate-700 font-mono text-sm text-gray-700 dark:text-slate-300 align-top">
                    {diff.leftValue !== undefined ? (
                      canInlineDiff ? (
                        <InlineDiff left={diff.leftValue} right={diff.rightValue} side="left" />
                      ) : (
                        <span className={diff.type === 'removed' ? 'text-red-600 dark:text-red-400' : ''}>
                          {stringifyExact(diff.leftValue)}
                        </span>
                      )
                    ) : (
                      <span className="text-gray-400 dark:text-slate-500">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 border-b border-gray-200 dark:border-slate-700 font-mono text-sm text-gray-700 dark:text-slate-300 align-top">
                    {diff.rightValue !== undefined ? (
                      canInlineDiff ? (
                        <InlineDiff left={diff.leftValue} right={diff.rightValue} side="right" />
                      ) : (
                        <span className={diff.type === 'added' ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                          {stringifyExact(diff.rightValue)}
                        </span>
                      )
                    ) : (
                      <span className="text-gray-400 dark:text-slate-500">-</span>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default DiffViewer;
