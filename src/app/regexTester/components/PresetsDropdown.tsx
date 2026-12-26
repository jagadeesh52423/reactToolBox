'use client';

import React, { useState, useRef, useEffect } from 'react';

interface Preset {
    name: string;
    pattern: string;
    description: string;
}

const PRESETS: Preset[] = [
    { name: 'Email', pattern: '[\\w.-]+@[\\w.-]+\\.\\w+', description: 'Email addresses' },
    { name: 'URL', pattern: 'https?://[^\\s]+', description: 'URLs starting with http/https' },
    { name: 'IP Address', pattern: '\\b\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\b', description: 'IPv4 addresses' },
    { name: 'Phone (US)', pattern: '\\(?\\d{3}\\)?[-.\\s]?\\d{3}[-.\\s]?\\d{4}', description: 'US phone numbers' },
    { name: 'Hex Color', pattern: '#[0-9a-fA-F]{3,8}', description: 'Hex color codes' },
    { name: 'Date (YYYY-MM-DD)', pattern: '\\d{4}-\\d{2}-\\d{2}', description: 'ISO date format' },
    { name: 'HTML Tag', pattern: '<[^>]+>', description: 'HTML tags' },
    { name: 'Quoted String', pattern: '"[^"]*"|\'[^\']*\'', description: 'Single or double quoted strings' },
];

interface PresetsDropdownProps {
    onSelect: (pattern: string) => void;
}

/**
 * PresetsDropdown Component
 *
 * Dropdown menu of common regex patterns for quick selection.
 */
export default function PresetsDropdown({ onSelect }: PresetsDropdownProps) {
    const [isOpen, setIsOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div
            className="lg:relative lg:ml-auto"
            ref={dropdownRef}
            onKeyDown={(event) => {
                if (event.key === 'Escape' && isOpen) {
                    event.stopPropagation();
                    setIsOpen(false);
                    triggerRef.current?.focus();
                }
            }}
        >
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="tool-secondary"
                title="Common regex presets"
                aria-label="Open regex presets"
                aria-expanded={isOpen}
            >
                Presets
                <svg
                    className={`inline-block ml-1 w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            {isOpen && (
                <div className="tool-panel absolute inset-x-3 top-full z-50 mt-1 overflow-hidden lg:left-auto lg:right-0 lg:w-72">
                    <div className="max-h-64 overflow-y-auto">
                        {PRESETS.map((preset) => (
                            <button
                                key={preset.name}
                                type="button"
                                onClick={() => {
                                    onSelect(preset.pattern);
                                    setIsOpen(false);
                                    triggerRef.current?.focus();
                                }}
                                className="w-full text-left px-3 py-2.5 hover:bg-blue-50 dark:hover:bg-slate-700/50 transition-colors border-b border-gray-100 dark:border-slate-700/50 last:border-b-0"
                                title={`Use ${preset.name} pattern`}
                            >
                                <div className="text-sm font-medium text-gray-800 dark:text-gray-200">
                                    {preset.name}
                                </div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                    {preset.description}
                                </div>
                                <div className="text-xs font-mono text-blue-600 dark:text-blue-400 mt-0.5 truncate">
                                    {preset.pattern}
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
