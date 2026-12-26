'use client';

import React from 'react';
import { DiffLine, DiffType, WordDiff } from '../models/DiffModels';

interface DiffLineDisplayProps {
  line: DiffLine;
  side: 'left' | 'right';
  inlineDiff?: WordDiff[];
  lineNumbers?: [number, number];
  wrapLines: boolean;
  showWhitespace: boolean;
}

const removed = {
  marker: '-',
  label: 'Removed',
  line: 'bg-red-50 text-red-950 dark:bg-red-950/50 dark:text-red-100',
  inline: 'rounded-sm bg-red-200 dark:bg-red-800',
};

const added = {
  marker: '+',
  label: 'Added',
  line: 'bg-emerald-50 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100',
  inline: 'rounded-sm bg-emerald-200 dark:bg-emerald-800',
};

const MAX_WHITESPACE_MARKUP_LENGTH = 4096;
const MAX_WHITESPACE_MARKERS = 128;
const WHITESPACE_RUN = /([ \u00a0]+|\t)/g;

export const lineNumberClass = 'w-[var(--diff-line-number-width)] shrink-0 select-none px-1 text-right text-xs leading-5 tabular-nums text-slate-500 dark:text-slate-400';

export function DiffLineDisplay({ line, side, inlineDiff, lineNumbers, showWhitespace, wrapLines }: DiffLineDisplayProps) {
  const change = line.type === DiffType.CHANGED
    ? side === 'left' ? removed : added
    : line.type === DiffType.REMOVED ? removed
      : line.type === DiffType.ADDED ? added : undefined;
  const background = change?.line ?? (line.type === DiffType.PLACEHOLDER
    ? 'bg-slate-100/70 dark:bg-slate-800/70'
    : 'bg-white dark:bg-slate-900');
  const decorateWhitespace = showWhitespace && line.text.length <= MAX_WHITESPACE_MARKUP_LENGTH
    && (line.text.match(WHITESPACE_RUN)?.length ?? 0) <= MAX_WHITESPACE_MARKERS;

  return (
    <div className={`flex min-w-0 items-start py-1 pr-2 font-mono text-xs leading-5 sm:text-sm ${background}`}>
      {(lineNumbers ?? [line.lineNumber]).map((number, index) => (
        <span className={lineNumberClass} key={index}>{number || ''}</span>
      ))}
      <span className="w-5 shrink-0 select-none text-center font-bold" aria-hidden="true">{change?.marker}</span>
      {change && <span className="sr-only">{change.label} </span>}
      <span className={`min-w-0 flex-1 [tab-size:4] ${wrapLines ? 'whitespace-break-spaces [overflow-wrap:anywhere]' : 'overflow-x-auto whitespace-pre'}`}>
        {inlineDiff ? inlineDiff.map((token, index) => (
          <span key={index} className={token.type === 'changed' ? change?.inline : undefined}>
            {decorateWhitespace ? markWhitespace(token.text) : token.text}
          </span>
        )) : decorateWhitespace ? markWhitespace(line.text) : line.text}
      </span>
    </div>
  );
}

function markWhitespace(text: string) {
  return text.split(WHITESPACE_RUN).map((part, index) => {
    if (part === '\t') {
      return (
        <span key={index} className="relative before:absolute before:left-0 before:select-none before:text-slate-500 before:content-['→'] dark:before:text-slate-400">
          {part}
        </span>
      );
    }
    if (part.startsWith(' ') || part.startsWith('\u00a0')) {
      return (
        <span key={index} className="text-slate-500 [background-image:radial-gradient(circle_at_center,currentColor_0.6px,transparent_0.8px)] [background-size:1ch_100%] dark:text-slate-400">
          {part}
        </span>
      );
    }
    return part;
  });
}
