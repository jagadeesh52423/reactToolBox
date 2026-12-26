'use client';

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import ToastNotification from '@/components/common/ToastNotification';
import { useToast } from '@/hooks/useToast';
import ControlBar from './ControlBar';
import InputPanel from './InputPanel';
import OutputPanel from './OutputPanel';
import { decodeBase64Text, encodeBase64Text, isBase64Text } from '../utils/base64Text';

/**
 * Base64Tool Component
 *
 * Main orchestrator component for the Base64 Encoder/Decoder tool.
 * Manages all state and delegates rendering to child components.
 */
export default function Base64Tool() {
    const searchParams = useSearchParams();
    const urlInput = searchParams.get('input');
    const urlMode = searchParams.get('mode');

    const [storedInput, setStoredInput] = useLocalStorage<string>('reactToolBox_base64_input', '');
    const [storedMode, setStoredMode] = useLocalStorage<'encode' | 'decode'>('reactToolBox_base64_mode', 'encode');

    const [input, setInputRaw] = useState<string>(urlInput || '');
    const [mode, setModeRaw] = useState<'encode' | 'decode'>(
        urlMode === 'encode' || urlMode === 'decode' ? urlMode : 'encode'
    );

    // Restore from localStorage when no URL params are present (after hydration)
    useEffect(() => {
        if (!urlInput && storedInput) {
            setInputRaw(storedInput);
        }
        if (!urlMode && storedMode !== 'encode') {
            setModeRaw(storedMode);
        }
    }, [storedInput, storedMode, urlInput, urlMode]);

    // Wrap setters to also persist to localStorage
    const setInput = useCallback((value: string) => {
        setInputRaw(value);
        setStoredInput(value);
    }, [setStoredInput]);

    const setMode = useCallback((value: 'encode' | 'decode') => {
        setModeRaw(value);
        setStoredMode(value);
    }, [setStoredMode]);
    const [autoDetect, setAutoDetect] = useState(!urlInput);
    const [reuseSnapshot, setReuseSnapshot] = useState<{
        input: string;
        mode: 'encode' | 'decode';
        autoDetect: boolean;
    } | null>(null);
    const [uploadedFile, setUploadedFile] = useState<{ name: string; encoded: string } | null>(null);
    const fileReaderRef = useRef<FileReader | null>(null);
    const { toast, showToast, clearToast } = useToast();
    const detectedMode = useMemo(() => {
        if (uploadedFile || !autoDetect || !input) return mode;
        return isBase64Text(input.trim()) ? 'decode' : 'encode';
    }, [uploadedFile, autoDetect, input, mode]);

    useEffect(() => () => fileReaderRef.current?.abort(), []);
    useEffect(() => {
        if (detectedMode !== mode) setMode(detectedMode);
    }, [detectedMode, mode, setMode]);

    const { output, error } = useMemo(() => {
        const text = uploadedFile?.encoded ?? input;
        if (uploadedFile && detectedMode === 'encode') return { output: text, error: null };
        if (!text || (detectedMode === 'decode' && !text.trim())) return { output: '', error: null };

        try {
            const output = detectedMode === 'encode' ? encodeBase64Text(text) : decodeBase64Text(text);
            return { output, error: null };
        } catch {
            return {
                output: '',
                error: detectedMode === 'decode'
                    ? 'Invalid Base64 input. The text could not be decoded.'
                    : 'Failed to encode the input text.',
            };
        }
    }, [input, uploadedFile, detectedMode]);

    const handleModeChange = (newMode: 'encode' | 'decode') => {
        fileReaderRef.current?.abort();
        setReuseSnapshot(null);
        setAutoDetect(false);
        setMode(newMode);
    };

    const handleInputChange = (value: string) => {
        fileReaderRef.current?.abort();
        setReuseSnapshot(null);
        if (uploadedFile && detectedMode === 'decode') {
            setUploadedFile({ ...uploadedFile, encoded: value });
            return;
        }

        setInput(value);
        setUploadedFile(null);
    };

    const handleFileUpload = (file: File) => {
        fileReaderRef.current?.abort();
        const reader = new FileReader();
        fileReaderRef.current = reader;
        reader.onload = () => {
            if (fileReaderRef.current !== reader) return;
            fileReaderRef.current = null;
            const dataUrl = String(reader.result);
            const encoded = dataUrl.slice(dataUrl.indexOf(',') + 1);
            setReuseSnapshot(null);
            setUploadedFile({ name: file.name, encoded });
            setMode('encode');
            setAutoDetect(false);
        };
        reader.onerror = () => {
            if (fileReaderRef.current !== reader) return;
            fileReaderRef.current = null;
            showToast('Failed to read file', 'error');
        };
        reader.onabort = () => {
            if (fileReaderRef.current === reader) fileReaderRef.current = null;
        };
        reader.readAsDataURL(file);
    };

    const handleReuse = () => {
        if (uploadedFile || error || !output) return;
        fileReaderRef.current?.abort();
        setReuseSnapshot({ input, mode: detectedMode, autoDetect });
        setAutoDetect(false);
        setMode(detectedMode === 'encode' ? 'decode' : 'encode');
        setInput(output);
    };

    const handleUndoReuse = () => {
        if (!reuseSnapshot) return;
        fileReaderRef.current?.abort();
        setInput(reuseSnapshot.input);
        setMode(reuseSnapshot.mode);
        setAutoDetect(reuseSnapshot.autoDetect);
        setReuseSnapshot(null);
        showToast('Previous input and mode restored');
    };

    const handleClear = () => {
        fileReaderRef.current?.abort();
        setReuseSnapshot(null);
        setInput('');
        setUploadedFile(null);
        setMode('encode');
        setAutoDetect(true);
        clearToast();
    };

    return (
        <section className="tool-page flex min-h-[var(--tool-content-height)] min-w-0 flex-col gap-4 p-3 sm:p-4 lg:h-[var(--tool-content-height)]">
            <ControlBar
                mode={detectedMode}
                autoDetect={autoDetect}
                fileMode={Boolean(uploadedFile)}
                onModeChange={handleModeChange}
                onAutoDetectToggle={() => {
                    setReuseSnapshot(null);
                    setAutoDetect((previous) => !previous);
                }}
                onFileUpload={handleFileUpload}
                onClear={handleClear}
            />
            <div className="grid min-h-0 min-w-0 flex-1 gap-4 lg:grid-cols-2 lg:grid-rows-1">
                <InputPanel
                    input={uploadedFile ? (detectedMode === 'decode' ? uploadedFile.encoded : '') : input}
                    fileName={uploadedFile?.name ?? null}
                    mode={detectedMode}
                    onInputChange={handleInputChange}
                />
                <OutputPanel
                    output={output}
                    error={error}
                    mode={detectedMode}
                    canReuse={!uploadedFile && !error && Boolean(output)}
                    onReuse={handleReuse}
                    onUndoReuse={reuseSnapshot ? handleUndoReuse : undefined}
                />
            </div>
            <ToastNotification toast={toast} onClose={clearToast} />
        </section>
    );
}
