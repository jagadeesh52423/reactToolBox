interface Stats {
  characters: number;
  lines: number;
  tags: number;
}

interface StatusBarProps {
  inputStats: Stats;
  outputStats: Stats;
  hasOutput: boolean;
  error: string;
  valid?: boolean;
}

export function StatusBar({ inputStats, outputStats, hasOutput, error, valid }: StatusBarProps) {
  const stats = hasOutput ? outputStats : inputStats;
  const status = error ? 'Formatting failed'
    : valid === true ? 'HTML validated'
    : valid === false ? 'Validation found errors'
    : inputStats.characters ? 'Awaiting formatting'
    : 'No input';

  return (
    <footer className="flex flex-wrap justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 sm:px-4">
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        <span className="font-medium">{hasOutput ? 'Output' : 'Input'}</span>
        <span>{stats.characters.toLocaleString('en-US')} chars</span>
        <span>{stats.lines.toLocaleString('en-US')} lines</span>
        <span>{stats.tags.toLocaleString('en-US')} tags</span>
      </p>
      <span className={error || valid === false ? 'font-medium text-red-700 dark:text-red-300' : ''}>{status}</span>
    </footer>
  );
}
