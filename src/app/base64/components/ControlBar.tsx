'use client';

import React, { useRef } from 'react';
import { TrashIcon } from '@/components/shared/Icons';

interface ControlBarProps {
    mode: 'encode' | 'decode';
    autoDetect: boolean;
    fileMode: boolean;
    onModeChange: (mode: 'encode' | 'decode') => void;
    onAutoDetectToggle: () => void;
    onFileUpload: (file: File) => void;
    onClear: () => void;
}

export default function ControlBar({
    mode,
    autoDetect,
    fileMode,
    onModeChange,
    onAutoDetectToggle,
    onFileUpload,
    onClear,
}: ControlBarProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) onFileUpload(file);
    };

    return (
        <div className="tool-panel tool-toolbar border-b-slate-200 dark:border-b-slate-700">
            <div role="group" aria-label="Conversion mode" className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={() => onModeChange('encode')}
                    className={mode === 'encode' ? 'tool-primary' : 'tool-secondary'}
                    aria-label="Encode mode"
                    aria-pressed={mode === 'encode'}
                >
                    Encode
                </button>
                <button
                    type="button"
                    onClick={() => onModeChange('decode')}
                    className={mode === 'decode' ? 'tool-primary' : 'tool-secondary'}
                    aria-label="Decode mode"
                    aria-pressed={mode === 'decode'}
                >
                    Decode
                </button>
                <button
                    type="button"
                    onClick={onAutoDetectToggle}
                    disabled={fileMode}
                    aria-pressed={autoDetect}
                    aria-label="Auto-detect mode"
                    title="Switch to decode when the input is valid Base64 text"
                    className="tool-secondary"
                >
                    Auto-detect
                    <span aria-hidden="true" className="text-xs text-slate-600 dark:text-slate-300">{autoDetect ? 'On' : 'Off'}</span>
                </button>
            </div>
            <div className="flex flex-wrap gap-2 sm:ml-auto">
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="tool-secondary"
                    title="Encode a file as Base64"
                >
                    Upload File
                </button>
                <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileChange}
                    className="hidden"
                />
                <button type="button" onClick={onClear} className="tool-secondary" aria-label="Clear all">
                    <TrashIcon size={16} />
                    Clear
                </button>
            </div>
        </div>
    );
}
