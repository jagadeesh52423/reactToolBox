import { CheckIcon } from '@/components/shared/Icons';

interface CompareStatusBarProps {
  stats: {
    additions: number;
    deletions: number;
    modifications: number;
    unchanged: number;
  };
  identical: boolean;
}

export default function CompareStatusBar({ stats, identical }: CompareStatusBarProps) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 px-3 py-2 text-sm dark:border-slate-700 sm:px-4">
      <span className={`inline-flex items-center gap-1.5 font-medium ${identical ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
        {identical && <CheckIcon size={14} />}
        {identical ? 'JSON values are identical' : 'Differences found'}
      </span>
      <span className="tabular-nums text-emerald-700 dark:text-emerald-400">{stats.additions} added</span>
      <span className="tabular-nums text-red-700 dark:text-red-400">{stats.deletions} removed</span>
      <span className="tabular-nums text-amber-700 dark:text-amber-400">{stats.modifications} modified</span>
      <span className="tabular-nums text-slate-600 dark:text-slate-400">{stats.unchanged} unchanged</span>
    </div>
  );
}
