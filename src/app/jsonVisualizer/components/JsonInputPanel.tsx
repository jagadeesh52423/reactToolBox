'use client';

import { useRef } from 'react';
import { IndentLevel, INDENT_LEVELS } from '../models/JsonModels';
import { FolderOpenIcon, DownloadIcon, SparklesIcon, ClipboardIcon, ChevronDownIcon, AlertCircleIcon } from '@/components/shared/Icons';
import PanelHeader from '@/components/common/PanelHeader';
import ToggleVisibilityButton from '@/components/common/ToggleVisibilityButton';
import MonacoJsonEditor from '@/components/common/MonacoJsonEditor';

interface JsonInputPanelProps {
    jsonInput: string;
    error: string | null;
    indentLevel: IndentLevel;
    showPrettifyOptions: boolean;
    isVisible: boolean;
    onJsonChange: (value: string) => void;
    onClearInput: () => void;
    onRestoreInput?: () => void;
    onPrettify: (indent: IndentLevel) => void;
    onTogglePrettify: () => void;
    onCopy: () => void;
    onFileUpload: (file: File) => void;
    onDownload: () => void;
    onToggleVisibility: () => void;
    schemaOpen: boolean;
    onSchemaOpen: () => void;
}

export default function JsonInputPanel({
    jsonInput,
    error,
    indentLevel,
    showPrettifyOptions,
    isVisible,
    onJsonChange,
    onClearInput,
    onRestoreInput,
    onPrettify,
    onTogglePrettify,
    onCopy,
    onFileUpload,
    onDownload,
    onToggleVisibility, schemaOpen, onSchemaOpen
}: JsonInputPanelProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        onFileUpload(file);
        event.target.value = '';
    };

    return (
        <div className="tool-panel flex h-full min-h-0 flex-col" style={{ background: 'var(--jv-bg-panel)', borderColor: 'var(--jv-border)' }}>
            <PanelHeader title="JSON Input">
                <button type="button" className="tool-secondary" aria-expanded={schemaOpen} onClick={onSchemaOpen}>Validate</button>
                <ToggleVisibilityButton isVisible={isVisible} onToggle={onToggleVisibility} className="tool-secondary" />
                <input
                    type="file"
                    ref={fileInputRef}
                    accept="application/json,.json"
                    className="hidden"
                    onChange={handleFileChange}
                />
                <button type="button" onClick={() => fileInputRef.current?.click()} className="tool-secondary" title="Import JSON file" aria-label="Import JSON file">
                    <FolderOpenIcon size={16} />
                </button>
                <button type="button" onClick={onDownload} disabled={!jsonInput} className="tool-secondary" title="Download JSON file" aria-label="Download JSON file">
                    <DownloadIcon size={16} />
                </button>
                <button type="button" onClick={onCopy} disabled={!jsonInput} className="tool-secondary" title="Copy to clipboard">
                    <ClipboardIcon size={16} />
                    Copy
                </button>
                <button
                    type="button"
                    onClick={onTogglePrettify}
                    disabled={!jsonInput.trim() || Boolean(error)}
                    aria-expanded={showPrettifyOptions}
                    aria-controls="json-format-options"
                    className="tool-secondary"
                    title="Format JSON"
                >
                    <SparklesIcon size={16} />
                    Format
                    <ChevronDownIcon size={14} className={showPrettifyOptions ? 'rotate-180' : ''} />
                </button>
                <button
                    type="button"
                    className="tool-secondary"
                    disabled={!jsonInput && !onRestoreInput}
                    onClick={jsonInput ? onClearInput : onRestoreInput}
                >
                    {!jsonInput && onRestoreInput ? 'Restore cleared input' : 'Clear input'}
                </button>
                {jsonInput && onRestoreInput && (
                    <button type="button" className="tool-secondary" onClick={onRestoreInput}>Restore cleared input</button>
                )}
            </PanelHeader>

            {showPrettifyOptions && (
                <div id="json-format-options" className="tool-toolbar shrink-0" role="group" aria-label="JSON indentation">
                    <span className="text-sm">Spaces</span>
                    {INDENT_LEVELS.map((spaces) => (
                        <button
                            key={spaces}
                            type="button"
                            onClick={() => onPrettify(spaces)}
                            aria-pressed={indentLevel === spaces}
                            className={indentLevel === spaces ? 'tool-primary' : 'tool-secondary'}
                        >
                            {spaces}
                        </button>
                    ))}
                </div>
            )}

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-[inherit]">
                <MonacoJsonEditor path="inmemory://reacttoolbox/document.json" label="JSON input" value={jsonInput} onChange={onJsonChange} error={error} />
            </div>

            {error && (
                <div className="flex max-h-28 shrink-0 items-start gap-2 overflow-auto border-t border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
                    <AlertCircleIcon size={16} className="mt-0.5 shrink-0" />
                    <div className="min-w-0 break-words">
                        <p className="font-medium">Parse Error</p>
                        <p>{error}</p>
                    </div>
                </div>
            )}
        </div>
    );
}
