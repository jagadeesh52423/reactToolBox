'use client';

import type { ReactNode } from 'react';

interface PanelHeaderProps {
  title: string;
  children?: ReactNode;
  showMacButtons?: boolean;
}

export default function PanelHeader({ title, children }: PanelHeaderProps) {
  return (
    <div className="tool-toolbar shrink-0 justify-between rounded-t-[inherit]">
      <h2 className="min-w-0 break-words text-sm font-semibold text-slate-800 dark:text-slate-200">{title}</h2>
      {children && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {children}
        </div>
      )}
    </div>
  );
}
