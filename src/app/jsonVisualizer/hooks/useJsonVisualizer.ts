/**
 * useJsonVisualizer Hook
 *
 * Custom hook that manages all state and business logic for the JSON Visualizer.
 * Follows the Custom Hook Pattern - encapsulates all React state and side effects.
 *
 * Responsibilities:
 * - Manage JSON input/output state
 * - Handle parsing and validation
 * - Manage search state and debouncing
 * - Handle tree view state (expand/collapse)
 * - Provide mutation handlers (update/delete)
 * - Toast notification management
 */

import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { useHistory } from './useHistory';
import { useBreadcrumb } from './useBreadcrumb';
import { useTreeNavigation } from './useTreeNavigation';
import { useCommandPalette } from './useCommandPalette';
import { useNavigate } from './useNavigate';
import type { UseNavigateReturn } from './useNavigate';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import {
    JSONValue,
    JsonPath,
    SearchOptions,
    IndentLevel,
    ToastConfig,
    ToastType,
    SAMPLE_JSON,
    JsonTreeViewRef,
    BreadcrumbSegment
} from '../models/JsonModels';
import type { UseCommandPaletteReturn } from './useCommandPalette';
import type { UseTreeNavigationReturn } from './useTreeNavigation';
import { getJsonParserService } from '../services/JsonParserService';
import { getJsonMutationService } from '../services/JsonMutationService';
import { getJsonSearchService } from '../services/JsonSearchService';

/**
 * Return type for the useJsonVisualizer hook
 */
export interface UseJsonVisualizerReturn {
    // JSON Input/Output State
    jsonInput: string;
    parsedJson: JSONValue | null;
    error: string | null;

    // Search State
    searchOptions: SearchOptions;
    matchCount: number;

    // Prettify State
    indentLevel: IndentLevel;
    showPrettifyOptions: boolean;

    // UI State
    isEditorVisible: boolean;

    // Toast State
    toast: ToastConfig | null;

    // Tree View Ref
    treeViewRef: React.RefObject<JsonTreeViewRef | null>;

    // Input Handlers
    handleJsonChange: (value: string) => void;
    handleClearInput: () => void;
    restoreClearedInput?: () => void;
    handleFileUpload: (file: File) => void;

    // Prettify Handlers
    handlePrettify: (indent?: IndentLevel) => void;
    setIndentLevel: (level: IndentLevel) => void;
    togglePrettifyOptions: () => void;

    // Copy/Download Handlers
    handleCopy: () => void;
    copyJsonText: (text: string) => Promise<void>;
    handleDownload: () => void;

    // Search Handlers
    handleSearchTextChange: (text: string) => void;
    handleSearchLevelChange: (level: string) => void;
    handleFilterToggle: (enabled: boolean) => void;
    handleFuzzyToggle: (enabled: boolean) => void;
    handleCaseSensitiveToggle: (enabled: boolean) => void;
    handleRegexToggle: (enabled: boolean) => void;
    handleKeysOnlyToggle: (enabled: boolean) => void;
    handleSearch: () => void;

    // Tree Handlers
    handleExpandAll: () => void;
    handleCollapseAll: () => void;
    handleDelete: (path: JsonPath) => void;
    handleUpdate: (path: JsonPath, value: JSONValue) => void;

    // UI Handlers
    toggleEditorVisibility: () => void;

    // Toast Handler
    showToast: (config: ToastConfig) => void;
    clearToast: () => void;

    // History (undo/redo)
    canUndo: boolean;
    canRedo: boolean;
    handleUndo: () => void;
    handleRedo: () => void;

    // Breadcrumb
    breadcrumbPath: JsonPath;
    breadcrumbSegments: BreadcrumbSegment[];
    handleBreadcrumbNavigate: (path: JsonPath) => void;
    handleBreadcrumbClick: (path: JsonPath) => void;

    // Command palette
    commandPalette: UseCommandPaletteReturn;

    // Tree navigation
    treeNavigation: UseTreeNavigationReturn;
    handleToggleExpand: (path: JsonPath) => void;
    expandedPaths: Set<string>;

    // Add
    handleAdd: (parentPath: JsonPath, key: string, value: JSONValue) => void;

    // Navigate
    navigate: UseNavigateReturn;
    handleNavigateToPath: (path: JsonPath) => void;
}

/**
 * Options for the useJsonVisualizer hook
 */
export interface UseJsonVisualizerOptions {
    initialJson?: string;
    debounceMs?: number;
}

/**
 * Main hook for JSON Visualizer functionality
 */
export function useJsonVisualizer(options: UseJsonVisualizerOptions = {}): UseJsonVisualizerReturn {
    const { initialJson = SAMPLE_JSON, debounceMs = 300 } = options;

    // Services
    const parserService = useMemo(() => getJsonParserService(), []);
    const mutationService = useMemo(() => getJsonMutationService(), []);
    const searchService = useMemo(() => getJsonSearchService(), []);

    // JSON State
    const [clearedInput, setClearedInput] = useState<string | null>(null);
    const [jsonInput, setJsonInput] = useLocalStorage('reactToolBox_jsonVisualizer_input', initialJson);
    const { data: parsedJson, error } = useMemo(() => parserService.parse(jsonInput), [parserService, jsonInput]);

    // Search State
    const [searchOptions, setSearchOptions] = useState<SearchOptions>({
        searchText: '',
        searchLevel: undefined,
        isFilterEnabled: false,
        isFuzzyEnabled: false,
        isCaseSensitive: false,
        isRegexEnabled: false,
        isKeysOnly: false,
        regexError: null
    });
    // State, not a memo of searchOptions: typing must not count, or render again for an equal count.
    const [matchCount, setMatchCount] = useState<number>(0);
    const counted = useRef({ data: parsedJson, options: searchOptions });
    const updateMatchCount = useCallback((change: Partial<typeof counted.current>) => {
        const { data, options } = Object.assign(counted.current, change);
        setMatchCount(data !== null && options.searchText.trim() && !options.regexError
            ? searchService.countMatches(data, options)
            : 0);
    }, [searchService]);
    useEffect(() => updateMatchCount({ data: parsedJson }), [parsedJson, updateMatchCount]);

    // Prettify State
    const [indentLevel, setIndentLevel] = useState<IndentLevel>(2);
    const [showPrettifyOptions, setShowPrettifyOptions] = useState(false);

    // UI State
    const [isEditorVisible, setIsEditorVisible] = useState(true);

    // Toast State
    const [toast, setToast] = useState<ToastConfig | null>(null);

    // History (undo/redo)
    const history = useHistory(jsonInput);

    // Breadcrumb navigation
    const breadcrumb = useBreadcrumb(parsedJson);

    // Command palette
    const commandPalette = useCommandPalette();

    // Navigate mode
    const navigate = useNavigate(parsedJson);

    // Track expanded paths for tree navigation
    const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());

    const handleToggleExpand = useCallback((path: JsonPath) => {
        setExpandedPaths(prev => {
            const next = new Set(prev);
            const pathStr = JSON.stringify(path);
            if (next.has(pathStr)) {
                next.delete(pathStr);
            } else {
                next.add(pathStr);
            }
            return next;
        });
    }, []);

    // Tree keyboard navigation
    const treeNavigation = useTreeNavigation(parsedJson, expandedPaths, handleToggleExpand);

    // Refs
    const treeViewRef = useRef<JsonTreeViewRef>(null);
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Cleanup timeouts on unmount
    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current);
            }
            if (toastTimeoutRef.current) {
                clearTimeout(toastTimeoutRef.current);
            }
        };
    }, []);

    // ========================================================================
    // Toast Handlers
    // ========================================================================

    const showToast = useCallback((config: ToastConfig) => {
        // Clear any existing toast timeout
        if (toastTimeoutRef.current) {
            clearTimeout(toastTimeoutRef.current);
        }

        setToast(config);

        // Auto-hide toast after duration
        const duration = config.duration ?? 3000;
        toastTimeoutRef.current = setTimeout(() => {
            setToast(null);
        }, duration);
    }, []);

    const clearToast = useCallback(() => {
        if (toastTimeoutRef.current) {
            clearTimeout(toastTimeoutRef.current);
        }
        setToast(null);
    }, []);

    // ========================================================================
    // JSON Input Handlers
    // ========================================================================

    const clearTreeHistory = history.clear;
    const handleJsonChange = useCallback((value: string) => {
        clearTreeHistory();
        setShowPrettifyOptions(false);
        treeViewRef.current?.closeForms();
        setJsonInput(value);
    }, [clearTreeHistory, setJsonInput]);

    const handleClearInput = useCallback(() => {
        if (!jsonInput) return;

        history.pushState('clear input');
        setClearedInput(jsonInput);
        setJsonInput('');
        setShowPrettifyOptions(false);
    }, [history, jsonInput, setJsonInput]);

    const restoreClearedInput = () => {
        if (clearedInput === null || clearedInput === jsonInput) return;

        history.pushState('restore cleared input');
        treeViewRef.current?.closeForms();
        setJsonInput(clearedInput);
        setClearedInput(null);
        showToast({ type: ToastType.SUCCESS, message: 'Input restored' });
    };

    const handleFileUpload = useCallback((file: File) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result as string;
            handleJsonChange(content);
            showToast({
                type: ToastType.SUCCESS,
                message: `Loaded ${file.name}`
            });
        };
        reader.onerror = () => {
            showToast({
                type: ToastType.ERROR,
                message: 'Failed to read file'
            });
        };
        reader.readAsText(file);
    }, [handleJsonChange, showToast]);

    // ========================================================================
    // Prettify Handlers
    // ========================================================================

    const handlePrettify = useCallback((indent?: IndentLevel) => {
        const indentToUse = indent ?? indentLevel;
        const prettified = parserService.prettify(jsonInput, indentToUse);
        setIndentLevel(indentToUse);
        setJsonInput(prettified);
        setShowPrettifyOptions(false);
    }, [indentLevel, parserService, jsonInput, setJsonInput]);

    const togglePrettifyOptions = useCallback(() => {
        setShowPrettifyOptions(prev => !prev);
    }, []);

    // ========================================================================
    // Copy/Download Handlers
    // ========================================================================

    const copyJsonText = useCallback(async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            showToast({ type: ToastType.SUCCESS, message: 'Copied to clipboard' });
        } catch {
            showToast({ type: ToastType.ERROR, message: 'Copy failed. Select the text and copy it manually.' });
        }
    }, [showToast]);

    const handleCopy = useCallback(() => {
        if (jsonInput) void copyJsonText(jsonInput);
    }, [jsonInput, copyJsonText]);

    const handleDownload = useCallback(() => {
        if (!jsonInput) {
            showToast({
                type: ToastType.WARNING,
                message: 'No JSON to download'
            });
            return;
        }

        const blob = new Blob([jsonInput], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'data.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast({
            type: ToastType.SUCCESS,
            message: 'Downloaded data.json'
        });
    }, [jsonInput, showToast]);

    // ========================================================================
    // Search Handlers
    // ========================================================================

    const performSearch = useCallback(() => {
        if (treeViewRef.current) {
            treeViewRef.current.search(searchOptions);
        }
    }, [searchOptions]);

    const handleSearchTextChange = useCallback((text: string) => {
        // Validate regex if enabled
        let regexError: string | null = null;
        if (searchOptions.isRegexEnabled && text.trim()) {
            regexError = searchService.validateRegex(text, searchOptions.isCaseSensitive);
        }

        const newOptions = { ...searchOptions, searchText: text, regexError };
        setSearchOptions(newOptions);

        // Debounce search
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }

        if (text.trim()) {
            searchTimeoutRef.current = setTimeout(() => {
                updateMatchCount({ options: newOptions });
                if (treeViewRef.current) {
                    treeViewRef.current.search(newOptions);
                }
            }, debounceMs);
        } else {
            // Clear search immediately when empty
            updateMatchCount({ options: newOptions });
            if (treeViewRef.current) {
                treeViewRef.current.search({
                    ...searchOptions,
                    searchText: '',
                    regexError: null
                });
            }
        }
    }, [searchOptions, debounceMs, searchService, updateMatchCount]);

    const handleSearchLevelChange = useCallback((level: string) => {
        const levelNum = level ? parseInt(level, 10) : undefined;
        setSearchOptions(prev => ({ ...prev, searchLevel: levelNum }));
    }, []);

    const handleFilterToggle = useCallback((enabled: boolean) => {
        const newOptions = { ...searchOptions, isFilterEnabled: enabled };
        setSearchOptions(newOptions);

        // Re-trigger search with new options
        if (searchOptions.searchText.trim() && treeViewRef.current) {
            treeViewRef.current.search(newOptions);
        }
    }, [searchOptions]);

    const handleFuzzyToggle = useCallback((enabled: boolean) => {
        const newOptions = { ...searchOptions, isFuzzyEnabled: enabled };
        setSearchOptions(newOptions);

        // Re-trigger search with new options
        if (searchOptions.searchText.trim()) {
            updateMatchCount({ options: newOptions });
            if (treeViewRef.current) {
                treeViewRef.current.search(newOptions);
            }
        }
    }, [searchOptions, updateMatchCount]);

    const handleCaseSensitiveToggle = useCallback((enabled: boolean) => {
        // Re-validate regex with new case sensitivity
        let regexError: string | null = null;
        if (searchOptions.isRegexEnabled && searchOptions.searchText.trim()) {
            regexError = searchService.validateRegex(searchOptions.searchText, enabled);
        }

        const newOptions = { ...searchOptions, isCaseSensitive: enabled, regexError };
        setSearchOptions(newOptions);

        // Re-trigger search with new options
        if (searchOptions.searchText.trim()) {
            updateMatchCount({ options: newOptions });
            if (treeViewRef.current) {
                treeViewRef.current.search(newOptions);
            }
        }
    }, [searchOptions, searchService, updateMatchCount]);

    const handleRegexToggle = useCallback((enabled: boolean) => {
        // Validate regex if enabling
        let regexError: string | null = null;
        if (enabled && searchOptions.searchText.trim()) {
            regexError = searchService.validateRegex(searchOptions.searchText, searchOptions.isCaseSensitive);
        }

        const newOptions = { ...searchOptions, isRegexEnabled: enabled, regexError };
        setSearchOptions(newOptions);

        // Re-trigger search with new options
        if (searchOptions.searchText.trim()) {
            updateMatchCount({ options: newOptions });
            if (treeViewRef.current) {
                treeViewRef.current.search(newOptions);
            }
        }
    }, [searchOptions, searchService, updateMatchCount]);

    const handleKeysOnlyToggle = useCallback((enabled: boolean) => {
        const newOptions = { ...searchOptions, isKeysOnly: enabled };
        setSearchOptions(newOptions);

        // Re-trigger search with new options
        if (searchOptions.searchText.trim()) {
            updateMatchCount({ options: newOptions });
            if (treeViewRef.current) {
                treeViewRef.current.search(newOptions);
            }
        }
    }, [searchOptions, updateMatchCount]);

    const handleSearch = useCallback(() => {
        performSearch();
    }, [performSearch]);

    // ========================================================================
    // Tree Handlers
    // ========================================================================

    const handleExpandAll = useCallback(() => {
        if (treeViewRef.current) {
            treeViewRef.current.expandAll();
        }
    }, []);

    const handleCollapseAll = useCallback(() => {
        if (treeViewRef.current) {
            treeViewRef.current.collapseAll();
        }
    }, []);

    const handleDelete = useCallback((path: JsonPath) => {
        if (!parsedJson) return;

        // Use toast-based confirmation instead of confirm()
        const result = mutationService.delete(parsedJson, path);

        if (result.success && result.data !== null) {
            const newJson = parserService.stringify(result.data, indentLevel);
            history.pushState(`delete ${path[path.length - 1]}`);
            setJsonInput(newJson);
            showToast({
                type: ToastType.SUCCESS,
                message: `Deleted ${path[path.length - 1]}`
            });
        } else {
            showToast({
                type: ToastType.ERROR,
                message: result.error || 'Delete failed'
            });
        }
    }, [parsedJson, mutationService, parserService, indentLevel, history, setJsonInput, showToast]);

    const handleUpdate = useCallback((path: JsonPath, value: JSONValue) => {
        if (!parsedJson) return;

        const result = mutationService.update(parsedJson, path, value);

        if (result.success && result.data !== null) {
            const newJson = parserService.stringify(result.data, indentLevel);
            history.pushState('update');
            setJsonInput(newJson);
            showToast({
                type: ToastType.SUCCESS,
                message: 'Value updated'
            });
        } else {
            showToast({
                type: ToastType.ERROR,
                message: result.error || 'Update failed'
            });
        }
    }, [parsedJson, mutationService, parserService, indentLevel, history, setJsonInput, showToast]);

    // ========================================================================
    // Add Handler
    // ========================================================================

    const handleAdd = useCallback((parentPath: JsonPath, key: string, value: JSONValue) => {
        if (!parsedJson) return;
        const result = mutationService.add(parsedJson, parentPath, key, value);
        if (result.success && result.data !== undefined) {
            const newJson = parserService.stringify(result.data, indentLevel);
            history.pushState(`add ${key}`);
            setJsonInput(newJson);
            showToast({ type: ToastType.SUCCESS, message: 'Node added successfully' });
        } else {
            showToast({ type: ToastType.ERROR, message: result.error || 'Failed to add node' });
        }
    }, [parsedJson, mutationService, parserService, indentLevel, history, setJsonInput, showToast]);

    // ========================================================================
    // Navigate Handler
    // ========================================================================

    const handleNavigateToPath = useCallback((path: JsonPath) => {
        // Expand all ancestors
        setExpandedPaths(prev => {
            const next = new Set(prev);
            // Add root path
            next.add(JSON.stringify([]));
            // Add each ancestor: for ["author","name"], add "", "author"
            for (let i = 0; i < path.length; i++) {
                next.add(JSON.stringify(path.slice(0, i)));
            }
            return next;
        });
        // Focus the target node; a copy, so that going to the same node again opens the way to it again
        treeNavigation.setFocusedPath([...path]);
        // Close command palette
        commandPalette.close();
    }, [treeNavigation, commandPalette]);

    // ========================================================================
    // Undo/Redo Handlers
    // ========================================================================

    const handleUndo = useCallback(() => {
        const previous = history.undo();
        if (previous === null) return;

        treeViewRef.current?.closeForms();
        setJsonInput(previous);
        showToast({ type: ToastType.SUCCESS, message: 'Undo' });
    }, [history, setJsonInput, showToast]);

    const handleRedo = useCallback(() => {
        const next = history.redo();
        if (next === null) return;

        treeViewRef.current?.closeForms();
        setJsonInput(next);
        showToast({ type: ToastType.SUCCESS, message: 'Redo' });
    }, [history, setJsonInput, showToast]);

    // Keyboard shortcuts for undo/redo
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.isComposing || event.altKey
                || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z'
                || (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable], dialog, [role="dialog"]'))) return;

            event.preventDefault();
            if (event.shiftKey) handleRedo();
            else handleUndo();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleUndo, handleRedo]);

    // ========================================================================
    // UI Handlers
    // ========================================================================

    const toggleEditorVisibility = useCallback(() => {
        setIsEditorVisible(prev => !prev);
    }, []);

    // ========================================================================
    // Return
    // ========================================================================

    return {
        // State
        jsonInput,
        parsedJson,
        error,
        searchOptions,
        matchCount,
        indentLevel,
        showPrettifyOptions,
        isEditorVisible,
        toast,
        treeViewRef,

        // Input Handlers
        handleJsonChange,
        handleClearInput,
        restoreClearedInput: clearedInput !== null && clearedInput !== jsonInput ? restoreClearedInput : undefined,
        handleFileUpload,

        // Prettify Handlers
        handlePrettify,
        setIndentLevel,
        togglePrettifyOptions,

        // Copy/Download
        handleCopy,
        copyJsonText,
        handleDownload,

        // Search Handlers
        handleSearchTextChange,
        handleSearchLevelChange,
        handleFilterToggle,
        handleFuzzyToggle,
        handleCaseSensitiveToggle,
        handleRegexToggle,
        handleKeysOnlyToggle,
        handleSearch,

        // Tree Handlers
        handleExpandAll,
        handleCollapseAll,
        handleDelete,
        handleUpdate,

        // UI Handlers
        toggleEditorVisibility,

        // Toast
        showToast,
        clearToast,

        // History
        canUndo: history.canUndo,
        canRedo: history.canRedo,
        handleUndo,
        handleRedo,

        // Breadcrumb
        breadcrumbPath: breadcrumb.breadcrumbPath,
        breadcrumbSegments: breadcrumb.segments,
        handleBreadcrumbNavigate: breadcrumb.navigateTo,
        handleBreadcrumbClick: breadcrumb.updateFromClick,

        // Command palette
        commandPalette,

        // Tree navigation
        treeNavigation,
        handleToggleExpand,
        expandedPaths,

        // Add
        handleAdd,

        // Navigate
        navigate,
        handleNavigateToPath,
    };
}
