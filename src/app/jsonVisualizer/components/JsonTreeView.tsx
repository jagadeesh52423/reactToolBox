'use client';

import { Fragment, forwardRef, useImperativeHandle, useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { flushSync } from 'react-dom';
import { JSONValue, JsonPath, SearchOptions, JsonTreeViewRef, JsonValueType } from '../models/JsonModels';
import { getJsonParserService } from '../services/JsonParserService';
import { getJsonSearchService } from '../services/JsonSearchService';
import JsonPrimitiveEditor from './JsonPrimitiveEditor';
import ContextMenu, { ContextMenuItem } from './ContextMenu';
import HighlightedText from './HighlightedText';
import AddNodeForm from './AddNodeForm';
import { isContainer, stringifyExact } from '@/lib/exactJson';
import { jsonPath } from '../../jsonCompare/utils/compareJson';
import {
    ChevronRightIcon,
    ExpandIcon,
    CollapseIcon,
    ClipboardIcon,
    TrashIcon,
} from '@/components/shared/Icons';

const TREE_ACTION = 'inline-flex size-9 shrink-0 items-center justify-center rounded hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-slate-800 [@media(hover:hover)]:size-6';

// Drawing every child of a large array or object freezes the page
const PAGE_SIZE = 100;
// Lists inside lists multiply the pages: levels that would take the tree past this start collapsed
const MAX_OPEN_ROWS = 5000;

/** How many levels of the tree can start open */
function levelsToOpen(data: JSONValue): number {
    let nodes = [data];
    let rows = 0;
    for (let level = 1; ; level++) {
        const children: JSONValue[] = [];
        for (const node of nodes) {
            children.push(...Object.values(node as Record<string, JSONValue>).slice(0, PAGE_SIZE));
            if (rows + children.length > MAX_OPEN_ROWS) return Math.max(1, level - 1);
        }
        rows += children.length;
        nodes = children.filter(isContainer);
        if (!nodes.length) return Infinity;
    }
}

interface ContextMenuState {
    visible: boolean;
    x: number;
    y: number;
    items: ContextMenuItem[];
    contextKey?: string;
}

interface JsonTreeViewProps {
    data: JSONValue;
    level?: number;
    path?: JsonPath;
    searchOptions: SearchOptions;
    onDelete: (path: JsonPath) => void;
    onUpdate: (path: JsonPath, value: JSONValue) => void;
    onCopy: (text: string) => void;
    focusedPath?: JsonPath | null;
    onFocusChange?: (path: JsonPath | null) => void;
    onAdd?: (parentPath: JsonPath, key: string, value: JSONValue) => void;
    /** The search applied by the root; only the root is searched through its ref */
    search?: SearchOptions | null;
    /** Set by the root: deeper nodes start collapsed */
    openLevels?: number;
    /** Time of the last "Expand all" above this node, 0 for none */
    expandedAt?: number;
    /** Goes up when another item may have come to this place */
    moves?: number;
}

const JsonTreeView = forwardRef<JsonTreeViewRef, JsonTreeViewProps>(
    ({ data, level = 1, path = [], searchOptions, onDelete, onUpdate, onCopy, focusedPath, onFocusChange, onAdd, search = null, openLevels, expandedAt = 0, moves = 0 }, ref) => {
        const levels = useMemo(
            () => openLevels ?? (isContainer(data) ? levelsToOpen(data) : Infinity),
            [openLevels, data],
        );
        const [ownExpandedAt, setOwnExpandedAt] = useState(0);
        const allExpandedAt = Math.max(expandedAt, ownExpandedAt);
        const [seenExpandedAt, setSeenExpandedAt] = useState(allExpandedAt);
        const [isExpanded, setIsExpanded] = useState(level <= levels || allExpandedAt > 0);
        // The tree is drawn anew after a syntax error in the editor; the search still applies then
        const [rootSearch, setRootSearch] = useState<SearchOptions | null>(
            level === 1 && searchOptions.searchText.trim() ? searchOptions : null,
        );
        const [seenSearch, setSeenSearch] = useState<SearchOptions | null>(null);
        const [limit, setLimit] = useState(PAGE_SIZE);
        // Items edited, changed or added stay drawn, also past the first page and when they no longer match
        const [changedKeys, setChangedKeys] = useState<ReadonlySet<string>>(new Set());
        const [ownMoves, setOwnMoves] = useState(0);
        const movesBelow = moves + ownMoves;
        // The moves at which the form was opened: after another one it would add to a wrong item
        const [addFormAt, setAddFormAt] = useState<number | null>(null);
        const [contextMenu, setContextMenu] = useState<ContextMenuState>({
            visible: false,
            x: 0,
            y: 0,
            items: []
        });

        const nodeRef = useRef<HTMLDivElement>(null);
        const firstSearch = useRef(rootSearch);

        const parserService = getJsonParserService();
        const searchService = getJsonSearchService();

        const isFocused = focusedPath && JSON.stringify(path) === JSON.stringify(focusedPath);
        const focusedKey = focusedPath && focusedPath.length > path.length && path.every((p, i) => focusedPath[i] === p)
            ? focusedPath[path.length]
            : null;

        const applied = level === 1 ? rootSearch : search;
        const searchText = applied?.searchText;
        const unfiltered = useMemo(() => applied && { ...applied, isFilterEnabled: false }, [applied]);
        const isHighlighted = useMemo(
            () => Boolean(applied) && searchService.shouldHighlight(data, level, applied!),
            [data, level, applied, searchService],
        );
        const isFiltered = useMemo(
            () => Boolean(applied) && !searchService.shouldBeVisible(data, applied!),
            [data, applied, searchService],
        );

        // "Expand all" was for the document before, not for a large one pasted over it
        const [seenLevels, setSeenLevels] = useState(levels);
        if (levels !== seenLevels) {
            setSeenLevels(levels);
            setOwnExpandedAt(0);
        }
        if (allExpandedAt !== seenExpandedAt) {
            setSeenExpandedAt(allExpandedAt);
            if (allExpandedAt > seenExpandedAt) setIsExpanded(true);
        }

        // A new search opens the nodes that hold a match
        if (applied !== seenSearch) {
            setSeenSearch(applied);
            if (searchText && isContainer(data) && searchService.deepSearch(
                data, searchText, applied.isFuzzyEnabled, applied.isCaseSensitive, applied.isRegexEnabled, applied.isKeysOnly,
            )) setIsExpanded(true);
        }

        // Once the matches are drawn, bring the last one into view
        useEffect(() => {
            if (!rootSearch || rootSearch === firstSearch.current) return;
            const timer = setTimeout(() => {
                const hits = nodeRef.current?.querySelectorAll('[data-search-hit]');
                hits?.[hits.length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 50);
            return () => clearTimeout(timer);
        }, [rootSearch]);

        const entries = useMemo(
            () => (isContainer(data) ? Object.entries(data as Record<string, JSONValue>) : []),
            [data],
        );
        const visible = useMemo(
            () => entries.filter(([key, value]) => searchService.shouldItemBeVisible(key, value, searchOptions)),
            [entries, searchOptions, searchService],
        );
        // Matches past the first page are drawn too, as many again at the most
        const matches = useMemo(() => {
            const found = new Set<number>();
            if (!searchText || searchOptions.isFilterEnabled) return found;
            const options = { ...applied!, isFilterEnabled: true };
            for (let index = 0; index < visible.length && found.size < limit; index++) {
                if (searchService.shouldItemBeVisible(...visible[index], options)) found.add(index);
            }
            return found;
        }, [visible, limit, applied, searchText, searchOptions.isFilterEnabled, searchService]);

        // Auto-expand if this node is an ancestor of the focused path. Not on `path`, which is new on
        // every render: the node could then not be collapsed
        useEffect(() => {
            if (focusedKey !== null) setIsExpanded(true);
        }, [focusedPath, focusedKey]);

        // Auto-scroll when this node becomes focused (e.g. from Navigate mode)
        useEffect(() => {
            if (isFocused && nodeRef.current) {
                nodeRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }, [isFocused, focusedPath]);

        const expandSubtree = () => {
            setOwnExpandedAt(Date.now());
            setIsExpanded(true);
        };

        const collapseSubtree = () => {
            setOwnExpandedAt(0);
            setIsExpanded(false);
        };

        const toggle = useCallback(() => {
            setIsExpanded(prev => !prev);
        }, []);

        useImperativeHandle(ref, () => ({
            expandAll: expandSubtree,
            collapseAll: collapseSubtree,
            // A copy, so that searching again for the same thing scrolls to it again
            search: (options: SearchOptions) => setRootSearch(options.searchText ? { ...options } : null),
            toggle: () => toggle(),
            closeForms: () => setOwnMoves(count => count + 1),
        }));

        const toggleCurrentLevel = () => {
            setIsExpanded(!isExpanded);
        };

        const keepDrawn = (key: string) => setChangedKeys(prev => new Set(prev).add(key));

        const openAddForm = () => {
            setIsExpanded(true);
            setAddFormAt(moves);
        };

        const handleContextMenu = (e: React.MouseEvent, key: string, value: JSONValue) => {
            e.preventDefault();
            e.stopPropagation();

            const fullPath = [...path, key].reduce(jsonPath, '');
            const valueStr = isContainer(value) ? stringifyExact(value, 2) : String(value);
            const fieldJson = stringifyExact({ [key]: value }, 2);

            const items: ContextMenuItem[] = [
                { label: 'Copy Key', value: key },
                { label: 'Copy Value', value: valueStr },
                { label: 'Copy Field', value: fieldJson },
                { label: 'Copy Path', value: fullPath },
            ];

            setContextMenu({
                visible: true,
                x: e.clientX,
                y: e.clientY,
                items,
                contextKey: key
            });
        };

        const closeContextMenu = useCallback(() => {
            setContextMenu(prev => ({ ...prev, visible: false }));
        }, []);

        if (isFiltered) {
            return null;
        }

        if (parserService.isPrimitive(data)) {
            return (
                <span
                    ref={nodeRef}
                    className={`inline-flex rounded transition-all duration-150 ${isFocused ? 'ring-2 jv-focus-ring' : ''}`}
                    data-search-hit={isHighlighted || undefined}
                    style={isFocused ? { background: 'var(--jv-bg-active)' } : undefined}
                >
                    <JsonPrimitiveEditor
                        value={data}
                        isHighlighted={isHighlighted}
                        searchOptions={searchOptions}
                        onUpdate={(newValue) => onUpdate(path, newValue)}
                        moves={movesBelow}
                    />
                </span>
            );
        }

        const isArray = Array.isArray(data);
        const typeStyle = parserService.getTypeStyle(data);
        const itemCount = entries.length;

        // The first page, the matches, and the items the user went to or has changed
        const drawn = new Set(matches);
        for (let index = 0; index < Math.min(limit, visible.length); index++) drawn.add(index);
        if (focusedKey !== null || changedKeys.size) {
            visible.forEach(([key], index) => {
                if (key === focusedKey || changedKeys.has(key)) drawn.add(index);
            });
        }
        const drawnIndexes = [...drawn].sort((a, b) => a - b);
        const notDrawn = visible.length - drawnIndexes.length;

        // Get type badge style using CSS variables
        const getBadgeStyle = () => {
            if (typeStyle.type === JsonValueType.ARRAY) {
                return {
                    background: 'rgba(245, 158, 11, 0.15)',
                    color: 'var(--jv-bracket)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                };
            }
            return {
                background: 'rgba(6, 182, 212, 0.15)',
                color: 'var(--jv-bracket)',
                border: '1px solid rgba(6, 182, 212, 0.3)',
            };
        };

        return (
            <div
                ref={nodeRef}
                className={`relative ${level > 1 ? 'ml-2' : ''}`}
                role={level === 1 ? 'tree' : 'group'}
            >
                {/* Node Header */}
                <div
                    className={`
                        inline-flex items-center gap-1 py-0.5 px-1.5 rounded cursor-pointer
                        transition-all duration-150 group
                        ${isFocused ? 'ring-2 jv-focus-ring' : ''}
                    `}
                    style={{
                        background: isHighlighted
                            ? 'var(--jv-search-highlight)'
                            : isFocused
                            ? 'var(--jv-bg-active)'
                            : undefined,
                        ...(isHighlighted ? { boxShadow: '0 0 0 1px rgba(250, 204, 21, 0.4)' } : {}),
                    }}
                    onClick={toggleCurrentLevel}
                    onMouseEnter={(e) => {
                        if (!isHighlighted && !isFocused) {
                            e.currentTarget.style.background = 'var(--jv-bg-hover)';
                        }
                    }}
                    onMouseLeave={(e) => {
                        if (!isHighlighted && !isFocused) {
                            e.currentTarget.style.background = '';
                        }
                    }}
                    role="treeitem" aria-selected={Boolean(isFocused)}
                    aria-expanded={isExpanded}
                    data-search-hit={isHighlighted || undefined}
                >
                    {/* Expand/Collapse Icon */}
                    <button
                        type="button"
                        aria-label={isExpanded ? 'Collapse node' : 'Expand node'}
                        aria-expanded={isExpanded}
                        className={TREE_ACTION}
                        style={{ color: 'var(--jv-text-muted)' }}
                        onClick={(event) => {
                            event.stopPropagation();
                            toggleCurrentLevel();
                        }}
                    >
                        <ChevronRightIcon size={14} className={isExpanded ? 'rotate-90' : ''} />
                    </button>

                    {/* Bracket */}
                    <span className="text-sm" style={{ color: 'var(--jv-bracket)', fontFamily: 'var(--jv-font-mono)' }}>
                        {isArray ? '[' : '{'}
                    </span>

                    {/* Item count when collapsed */}
                    {!isExpanded && (
                        <>
                            <span className="text-xs" style={{ color: 'var(--jv-text-muted)' }}>
                                {itemCount}
                            </span>
                            <span className="text-sm" style={{ color: 'var(--jv-bracket)', fontFamily: 'var(--jv-font-mono)' }}>
                                {isArray ? ']' : '}'}
                            </span>
                        </>
                    )}

                    {/* Type Badge */}
                    <span
                        className="px-1 py-0 text-xs font-medium rounded"
                        style={getBadgeStyle()}
                    >
                        {isArray ? 'Array' : 'Object'}
                    </span>

                    {/* Action Buttons */}
                    <div className="ml-1 flex shrink-0 items-center gap-0.5 [@media(hover:hover)]:opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                expandSubtree();
                            }}
                            className={TREE_ACTION}
                            style={{ color: 'var(--jv-text-muted)' }}
                            onMouseEnter={(e) => e.currentTarget.style.color = 'var(--jv-accent)'}
                            onMouseLeave={(e) => e.currentTarget.style.color = 'var(--jv-text-muted)'}
                            title="Expand all"
                            aria-label="Expand all children"
                        >
                            <ExpandIcon size={12} />
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                collapseSubtree();
                            }}
                            className={TREE_ACTION}
                            style={{ color: 'var(--jv-text-muted)' }}
                            onMouseEnter={(e) => e.currentTarget.style.color = 'var(--jv-text-primary)'}
                            onMouseLeave={(e) => e.currentTarget.style.color = 'var(--jv-text-muted)'}
                            title="Collapse all"
                            aria-label="Collapse all children"
                        >
                            <CollapseIcon size={12} />
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onCopy(stringifyExact(data, 2));
                            }}
                            className={TREE_ACTION}
                            style={{ color: 'var(--jv-text-muted)' }}
                            title="Copy subtree"
                            aria-label="Copy subtree"
                        >
                            <ClipboardIcon size={12} />
                        </button>
                        {onAdd && (
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    openAddForm();
                                }}
                                className={TREE_ACTION}
                                style={{ color: 'var(--jv-success)' }}
                                title="Add child node"
                                aria-label="Add child node"
                            >
                                <span className="text-sm font-bold">+</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Children */}
                {isExpanded && (
                    <div className="relative ml-2 mt-0.5">
                        {/* Vertical Connector Line */}
                        <div
                            className="absolute left-1.5 top-0 bottom-6 w-px"
                            style={{ background: 'var(--jv-connector)' }}
                        />

                        {drawnIndexes.map((index, position) => {
                            const [key, value] = visible[index];
                            const skipped = index - (position ? drawnIndexes[position - 1] + 1 : 0);
                            const childSearch = searchText && searchService.matches(
                                searchText, key, applied.isFuzzyEnabled, applied.isCaseSensitive, applied.isRegexEnabled,
                            ) ? unfiltered : applied;
                            const isPrimitiveChild = parserService.isPrimitive(value);
                            const isObjectChild = !isPrimitiveChild;
                            const deleteBelow: typeof onDelete = (target) => {
                                keepDrawn(key);
                                onDelete(target);
                            };

                            return (
                                <Fragment key={key}>
                                {skipped > 0 && (
                                    <div className="ml-4 px-1.5 text-xs" style={{ color: 'var(--jv-text-muted)' }}>
                                        … {skipped.toLocaleString('en-US')} not shown
                                    </div>
                                )}
                                <div
                                    className="relative group/item jv-animate-fade-in"
                                    // A value typed but not saved yet must survive the next search
                                    onFocusCapture={(event) => { if (event.target.matches('input')) keepDrawn(key); }}
                                >
                                    {/* Horizontal Connector */}
                                    <div
                                        className="absolute left-1.5 top-3 w-2 h-px"
                                        style={{ background: 'var(--jv-connector)' }}
                                    />

                                    {/* Key Row */}
                                    <div className="ml-4 flex items-center gap-1">
                                        <div
                                            className="flex items-center gap-1.5 py-0.5 px-1.5 rounded cursor-context-menu transition-colors duration-150"
                                            onContextMenu={(e) => handleContextMenu(e, key, value)}
                                            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--jv-bg-hover)'}
                                            onMouseLeave={(e) => e.currentTarget.style.background = ''}
                                            role="treeitem" aria-selected={false}
                                        >
                                            {/* Delete Button */}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (isArray) {
                                                        setOwnMoves(ownMoves + 1);
                                                        keepDrawn(key); // the next item comes here; the keyboard focus stays
                                                    }
                                                    onDelete([...path, key]);
                                                }}
                                                className={`${TREE_ACTION} [@media(hover:hover)]:opacity-0 group-focus-within/item:opacity-100 group-hover/item:opacity-100`}
                                                style={{ color: 'var(--jv-text-muted)' }}
                                                onMouseEnter={(e) => e.currentTarget.style.color = 'var(--jv-danger)'}
                                                onMouseLeave={(e) => e.currentTarget.style.color = 'var(--jv-text-muted)'}
                                                title="Delete"
                                                aria-label={`Delete ${key}`}
                                            >
                                                <TrashIcon size={10} />
                                            </button>

                                            {/* Key */}
                                            <span
                                                className="font-medium text-sm transition-colors select-none"
                                                style={{
                                                    color: isArray ? 'var(--jv-text-muted)' : 'var(--jv-key)',
                                                    fontFamily: isArray ? 'var(--jv-font-mono)' : undefined,
                                                }}
                                            >
                                                {isArray ? (
                                                    `[${key}]`
                                                ) : searchOptions.searchText ? (
                                                    <HighlightedText
                                                        text={key}
                                                        searchOptions={searchOptions}
                                                    />
                                                ) : (
                                                    key
                                                )}
                                            </span>
                                            <span style={{ color: 'var(--jv-text-muted)' }}>:</span>

                                            {/* Copy Path Button */}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onCopy([...path, key].reduce(jsonPath, ''));
                                                }}
                                                className={`${TREE_ACTION} [@media(hover:hover)]:opacity-0 group-focus-within/item:opacity-100 group-hover/item:opacity-100`}
                                                style={{ color: 'var(--jv-text-muted)' }}
                                                onMouseEnter={(e) => e.currentTarget.style.color = 'var(--jv-accent)'}
                                                onMouseLeave={(e) => e.currentTarget.style.color = 'var(--jv-text-muted)'}
                                                title={`Copy path: ${[...path, key].reduce(jsonPath, '')}`}
                                                aria-label={`Copy path for ${key}`}
                                            >
                                                <ClipboardIcon size={10} />
                                            </button>

                                            {/* Inline value for primitives */}
                                            {isPrimitiveChild && (
                                                <div className="flex-shrink min-w-0">
                                                    <JsonTreeView
                                                        data={value}
                                                        level={level + 1}
                                                        path={[...path, key]}
                                                        searchOptions={searchOptions}
                                                        onDelete={deleteBelow}
                                                        onUpdate={onUpdate}
                                                        onCopy={onCopy}
                                                        focusedPath={focusedPath}
                                                        onFocusChange={onFocusChange}
                                                        onAdd={onAdd}
                                                        search={childSearch}
                                                        openLevels={levels}
                                                        expandedAt={allExpandedAt}
                                                        moves={movesBelow}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Child object/array - rendered below the key */}
                                    {isObjectChild && (
                                        <div className="ml-4">
                                            <JsonTreeView
                                                data={value}
                                                level={level + 1}
                                                path={[...path, key]}
                                                searchOptions={searchOptions}
                                                onDelete={deleteBelow}
                                                onUpdate={onUpdate}
                                                onCopy={onCopy}
                                                focusedPath={focusedPath}
                                                onFocusChange={onFocusChange}
                                                onAdd={onAdd}
                                                search={childSearch}
                                                openLevels={levels}
                                                expandedAt={allExpandedAt}
                                                moves={movesBelow}
                                            />
                                        </div>
                                    )}
                                </div>
                                </Fragment>
                            );
                        })}

                        {notDrawn > 0 && (
                            <button
                                type="button"
                                className="tool-secondary ml-4 text-sm"
                                aria-label={`Show more (${notDrawn.toLocaleString('en-US')} not shown)${path.length ? ` in ${path.reduce(jsonPath, '')}` : ''}`}
                                onClick={(event) => {
                                    const button = event.currentTarget;
                                    const lastRow = button.previousElementSibling as HTMLElement;
                                    flushSync(() => setLimit(limit + PAGE_SIZE));
                                    if (button.isConnected) return;
                                    // The button is gone with the last page; keep the keyboard focus here
                                    lastRow.tabIndex = -1;
                                    lastRow.focus({ preventScroll: true });
                                }}
                            >
                                Show more ({notDrawn.toLocaleString('en-US')} not shown)
                            </button>
                        )}

                        {/* Add Node Form */}
                        {addFormAt === moves && onAdd && (
                            <AddNodeForm
                                parentPath={path}
                                isArray={isArray}
                                onAdd={(key, value) => {
                                    onAdd(path, key, value);
                                    keepDrawn(isArray ? String(itemCount) : key);
                                    setAddFormAt(null);
                                }}
                                onCancel={() => setAddFormAt(null)}
                            />
                        )}

                        {/* Closing Bracket */}
                        <div className="ml-4 py-0.5 px-1.5">
                            <span className="text-sm" style={{ color: 'var(--jv-bracket)', fontFamily: 'var(--jv-font-mono)' }}>
                                {isArray ? ']' : '}'}
                            </span>
                        </div>
                    </div>
                )}

                {/* Context Menu */}
                {contextMenu.visible && (
                    <ContextMenu
                        x={contextMenu.x}
                        y={contextMenu.y}
                        items={contextMenu.items}
                        onSelect={(item) => onCopy(item.value)}
                        onClose={closeContextMenu}
                        onAddChild={onAdd ? openAddForm : undefined}
                    />
                )}
            </div>
        );
    }
);

JsonTreeView.displayName = 'JsonTreeView';
export default JsonTreeView;
