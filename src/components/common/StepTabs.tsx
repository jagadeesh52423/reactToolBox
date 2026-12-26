'use client';

import { useRef, type KeyboardEvent } from 'react';

interface StepTabsProps<Step extends string> {
  label: string;
  steps: readonly Step[];
  current: Step;
  /** Tabs get `${idPrefix}-${step}-tab` and control `${idPrefix}-${step}-panel`. */
  idPrefix: string;
  isEnabled: (step: Step) => boolean;
  onSelect: (step: Step) => void;
}

export default function StepTabs<Step extends string>({ label, steps, current, idPrefix, isEnabled, onSelect }: StepTabsProps<Step>) {
  const tabs = useRef<Partial<Record<Step, HTMLButtonElement | null>>>({});

  const open = (step: Step) => {
    onSelect(step);
    tabs.current[step]?.focus();
  };

  const navigate = (event: KeyboardEvent<HTMLButtonElement>, from: Step) => {
    const available = steps.filter(isEnabled);
    const index = available.indexOf(from);
    const last = available.length - 1;
    let target: number;
    switch (event.key) {
      case 'ArrowLeft': target = index === 0 ? last : index - 1; break;
      case 'ArrowRight': target = index === last ? 0 : index + 1; break;
      case 'Home': target = 0; break;
      case 'End': target = last; break;
      default: return;
    }
    event.preventDefault();
    open(available[target]);
  };

  return (
    <div role="tablist" aria-label={label} className={`tool-panel grid w-full gap-1 p-1 sm:w-fit ${steps.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {steps.map((name, index) => (
        <button
          key={name}
          ref={(element) => { tabs.current[name] = element; }}
          type="button"
          role="tab"
          id={`${idPrefix}-${name}-tab`}
          aria-controls={`${idPrefix}-${name}-panel`}
          aria-selected={current === name}
          tabIndex={current === name ? 0 : -1}
          disabled={!isEnabled(name)}
          onClick={() => open(name)}
          onKeyDown={(event) => navigate(event, name)}
          className={`tool-secondary min-w-0 !gap-1 !px-1.5 sm:!gap-2 sm:!px-4 ${current === name ? 'border-blue-200 bg-blue-50 text-blue-800 enabled:hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200 dark:enabled:hover:bg-blue-900' : 'border-transparent dark:border-transparent'}`}
        >
          <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-full text-xs ${current === name ? 'bg-blue-700 text-white dark:bg-blue-600' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>{index + 1}</span>
          {name}
        </button>
      ))}
    </div>
  );
}
