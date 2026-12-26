'use client';

import React from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { ThemeMode } from '@/types/theme';

interface ThemeOption {
    value: ThemeMode;
    label: string;
    icon: React.ReactNode;
}

// SVG Icons for themes
const SunIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
);

const MoonIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
    </svg>
);

const MonitorIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
);

const THEME_OPTIONS: ThemeOption[] = [
    { value: 'light', label: 'Light', icon: <SunIcon /> },
    { value: 'dark', label: 'Dark', icon: <MoonIcon /> },
    { value: 'auto', label: 'Auto', icon: <MonitorIcon /> },
];

export function ThemeToggle() {
    const { theme, setTheme } = useTheme();

    return (
        <div role="group" aria-label="Color theme" className="flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
            {THEME_OPTIONS.map(option => (
                <button
                    key={option.value}
                    type="button"
                    onClick={() => setTheme(option.value)}
                    className={`
                        flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors focus-visible:z-10 focus-visible:outline-offset-[-2px]
                        ${theme === option.value
                            ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-700 dark:text-white'
                            : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                        }
                    `}
                    aria-label={`${option.label} theme`}
                    aria-pressed={theme === option.value}
                    title={`${option.label} theme`}
                >
                    <span aria-hidden="true">{option.icon}</span>
                    <span className="hidden xl:inline">{option.label}</span>
                </button>
            ))}
        </div>
    );
}

export default ThemeToggle;
