import { DiffStatistics } from '../models/DiffModels';

interface DiffStatisticsDisplayProps {
  statistics: DiffStatistics;
  identical: boolean;
}

export function DiffStatisticsDisplay({ statistics, identical }: DiffStatisticsDisplayProps) {
  const { added, removed, modified } = statistics.changes;
  const hasChanges = added + removed + modified > 0;
  const summary = identical ? 'Texts are identical' : hasChanges ? 'Differences found' : 'Texts match with the current options';

  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 px-3 py-2 text-sm dark:border-slate-700 sm:px-4">
      <span className={`font-medium ${hasChanges ? '' : 'text-emerald-700 dark:text-emerald-400'}`}>{summary}</span>
      <span className="tabular-nums text-slate-600 dark:text-slate-400">{statistics.similarity}% line similarity</span>
      <span className="tabular-nums text-emerald-700 dark:text-emerald-400">{added} added</span>
      <span className="tabular-nums text-red-700 dark:text-red-400">{removed} removed</span>
      <span className="tabular-nums text-amber-700 dark:text-amber-400">{modified} modified</span>
    </div>
  );
}
