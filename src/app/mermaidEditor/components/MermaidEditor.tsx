'use client';
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useId } from 'react';
import { flushSync } from 'react-dom';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type MermaidAPI from 'mermaid';

let mermaidInstance: typeof MermaidAPI | null = null;
let standardRenderQueue: Promise<unknown> = Promise.resolve();
let diagramId = 0;
const PREVIEW_DELAY = 350;
const STYLE_DELAY = 80;
const STEPS = ['Code', 'Style'] as const;
const isGradient = (theme?: CustomTheme) => theme?.category === 'gradient';
// The theme each side of the Normal/Gradient toggle shows before one has been picked there.
const sideTheme = (gradient: boolean, lastId: string) => {
  const last = getThemeById(lastId);
  return last && isGradient(last) === gradient ? last : getThemeById(gradient ? 'gradient-ocean-breeze' : 'built-in-default')!;
};
const getMermaid = async () => {
  if (!mermaidInstance) {
    const mod = await import('mermaid').catch(() => { throw new Error(LOAD_FAILED); });
    mermaidInstance = mod.default;
    // Mermaid's block and ELK renderers stringify <html> for a log line, and React keeps a loop on it.
    Object.defineProperty(document.documentElement, 'toJSON', { value: () => ({}), configurable: true });
  }
  return mermaidInstance;
};
// Mermaid's parser state is global, so parsing shares the render queue.
const parseFlow = (source: string): Promise<FlowGraph | null> => {
  const parsed = standardRenderQueue.then(async () => {
    const mermaid = await getMermaid();
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', logLevel: 'fatal' });
    return readFlowGraph(mermaid, source);
  });
  standardRenderQueue = parsed.catch(() => undefined);
  return parsed;
};
import { labelFallback } from '../utils/labelFallback';
import { stripFence } from '../utils/stripFence';
import { exportDiagram, exportName, type ExportAction } from '../utils/diagramExport';
import { colorArrowheads } from '../utils/arrowheads';
import { describeError, LOAD_FAILED, MAX_CODE_LENGTH, type CodeError } from '../utils/codeError';
import { emptyHistory, record, redo, undo } from '../utils/history';
import { removeStyles, sameDiagram, setStyle } from '../utils/styleCode';
import { svgSize } from '../utils/zoom';
import { chooseDocumentLayout, type Layout } from '../utils/documentLayout';
import { documentProfile } from '../utils/documentProfile';
import LoadCode from './LoadCode';
import SampleDiagrams, { SAMPLE_DIAGRAMS } from './SampleDiagrams';
import DiagramCanvas from './DiagramCanvas';
import ExportMenu from './ExportMenu';
import StylePanel from './StylePanel';
import StepTabs from '@/components/common/StepTabs';
import ResilientMonacoEditor from '@/components/common/ResilientMonacoEditor';
import ToastNotification from '@/components/common/ToastNotification';
import { EyeOffIcon } from '@/components/shared/Icons';
import { useToast } from '@/hooks/useToast';
import type { BeforeMount, OnMount } from '@monaco-editor/react';
import ThemeSelector from './ThemeSelector';
import { CUSTOM_THEMES, type CustomTheme, getThemeById } from '../themes';
import type { GradientDef } from '../themes';
import { clearLeakedNode, readFlowGraph, type FlowEdge, type FlowGraph } from '../utils/flowGraph';
import { relabelEdge } from '../utils/edgeLabel';
import { edgeElements, styleElkEdges } from '../utils/edgeElements';
import { clearMarks, currentValue, diagramItems, itemAt, markSelection, nodeIdFromDomId, select, type DiagramItems, type Item, type Property, type Selection } from '../utils/selection';

// Monaco: register Mermaid language and themes before editor mounts
let mermaidLanguageRegistered = false;

const handleEditorWillMount: BeforeMount = (monaco) => {
  if (mermaidLanguageRegistered) return;
  mermaidLanguageRegistered = true;

  monaco.languages.register({ id: 'mermaid' });

  monaco.languages.setMonarchTokensProvider('mermaid', {
    keywords: [
      'graph', 'flowchart', 'sequenceDiagram', 'classDiagram', 'stateDiagram',
      'stateDiagram-v2', 'erDiagram', 'gantt', 'pie', 'gitgraph', 'mindmap',
      'timeline', 'journey', 'quadrantChart', 'sankey-beta', 'xychart-beta',
      'subgraph', 'end', 'participant', 'actor', 'activate', 'deactivate',
      'note', 'loop', 'alt', 'else', 'opt', 'par', 'critical', 'break',
      'rect', 'class', 'section', 'title', 'dateFormat', 'axisFormat',
    ],
    directions: ['TD', 'TB', 'LR', 'RL', 'BT', 'DT', 'BR', 'left of', 'right of', 'over'],
    styleKeywords: ['style', 'classDef', 'linkStyle', 'click'],

    tokenizer: {
      root: [
        // Comments
        [/%%.*$/, 'comment'],
        // Style directives
        [/\b(style|classDef|linkStyle|click)\b/, 'keyword.style'],
        // Arrows (order matters — longer first)
        [/--?>|==?>|-.->|<-->|<--->|--x|--o|===|---/, 'operator.arrow'],
        // Edge labels |text|
        [/\|[^|]*\|/, 'string.label'],
        // Node shapes: [text], (text), {text}, ((text)), [[text]], >text]
        [/\[\[.*?\]\]/, 'string.node'],
        [/\(\(.*?\)\)/, 'string.node'],
        [/\[.*?\]/, 'string.node'],
        [/\(.*?\)/, 'string.node'],
        [/\{.*?\}/, 'string.node'],
        // Quoted strings
        [/"[^"]*"/, 'string'],
        [/'[^']*'/, 'string'],
        // Directions
        [/\b(TD|TB|LR|RL|BT|DT|BR)\b/, 'keyword.direction'],
        // Keywords
        [/\b(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|gantt|pie|gitgraph|mindmap|timeline|journey|quadrantChart|sankey-beta|xychart-beta|subgraph|end|participant|actor|activate|deactivate|note|loop|alt|else|opt|par|critical|break|rect|class|section|title|dateFormat|axisFormat)\b/, 'keyword'],
        // Hex colors
        [/#[0-9a-fA-F]{3,8}\b/, 'number.hex'],
        // Numbers
        [/\b\d+(\.\d+)?\b/, 'number'],
        // Identifiers
        [/[A-Za-z_]\w*/, 'identifier'],
      ],
    },
  });

  // Light theme
  monaco.editor.defineTheme('mermaid-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6a9955', fontStyle: 'italic' },
      { token: 'keyword', foreground: '0000ff', fontStyle: 'bold' },
      { token: 'keyword.direction', foreground: 'af00db' },
      { token: 'keyword.style', foreground: 'e06c00', fontStyle: 'bold' },
      { token: 'operator.arrow', foreground: 'd63200', fontStyle: 'bold' },
      { token: 'string.label', foreground: 'a31515' },
      { token: 'string.node', foreground: '0070c1' },
      { token: 'string', foreground: 'a31515' },
      { token: 'number.hex', foreground: '098658' },
      { token: 'number', foreground: '098658' },
    ],
    colors: {},
  });

  // Dark theme
  monaco.editor.defineTheme('mermaid-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6a9955', fontStyle: 'italic' },
      { token: 'keyword', foreground: '569cd6', fontStyle: 'bold' },
      { token: 'keyword.direction', foreground: 'c586c0' },
      { token: 'keyword.style', foreground: 'ce9178', fontStyle: 'bold' },
      { token: 'operator.arrow', foreground: 'd7ba7d', fontStyle: 'bold' },
      { token: 'string.label', foreground: 'ce9178' },
      { token: 'string.node', foreground: '9cdcfe' },
      { token: 'string', foreground: 'ce9178' },
      { token: 'number.hex', foreground: 'b5cea8' },
      { token: 'number', foreground: 'b5cea8' },
    ],
    colors: {},
  });
};

// Edge gradient type for per-edge gradient definitions
interface EdgeGradientDef {
  edgeIndex: number;
  property: string; // 'stroke' | 'color'
  stops: Array<{ offset: string; color: string }>;
}

// Node gradient type for per-node gradient definitions
interface NodeGradientDef {
  nodeId: string;
  property: string; // 'fill' | 'stroke' | 'color'
  stops: Array<{ offset: string; color: string }>;
}

// Helper: ensure <defs> exists in SVG, create a linearGradient, return gradient ID
const injectLinearGradient = (
  svgElement: SVGSVGElement,
  gradId: string,
  stops: Array<{ offset: string; color: string }>,
  targetElement: SVGGraphicsElement,
) => {
  let defsElement = svgElement.querySelector('defs');
  if (!defsElement) {
    defsElement = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    svgElement.insertBefore(defsElement, svgElement.firstChild);
  }

  // Remove existing gradient with same ID
  const existing = defsElement.querySelector(`#${gradId}`);
  if (existing) existing.remove();

  const bbox = targetElement.getBBox();
  const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
  gradient.setAttribute('id', gradId);
  gradient.setAttribute('gradientUnits', 'userSpaceOnUse');
  gradient.setAttribute('x1', String(bbox.x));
  gradient.setAttribute('y1', String(bbox.y));
  gradient.setAttribute('x2', String(bbox.x + bbox.width));
  gradient.setAttribute('y2', String(bbox.y + bbox.height));

  stops.forEach(stop => {
    const stopEl = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stopEl.setAttribute('offset', stop.offset);
    stopEl.setAttribute('stop-color', stop.color);
    gradient.appendChild(stopEl);
  });

  defsElement.appendChild(gradient);
  return `url(#${gradId})`;
};

// Apply per-edge gradient colors via SVG injection (post-render)
const applyEdgeGradients = (svgElement: SVGSVGElement, edgeGradients: EdgeGradientDef[], edges: FlowEdge[]) => {
  if (edgeGradients.length === 0) return;

  const elements = edgeElements(svgElement, edges);

  edgeGradients.forEach(({ edgeIndex, property, stops }) => {
    if (stops.length < 2) return;

    if ((property || 'stroke') === 'stroke') {
      const edgePath = elements[edgeIndex]?.path;
      if (!edgePath) return;
      const gradUrl = injectLinearGradient(svgElement, `edgeGrad-${edgeIndex}`, stops, edgePath);
      edgePath.style.stroke = gradUrl;
    } else if (property === 'color') {
      // Apply gradient to edge label text
      const labelGroup = elements[edgeIndex]?.label;
      if (!labelGroup) return;
      const textEls = labelGroup.querySelectorAll('span, text, foreignObject *');
      if (textEls.length === 0) return;
      injectLinearGradient(svgElement, `edgeTextGrad-${edgeIndex}`, stops, labelGroup);
      // For foreignObject HTML labels, use CSS background-clip approach
      textEls.forEach(el => {
        const htmlEl = el as HTMLElement;
        if (htmlEl.style) {
          htmlEl.style.backgroundImage = `linear-gradient(to right, ${stops.map(s => `${s.color} ${s.offset}`).join(', ')})`;
          htmlEl.style.webkitBackgroundClip = 'text';
          htmlEl.style.backgroundClip = 'text';
          htmlEl.style.webkitTextFillColor = 'transparent';
          htmlEl.style.color = 'transparent';
        }
      });
    }
  });
};

// Apply per-node gradient colors via SVG injection (post-render)
const applyNodeGradients = (svgElement: SVGSVGElement, nodeGradients: NodeGradientDef[]) => {
  if (nodeGradients.length === 0) return;

  // Find all node groups — Mermaid gives nodes IDs like "flowchart-A-0"
  const nodeGroups = svgElement.querySelectorAll('.node');

  nodeGradients.forEach(({ nodeId, property, stops }, n) => {
    if (stops.length < 2) return;

    const group = Array.from(nodeGroups).find(g => nodeIdFromDomId(g.getAttribute('id') || '') === nodeId);
    if (!group) return;

    if (property === 'fill' || property === 'stroke') {
      const shape = group.querySelector('rect, circle, ellipse, polygon, path') as SVGGraphicsElement | null;
      if (!shape) return;
      const gradUrl = injectLinearGradient(svgElement, `nodeGrad-${n}-${property}`, stops, shape);
      // Mermaid writes classDef colours as !important.
      shape.style.setProperty(property, gradUrl, 'important');
    } else if (property === 'color') {
      const foreignObj = group.querySelector('foreignObject');
      if (foreignObj) {
        const textEls = foreignObj.querySelectorAll('span, div, p');
        textEls.forEach((el: Element) => {
          const htmlEl = el as HTMLElement;
          if (htmlEl.style) {
            htmlEl.style.backgroundImage = `linear-gradient(to right, ${stops.map(s => `${s.color} ${s.offset}`).join(', ')})`;
            htmlEl.style.webkitBackgroundClip = 'text';
            htmlEl.style.backgroundClip = 'text';
            htmlEl.style.webkitTextFillColor = 'transparent';
            htmlEl.style.color = 'transparent';
          }
        });
      } else {
        const textEl = group.querySelector('text') as SVGGraphicsElement | null;
        if (textEl) {
          const gradUrl = injectLinearGradient(svgElement, `nodeGrad-${n}-text`, stops, textEl);
          textEl.style.fill = gradUrl;
        }
      }
    }
  });
};

// Updated the default diagram with more spacing and simpler structure
const DEFAULT_DIAGRAM = `graph TD
    A([Start]) --> B[Fetch data from API]
    B --> C{Response OK?}
    C -->|Yes| D[Process data]
    C -->|No| E[Log error & retry]
    D --> F[Save to database]
    F --> G([End])
    E -.-> B`;

// Gradient injection function - defined outside component to avoid re-render issues
const applyThemeGradients = (svgElement: SVGSVGElement, gradients: GradientDef[], targets: string[]) => {
  // Check if defs element exists, create if not
  let defsElement = svgElement.querySelector('defs');
  if (!defsElement) {
    defsElement = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    svgElement.insertBefore(defsElement, svgElement.firstChild);
  }

  // Add gradient definitions
  gradients.forEach(gradientDef => {
    // Remove existing gradient with same ID
    const existingGradient = defsElement!.querySelector(`#${gradientDef.id}`);
    if (existingGradient) {
      existingGradient.remove();
    }

    // Create gradient element
    const gradient = document.createElementNS('http://www.w3.org/2000/svg',
      gradientDef.type === 'linear' ? 'linearGradient' : 'radialGradient'
    );
    gradient.setAttribute('id', gradientDef.id);

    if (gradientDef.type === 'linear') {
      gradient.setAttribute('x1', gradientDef.x1 || '0%');
      gradient.setAttribute('y1', gradientDef.y1 || '0%');
      gradient.setAttribute('x2', gradientDef.x2 || '100%');
      gradient.setAttribute('y2', gradientDef.y2 || '100%');
    } else {
      gradient.setAttribute('cx', gradientDef.cx || '50%');
      gradient.setAttribute('cy', gradientDef.cy || '50%');
      gradient.setAttribute('r', gradientDef.r || '50%');
    }

    // Add stops
    gradientDef.stops.forEach(stop => {
      const stopElement = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
      stopElement.setAttribute('offset', stop.offset);
      stopElement.setAttribute('stop-color', stop.color);
      gradient.appendChild(stopElement);
    });

    defsElement.appendChild(gradient);
  });

  // Apply gradients to target elements
  targets.forEach(target => {
    let selector = '';
    switch (target) {
      case 'node':
        selector = '.node rect, .node circle, .node ellipse, .node polygon, .node path';
        break;
      case 'cluster':
        selector = '.cluster rect';
        break;
      case 'edgePath':
        selector = '.edgePaths path';
        break;
    }

    if (selector) {
      const elements = svgElement.querySelectorAll<SVGElement>(selector);
      elements.forEach(el => {
        // CRITICAL: Check if element has inline style with fill property (user-defined from the style panel)
        // If it does, skip applying gradient to preserve user's custom colors
        const inlineStyle = el.getAttribute('style');
        const hasFillStyle = inlineStyle && inlineStyle.includes('fill:');

        if (!hasFillStyle) {
          // A style, because Mermaid's stylesheet overrides the fill attribute.
          el.style.fill = `url(#${gradients[0].id})`;
        }
      });
    }
  });
};

const SEGMENT = 'tool-secondary';
const SEGMENT_ON = 'tool-secondary border-blue-200 !bg-blue-50 !text-blue-800 dark:border-blue-800 dark:!bg-blue-950 dark:!text-blue-200';

const STATUS = 'flex min-h-8 shrink-0 flex-wrap items-center gap-x-3 border-t border-slate-200 px-3 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300';

/** What Undo brings back. */
interface Snapshot {
  code: string;
  nodeGradients: NodeGradientDef[];
  edgeGradients: EdgeGradientDef[];
}

const MermaidEditor: React.FC = () => {
  const [code, setCode] = useLocalStorage<string>('reactToolBox_mermaidEditor_code', DEFAULT_DIAGRAM);
  const [selectedThemeId, setSelectedThemeId] = useLocalStorage<string>('reactToolBox_mermaidEditor_themeId', 'built-in-default');
  const [diagramBgColor, setDiagramBgColor] = useLocalStorage('reactToolBox_mermaidEditor_background', '#ffffff');
  const [autoLayout, setAutoLayout] = useState(true);

  const [exporting, setExporting] = useState(false);
  // Another diagram opens in the opening view again.
  const [viewKey, setViewKey] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  // A phone shows the code or the preview, one at a time.
  const [phonePane, setPhonePane] = useState<'edit' | 'preview'>('edit');
  const [monaco, setMonaco] = useState<{ editor: Parameters<OnMount>[0]; api: Parameters<OnMount>[1] } | null>(null);
  const editorPanelRef = useRef<HTMLDivElement>(null);
  const [history, setHistory] = useState(emptyHistory<Snapshot>);
  const { toast, showToast, clearToast } = useToast();
  const [toastUndoes, setToastUndoes] = useState(false);
  const [isEditorVisible, setIsEditorVisible] = useState(true);
  const [step, setStep] = useState<typeof STEPS[number]>('Code');
  const [styleList, setStyleList] = useState<Item['type']>('node');
  const [selection, setSelection] = useState<Selection>({ type: 'node', ids: [] });
  const [values, setValues] = useState<Partial<Record<Property, string>>>({});
  const itemsRef = useRef<DiagramItems | null>(null);
  const delayRef = useRef(PREVIEW_DELAY);
  const stepsId = useId();
  const [edgeGradients, setEdgeGradients] = useLocalStorage<EdgeGradientDef[]>('reactToolBox_mermaidEditor_edgeGradients', []);
  const [nodeGradients, setNodeGradients] = useLocalStorage<NodeGradientDef[]>('reactToolBox_mermaidEditor_nodeGradients', []);
  const [mode, setMode] = useLocalStorage<'standard' | 'documentation'>('reactToolBox_mermaidEditor_renderMode', 'standard');
  // The theme last used on the side of the Normal/Gradient toggle that is not showing.
  const [otherThemeId, setOtherThemeId] = useLocalStorage<string>('reactToolBox_mermaidEditor_otherThemeId', '');
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const [monacoTheme, setMonacoTheme] = useState('mermaid-light');

  // Get current theme - memoized to avoid new object reference every render
  // Existing sessions may have selected Documentation from the old theme menu.
  const activeMode = mode === 'standard' && selectedThemeId === 'documentation' ? 'documentation' : mode;
  const standardThemeId = selectedThemeId === 'documentation' ? 'built-in-default' : selectedThemeId;
  const themeId = activeMode === 'documentation' ? 'documentation' : standardThemeId;
  const currentTheme = useMemo(() => getThemeById(themeId) || CUSTOM_THEMES[0], [themeId]);
  const gradient = isGradient(currentTheme);

  // Detect dark mode and switch Monaco theme
  useEffect(() => {
    const html = document.documentElement;
    const updateTheme = () => {
      setMonacoTheme(html.classList.contains('dark') ? 'mermaid-dark' : 'mermaid-light');
    };
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(html, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Toggle editor visibility
  const toggleEditorVisibility = () => {
    setIsEditorVisible(prev => !prev);
  };

  // Handle theme selection
  const handleThemeSelect = useCallback((theme: CustomTheme) => {
    setSelectedThemeId(theme.id);
    setMode('standard');
    setDiagramBgColor(theme.suggestedBgColor ?? '#ffffff');
  }, [setSelectedThemeId, setDiagramBgColor, setMode]);

  const changeMode = (next: typeof mode) => {
    if (selectedThemeId === 'documentation') setSelectedThemeId(standardThemeId);
    setMode(next);
    const theme = getThemeById(next === 'documentation' ? 'documentation' : standardThemeId);
    setDiagramBgColor(theme?.suggestedBgColor ?? '#ffffff');
  };

  const setGradient = (on: boolean) => {
    if (on === gradient) return;
    setOtherThemeId(currentTheme.id);
    handleThemeSelect(sideTheme(on, otherThemeId));
  };

  // Modes saved by earlier versions, moved over before the first paint.
  useLayoutEffect(() => {
    const saved: string = mode;
    if (saved === 'swimlanes') changeMode('documentation');
    else if (saved === 'gradient') {
      if (gradient) handleThemeSelect(currentTheme);
      else setGradient(true);
    }
    // Only a change of the saved mode can bring in an old value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const request = useMemo(() => ({ code, currentTheme, autoLayout }), [code, currentTheme, autoLayout]);
  interface Outcome {
    request: typeof request;
    layout?: Layout;
    svg?: string;
    error?: CodeError;
    graph?: FlowGraph | null;
  }
  const [result, setResult] = useState<Outcome | null>(null);
  // The last diagram that rendered. It stays on screen while the code is being changed or is broken.
  const [drawn, setDrawn] = useState<Outcome | null>(null);
  // A new label keeps the edge numbers, so styling can go on before the diagram is drawn again.
  const [relabelled, setRelabelled] = useState<{ result: Outcome | null; code: string } | null>(null);
  const hasCode = !!code.trim();
  const currentResult = result?.request === request ? result : null;
  const styling = step === 'Style';
  // Until the diagram for new code is drawn, its nodes and edge numbers may be other ones.
  const behind = useMemo(() => !!result && !sameDiagram(code, result.request.code)
    && !(relabelled?.result === result && sameDiagram(code, relabelled.code)), [code, result, relabelled]);
  const svgContent = drawn?.svg ?? '';
  const error = result?.error;
  const isRendering = hasCode && !currentResult;
  const styleable = !!result?.graph && !error && !result.layout?.svg;
  const styleReason = !hasCode ? 'Enter Mermaid code first.'
    : styleable ? ''
      : error ? 'Fix the diagram error first.'
        : !result ? 'Available once the diagram has rendered.'
          : result.layout?.svg ? `The ${result.layout.name} layout has no styling options.`
            : 'Styling works on flowcharts only.';
  if (styling && styleReason) setStep('Code');
  delayRef.current = styling ? STYLE_DELAY : PREVIEW_DELAY;

  useLayoutEffect(() => {
    const { code, currentTheme, autoLayout } = request;
    if (!code.trim()) {
      setResult(null);
      setDrawn(null);
      return;
    }

    let cancelled = false;
    const finish = (outcome: Omit<Outcome, 'request'>) => {
      if (cancelled) return;
      setResult({ request, ...outcome });
      if (outcome.svg) setDrawn({ request, ...outcome });
    };

    const renderSvg = async () => {
      try {
        const standardRender = standardRenderQueue.then(async () => {
          const mermaid = await getMermaid();
          if (cancelled) return;

          const docs = currentTheme.id === 'documentation';
          mermaid.initialize({
            themeCSS: docs ? `
              .node rect, .actor { rx: ${documentProfile.radius}px; ry: ${documentProfile.radius}px; }
              .nodeLabel b, .actor { font-weight: 600; }
              .nodeLabel:has(b), .edgeLabel, .messageText {
                font-family: ${documentProfile.mono}; font-size: 12px;
              }
              .nodeLabel b { font-family: ${documentProfile.sans}; font-size: 14px; }
              .messageText { paint-order: stroke; stroke: ${documentProfile.paper}; stroke-width: 3px; }
              .cluster-label { font-weight: 600; letter-spacing: .5px; }
            ` : currentTheme.themeCSS ?? '',
            themeVariables: currentTheme.themeVariables,
            startOnLoad: false,
            theme: currentTheme.mermaidTheme || 'base',
            securityLevel: 'strict',
            er: { useMaxWidth: false },
            flowchart: {
              useMaxWidth: false,
              htmlLabels: true,
              curve: docs ? 'stepAfter' : 'basis',
              rankSpacing: 80,
              nodeSpacing: 50,
              diagramPadding: docs ? 24 : 8,
            },
            sequence: { useMaxWidth: false },
            gantt: { useMaxWidth: false },
            logLevel: 'fatal',
          });

          const layout = docs
            ? await chooseDocumentLayout(code, autoLayout, async source =>
              (await mermaid.mermaidAPI.getDiagramFromText(source)).db)
            : undefined;
          if (layout?.svg) {
            finish({ svg: layout.svg, layout });
            return;
          }
          // Mermaid would draw a box with this message instead of failing.
          if (code.length > MAX_CODE_LENGTH) throw new Error('The code is longer than the 50,000 characters Mermaid accepts.');
          const container = document.createElement('div');
          container.style.position = 'absolute';
          container.style.left = '-9999px';
          container.style.width = '1200px';
          container.style.height = '800px';
          document.body.appendChild(container);

          try {
            const render = (source: string) => mermaid.render(`mermaid-${++diagramId}`, source, container);
            const { svg } = await render(code).catch(err => {
              if (layout) throw err;
              const retry = labelFallback(code);
              if (retry === code) throw err;
              container.replaceChildren();
              return render(retry);
            });
            const graph = await readFlowGraph(mermaid, code).catch(() => null);
            finish({ svg, layout, graph });
          } finally {
            container.remove();
            // The ELK renderer leaves its work area on the page when it fails.
            document.querySelector('body > #cy')?.remove();
          }
        }).finally(clearLeakedNode);
        standardRenderQueue = standardRender.catch(() => undefined);
        await standardRender;
      } catch (err) {
        finish({ error: describeError(err, code) });
      }
    };

    const timer = setTimeout(renderSvg, delayRef.current);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [request]);

  useLayoutEffect(() => {
    const container = svgContainerRef.current;
    if (!container || !drawn?.svg) return;

    const wrapper = document.createElement('div');
    wrapper.innerHTML = drawn.svg;
    container.appendChild(wrapper);

    const svg = wrapper.querySelector('svg');
    if (svg && !drawn.layout?.svg) {
      // The theme this SVG was made with: a newer one may still be rendering.
      const theme = drawn.request.currentTheme;
      styleElkEdges(svg, drawn.graph?.edges ?? []);
      // Item gradients are painted in Gradient only; its themes all have gradients of their own.
      if (theme.gradients && theme.gradientTargets) {
        applyThemeGradients(svg, theme.gradients, theme.gradientTargets);
        applyEdgeGradients(svg, edgeGradients, drawn.graph?.edges ?? []);
        applyNodeGradients(svg, nodeGradients);
      }
      colorArrowheads(svg);
    }

    return () => container.replaceChildren();
  }, [drawn, edgeGradients, nodeGradients]);

  // Declared after the effect above: it reads the diagram that one has just drawn.
  useLayoutEffect(() => {
    const svg = svgContainerRef.current?.querySelector('svg');
    const items = svg && styling ? diagramItems(svg, drawn?.graph?.edges ?? []) : null;
    itemsRef.current = items;
    if (!svg || !items) return;

    markSelection(svg, items, selection);
    const next: Partial<Record<Property, string>> = {};
    for (const property of ['fill', 'stroke', 'color', 'stroke-width'] as const) {
      const found = new Set(selection.ids.map(id => {
        const item = items[selection.type].get(id);
        return item ? currentValue(svg, item, property) : '';
      }));
      next[property] = found.size === 1 ? [...found][0] : '';
    }
    setValues(next);
    return () => clearMarks(svg);
  }, [drawn, edgeGradients, nodeGradients, styling, selection]);

  // Keeps the chosen node in view: it may come from the list, or sit where the phone's panel opens.
  useEffect(() => {
    if (!styling || selection.type !== 'node' || selection.ids.length !== 1) return;
    const timer = setTimeout(() => itemsRef.current?.node.get(selection.ids[0])?.shape?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), 100);
    return () => clearTimeout(timer);
  }, [styling, selection]);

  useEffect(() => {
    const model = monaco?.editor.getModel();
    if (!monaco || !model) return;
    const place = error?.place;
    monaco.api.editor.setModelMarkers(model, 'mermaid', place && error ? [{
      severity: monaco.api.MarkerSeverity.Error, message: error.message,
      startLineNumber: place.line, startColumn: place.from, endLineNumber: place.line, endColumn: place.to,
    }] : []);
  }, [monaco, error]);

  const handleEditorMount: OnMount = (editor, api) => {
    setMonaco({ editor, api });
    // The context menu's Paste has no paste event for handlePaste to catch, so it is undone and repeated without the fence.
    editor.onDidPaste(({ range }) => {
      const text = editor.getModel()?.getValueInRange(range) ?? '';
      const code = stripFence(text);
      if (code !== text) queueMicrotask(() => {
        editor.trigger('mermaid-fence', 'undo', null);
        editor.trigger('mermaid-fence', 'paste', { text: code });
      });
    });
  };

  // Replaces the paste itself, so that one undo returns to the text before it.
  const handlePaste = (event: React.ClipboardEvent) => {
    const text = event.clipboardData.getData('text/plain');
    const code = stripFence(text);
    if (code === text) return;
    event.preventDefault();
    event.stopPropagation();
    if (monaco?.editor.hasTextFocus()) monaco.editor.trigger('keyboard', 'paste', { text: code });
    else document.execCommand('insertText', false, code);
  };

  const goTo = ({ line, from }: NonNullable<CodeError['place']>) => {
    // A hidden editor cannot take the focus.
    flushSync(() => {
      setIsEditorVisible(true);
      setPhonePane('edit');
    });
    if (monaco) {
      monaco.editor.setPosition({ lineNumber: line, column: from });
      monaco.editor.revealLineInCenter(line);
      monaco.editor.focus();
      return;
    }
    const field = editorPanelRef.current?.querySelector<HTMLTextAreaElement>('textarea[aria-label="Mermaid code"]');
    const start = code.split('\n').slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0) + from - 1;
    field?.focus();
    field?.setSelectionRange(start, start);
  };

  const present: Snapshot = { code, nodeGradients, edgeGradients };
  const presentRef = useRef(present);
  useLayoutEffect(() => { presentRef.current = present; });

  const show = (next: Snapshot) => {
    setCode(next.code);
    setNodeGradients(next.nodeGradients);
    setEdgeGradients(next.edgeGradients);
    if (toastUndoes) clearToast();
  };

  const commit = (change: Partial<Snapshot>, tag?: string) => {
    const before = presentRef.current;
    const next = { ...before, ...change };
    setHistory(current => record(current, before, next, tag, Date.now()));
    show(next);
  };

  const travel = (direction: typeof undo) => {
    const next = direction(history, presentRef.current);
    if (!next) return;
    setHistory(next.history);
    show(next.present);
  };

  const handleUndoKeys = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    // Text fields and the code editor undo their own typing.
    const target = event.target as HTMLElement;
    if (target.closest('dialog, textarea, .monaco-editor, input:not([type="color"], [type="range"])')) return;
    event.preventDefault();
    travel(key === 'y' || event.shiftKey ? redo : undo);
  };
  const undoKeysRef = useRef(handleUndoKeys);
  useEffect(() => { undoKeysRef.current = handleUndoKeys; });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => undoKeysRef.current(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const handleTyping = (next: string) => {
    if (next === code) return;
    // The code editor undoes typing itself; undo in Style never reaches past it.
    setHistory(emptyHistory());
    setCode(next);
    if (toastUndoes) clearToast();
  };

  const replaceCode = (next: string, message: string) => {
    if (next === code) return;
    commit({ code: next });
    setViewKey(key => key + 1);
    setToastUndoes(hasCode);
    showToast(message, 'info', 8000);
  };
  const loadCode = (next: string) => replaceCode(stripFence(next), 'Code loaded');
  const loadSample = (next: string) => replaceCode(next, 'Sample loaded');

  const notify = (message: string, type: 'success' | 'error') => {
    setToastUndoes(false);
    showToast(message, type, type === 'error' ? 8000 : undefined);
  };

  const handleExport = async (action: ExportAction) => {
    const svg = svgContainerRef.current?.querySelector('svg');
    // Never an older diagram than the code.
    if (!svg || !currentResult?.svg) return;
    setExporting(true);
    try {
      // The export copies the SVG before its first await, so the marks can return at once.
      clearMarks(svg);
      const work = exportDiagram(svg, diagramBgColor, action, exportName(code));
      if (itemsRef.current) markSelection(svg, itemsRef.current, selection);
      await work;
      if (action.startsWith('copy')) notify(action === 'copy-png' ? 'PNG copied' : 'SVG code copied', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'The diagram could not be exported.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const nodes = result?.graph?.nodes ?? [];

  // The diagram's edges, in Mermaid's numbering (the one linkStyle uses)
  const parsedEdges = result?.graph?.edges;
  // The label field is one line, so line breaks are edited as <br/>.
  const edges = (parsedEdges ?? []).map(({ from, to, label }, index) => ({ index, from, to, label: label.replaceAll('\n', '<br/>') }));
  const styleItems = {
    node: nodes.map(({ id, label }) => ({ id, name: label === id ? id : `${id}: ${label.replaceAll('\n', ' ')}` })),
    edge: edges.map(({ index, from, to, label }) => ({ id: String(index), name: `${from} → ${to}${label ? ` (${label})` : ''}` })),
  };
  // Items can disappear when the code changes.
  const selectedIds = selection.ids.filter(id => styleItems[selection.type].some(item => item.id === id));

  const choose = (next: Selection) => {
    setSelection(next);
    if (next.ids.length) setStyleList(next.type);
  };

  const clearSelection = () => setSelection(current => ({ type: current.type, ids: [] }));

  const itemUnder = (event: React.MouseEvent) =>
    itemsRef.current && itemAt(itemsRef.current, event.target as Node, event.clientX, event.clientY);

  const handleCanvasPress = (event: React.MouseEvent) => {
    if (!styling || !itemsRef.current) return;
    event.preventDefault();
    if (behind) return;
    choose(select(selection, itemUnder(event), event.shiftKey));
  };

  const handleEdgeLabelChange = async (edgeIndex: number, newLabel: string) => {
    const next = await relabelEdge(code, edgeIndex, newLabel, parseFlow).catch(() => null);
    if (next === null || presentRef.current.code !== code) {
      notify('This label could not be changed here. Edit it in the code.', 'error');
    } else {
      setRelabelled({ result, code: next });
      commit({ code: next });
    }
  };

  const handleResetAllStyles = () => {
    const nodeIds = [...nodes, ...result?.graph?.subgraphs ?? []].map(node => node.id);
    const withoutNodeStyles = removeStyles(code, 'style', nodeIds);
    commit({
      code: removeStyles(withoutNodeStyles, 'linkStyle', edges.map(edge => String(edge.index))),
      nodeGradients: [],
      edgeGradients: [],
    });
  };

  const applyToSelected = (property: Property, value: string) => {
    const shown = property === 'stroke-width' ? String(parseInt(value, 10)) : value;
    // Only a finished diagram shows the item's real value.
    if (currentResult && values[property] === shown) return;
    const keyword = selection.type === 'node' ? 'style' : 'linkStyle';
    // A saved gradient paints over the style line, so the newer edit replaces it.
    // The same array when there is none: a new one makes the panel read the old diagram again.
    const without = <T extends { property: string }>(gradients: T[], idOf: (gradient: T) => string) => {
      const kept = gradients.filter(g => g.property !== property || !selectedIds.includes(idOf(g)));
      return kept.length === gradients.length ? gradients : kept;
    };
    commit({
      code: selectedIds.reduce((current, id) => setStyle(current, keyword, id, property, value), code),
      ...(selection.type === 'node'
        ? { nodeGradients: without(nodeGradients, g => g.nodeId) }
        : { edgeGradients: without(edgeGradients, g => String(g.edgeIndex)) }),
    }, `${selection.type}:${selectedIds}:${property}`);
    // Shown at once; the next render reads the diagram again. Keeps the width slider stepping.
    setValues(current => ({ ...current, [property]: shown }));
  };
  const selectedOverrides = selection.type === 'node'
    ? nodeGradients.some(g => selectedIds.includes(g.nodeId))
    : edgeGradients.some(g => selectedIds.includes(String(g.edgeIndex)));

  const size = useMemo(() => {
    if (!svgContent) return null;
    const own = svgSize(svgContent);
    return own.width && own.height ? own : { width: 800, height: 600 };
  }, [svgContent]);
  const layout = !error ? drawn?.layout : undefined;

  return (
    <section
      className="tool-page flex h-[var(--tool-content-height)] min-h-[30rem] flex-col"
      onKeyDown={event => { if (styling && event.key === 'Escape') clearSelection(); }}
    >
      <div className="tool-toolbar shrink-0">
        <div className="min-w-0 flex-1 md:flex-none">
          <StepTabs label="Diagram steps" steps={STEPS} current={step} idPrefix={stepsId} isEnabled={name => name === 'Code' || !styleReason} onSelect={setStep} />
        </div>
        {!styling && !isEditorVisible && (
          <button type="button" className="tool-secondary max-md:hidden" onClick={toggleEditorVisibility}>Show editor</button>
        )}
        <button type="button" className="tool-secondary md:hidden" aria-expanded={moreOpen} aria-controls={`${stepsId}-appearance`} onClick={() => setMoreOpen(!moreOpen)}>
          More
        </button>

        <div id={`${stepsId}-appearance`} role="group" aria-label="Diagram appearance"
          className={`${moreOpen ? 'flex' : 'hidden'} min-w-0 flex-wrap items-center gap-2 max-md:order-last max-md:w-full md:flex md:flex-1`}>
          <select
            aria-label="Render mode"
            className="tool-field"
            value={activeMode}
            onChange={(event) => changeMode(event.target.value as typeof mode)}
          >
            <option value="standard">Standard</option>
            <option value="documentation">Documentation</option>
          </select>
          {activeMode === 'standard' && (
            <>
              <div className="flex" role="group" aria-label="Colour style">
                {[false, true].map(on => (
                  <button key={String(on)} type="button" aria-pressed={gradient === on} onClick={() => setGradient(on)}
                    className={`${gradient === on ? SEGMENT_ON : SEGMENT} focus-visible:z-10 ${on ? '-ml-px rounded-l-none' : 'rounded-r-none'}`}>
                    {on ? 'Gradient' : 'Normal'}
                  </button>
                ))}
              </div>
              <ThemeSelector selectedThemeId={currentTheme.id} gradient={gradient} onSelectTheme={handleThemeSelect} />
            </>
          )}
          {activeMode === 'documentation' && (
            <select
              aria-label="Documentation layout"
              className="tool-field"
              value={autoLayout ? 'auto' : 'native'}
              onChange={event => setAutoLayout(event.target.value === 'auto')}
            >
              <option value="auto">Auto layout</option>
              <option value="native">Native Mermaid</option>
            </select>
          )}
          <label className="flex items-center gap-2 text-sm">
            Background
            <input
              type="color"
              value={diagramBgColor}
              onChange={(event) => setDiagramBgColor(event.target.value)}
              className="size-9 cursor-pointer rounded border border-slate-300 dark:border-slate-600"
            />
          </label>
        </div>
        <ExportMenu disabled={!currentResult?.svg || exporting} onExport={handleExport} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 sm:p-3">
        {!styling && (
          <div role="group" aria-label="Show" className="flex shrink-0 md:hidden">
            {(['edit', 'preview'] as const).map(pane => (
              <button key={pane} type="button" aria-pressed={phonePane === pane} onClick={() => setPhonePane(pane)}
                className={`${phonePane === pane ? SEGMENT_ON : SEGMENT} flex-1 focus-visible:z-10 ${pane === 'edit' ? 'rounded-r-none' : '-ml-px rounded-l-none'}`}>
                {pane === 'edit' ? 'Edit' : 'Preview'}
                {pane === 'preview' && error && <span className="text-red-700 dark:text-red-300">(error)</span>}
              </button>
            ))}
          </div>
        )}

        <div className={`grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-3 md:grid-rows-1 ${styling
          ? 'grid-rows-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_18rem] lg:grid-cols-[minmax(0,1fr)_21rem]'
          : `grid-rows-1 ${isEditorVisible ? 'md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]' : ''}`}`}>
          {/* Hidden with CSS only: unmounting Monaco would lose its undo history. */}
          <div
            ref={editorPanelRef}
            id={`${stepsId}-Code-panel`}
            role="tabpanel"
            aria-labelledby={`${stepsId}-Code-tab`}
            className={styling ? 'hidden' : `min-h-0 min-w-0 max-md:[grid-area:1/1] ${phonePane === 'edit' ? '' : 'max-md:invisible'} ${isEditorVisible ? '' : 'md:hidden'}`}
          >
            <div className="tool-panel flex h-full min-w-0 flex-col overflow-hidden">
              <div className="tool-toolbar shrink-0 rounded-t-[inherit]" role="group" aria-label="Diagram source">
                <SampleDiagrams onSelectSample={loadSample} />
                <LoadCode onLoad={loadCode} />
                <button type="button" className="tool-secondary" disabled={!code} onClick={() => replaceCode('', 'Code cleared')}>Clear</button>
                <button type="button" className="tool-secondary ml-auto !px-2 max-md:hidden" aria-label="Hide editor" title="Hide editor" onClick={toggleEditorVisibility}>
                  <EyeOffIcon />
                </button>
              </div>

              <div className="min-h-0 flex-1" onPasteCapture={handlePaste}>
                <ResilientMonacoEditor
                  label="Mermaid code"
                  language="mermaid"
                  theme={monacoTheme}
                  value={code}
                  onChange={handleTyping}
                  beforeMount={handleEditorWillMount}
                  onEditorMount={handleEditorMount}
                  options={{
                    minimap: { enabled: false },
                    lineNumbers: 'on',
                    wordWrap: 'on',
                    scrollBeyondLastLine: false,
                    fontSize: 14,
                    automaticLayout: true,
                    tabSize: 2,
                    renderLineHighlight: 'line',
                    overviewRulerLanes: 0,
                    hideCursorInOverviewRuler: true,
                    scrollbar: {
                      verticalScrollbarSize: 8,
                      horizontalScrollbarSize: 8,
                    },
                    padding: { top: 8 },
                  }}
                />
              </div>
            </div>
          </div>

          <div className={`min-h-0 min-w-0 ${styling ? '' : `max-md:[grid-area:1/1] ${phonePane === 'preview' ? '' : 'max-md:invisible'}`}`}>
            <div className="tool-panel flex h-full min-w-0 flex-col overflow-hidden">
              <DiagramCanvas
                paperRef={svgContainerRef}
                size={size}
                background={diagramBgColor}
                busy={isRendering}
                outdated={!!error}
                viewKey={viewKey}
                onPress={handleCanvasPress}
                isItem={styling && !behind ? event => !!itemUnder(event) : undefined}
                banner={error && (
                  <div role="status" className="min-h-0 overflow-auto rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 shadow-sm dark:border-red-900 dark:bg-red-950 dark:text-red-200">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <p className="min-w-0 flex-1 basis-60 break-words font-medium">{error.message}</p>
                      {error.place && <button type="button" className="tool-secondary" onClick={() => goTo(error.place!)}>Go to line {error.place.line}</button>}
                      {error.reload && <button type="button" className="tool-secondary" onClick={() => window.location.reload()}>Reload page</button>}
                    </div>
                    {error.details && (
                      <details className="mt-1">
                        <summary className="w-fit cursor-pointer">Details{size && ' (below is the last version that worked)'}</summary>
                        <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs">{error.details}</pre>
                      </details>
                    )}
                  </div>
                )}
              >
                {!hasCode && (
                  <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 overflow-auto p-4 text-center">
                    <div>
                      <h2 className="font-semibold">Start with a sample, or write your own code</h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">The diagram appears here as you type.</p>
                    </div>
                    <div className="flex max-w-lg flex-wrap justify-center gap-2">
                      {SAMPLE_DIAGRAMS.slice(0, 5).map(sample => (
                        <button key={sample.name} type="button" className="tool-secondary" onClick={() => loadSample(sample.code)}>{sample.name}</button>
                      ))}
                      <LoadCode onLoad={loadCode} />
                    </div>
                  </div>
                )}
                {isRendering && !size && !error && <p className="absolute left-3 top-3 text-sm text-slate-600 dark:text-slate-300">Rendering diagram…</p>}
                {/* Only a slow diagram gets to see this. */}
                {size && !error && (
                  <p aria-hidden="true" className={`pointer-events-none absolute right-3 top-3 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 transition-opacity dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 ${isRendering ? 'opacity-100 delay-700' : 'opacity-0'}`}>
                    {styling && behind ? 'Updating… Styling is paused until the new diagram is ready.' : 'Updating…'}
                  </p>
                )}
              </DiagramCanvas>
              <p className={`${STATUS} ${layout || styleReason ? '' : 'max-md:hidden'}`}>
                {layout && (
                  <span>
                    <strong>{layout.name}</strong>
                    {layout.name === 'Native Mermaid' && ` · ${layout.reason}`}
                    {layout.name === 'Native Mermaid' && /^\s*%%\s+@/m.test(code) && ' Custom annotations are treated as comments.'}
                  </span>
                )}
                {styleReason ? <span>Style is unavailable: {styleReason}</span> : (
                  <>
                    <span className="[@media(pointer:coarse)]:hidden">Drag to move, Ctrl/⌘ + scroll to zoom</span>
                    <span className="[@media(pointer:fine)]:hidden">Pinch to zoom</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div
            id={`${stepsId}-Style-panel`}
            role="tabpanel"
            aria-labelledby={`${stepsId}-Style-tab`}
            className={styling ? 'flex min-h-0 min-w-0 flex-col max-md:max-h-[42dvh]' : 'hidden'}
          >
            {styling && (
              <div className="tool-panel flex min-h-0 min-w-0 flex-auto flex-col overflow-hidden">
                <StylePanel
                  disabled={behind}
                  items={styleItems}
                  list={styleList}
                  onListChange={setStyleList}
                  selection={{ type: selection.type, ids: selectedIds }}
                  values={values}
                  onSelect={(item, additive) => choose(select(selection, item, additive))}
                  onSelectAll={type => choose({ type, ids: styleItems[type].map(item => item.id) })}
                  onClear={clearSelection}
                  onStyleChange={applyToSelected}
                  gradientNodes={gradient}
                  onGradientChange={(property, stops) => commit({
                    nodeGradients: [
                      ...nodeGradients.filter(g => g.property !== property || !selectedIds.includes(g.nodeId)),
                      ...selectedIds.map(nodeId => ({ nodeId, property, stops })),
                    ],
                  }, `gradient:${selectedIds}:${property}`)}
                  hasOverrides={selectedOverrides}
                  onRemoveOverrides={() => commit(selection.type === 'node'
                    ? { nodeGradients: nodeGradients.filter(g => !selectedIds.includes(g.nodeId)) }
                    : { edgeGradients: edgeGradients.filter(g => !selectedIds.includes(String(g.edgeIndex))) })}
                  onResetAllStyles={handleResetAllStyles}
                  edgeLabel={selection.type === 'edge' && selectedIds.length === 1 ? edges[Number(selectedIds[0])]?.label : undefined}
                  onLabelChange={label => handleEdgeLabelChange(Number(selectedIds[0]), label)}
                  onUndo={history.past.length ? () => travel(undo) : undefined}
                  onRedo={history.future.length ? () => travel(redo) : undefined}
                />
              </div>
            )}
          </div>
        </div>
      </div>
      <ToastNotification toast={toast} onClose={clearToast} action={toastUndoes ? { label: 'Undo', onClick: () => travel(undo) } : undefined} />
    </section>
  );
};

export default MermaidEditor;
