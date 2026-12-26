// Maps Mermaid's rendered SVG to its nodes and edges, for click selection.
import { edgeElements } from './edgeElements';
import type { FlowEdge } from './flowGraph';

export interface Item { type: 'node' | 'edge'; id: string }
/** One kind at a time; an edge's id is its number. */
export interface Selection { type: Item['type']; ids: string[] }

export interface ItemElements {
  /** What a click lands on. */
  hit: Element[];
  shape?: SVGGraphicsElement;
  text?: Element;
}

export interface DiagramItems {
  node: Map<string, ItemElements>;
  edge: Map<string, ItemElements>;
}

/** Mermaid writes a node's group as `flowchart-<id>-<counter>`. */
export const nodeIdFromDomId = (domId: string) => /^flowchart-(.+)-\d+$/.exec(domId)?.[1] ?? null;

const SHAPE = 'rect, circle, ellipse, polygon, path';

export function diagramItems(svg: SVGSVGElement, edges: FlowEdge[]): DiagramItems {
  const node = new Map<string, ItemElements>();
  const edge = new Map<string, ItemElements>();

  svg.querySelectorAll('.node').forEach(element => {
    const id = nodeIdFromDomId(element.getAttribute('id') ?? '');
    if (id === null) return;
    node.set(id, {
      hit: [element],
      shape: element.querySelector<SVGGraphicsElement>(SHAPE) ?? undefined,
      text: element.querySelector('foreignObject span, text') ?? undefined,
    });
  });
  edgeElements(svg, edges).forEach((found, index) => {
    if (!found) return;
    edge.set(String(index), {
      hit: found.label ? [found.label] : [],
      shape: found.path,
      text: found.label?.querySelector('foreignObject span, text') ?? undefined,
    });
  });
  return { node, edge };
}

/** Screen distance from the point to the path, sampled finely enough for a click. */
function distance(path: SVGPathElement, x: number, y: number) {
  const matrix = path.getScreenCTM();
  if (!matrix) return Infinity;
  const length = path.getTotalLength();
  const steps = Math.max(1, Math.ceil(length * Math.hypot(matrix.a, matrix.b) / 4));
  let best = Infinity;
  for (let i = 0; i <= steps; i++) {
    const point = path.getPointAtLength(length * i / steps);
    best = Math.min(best, Math.hypot(
      matrix.a * point.x + matrix.c * point.y + matrix.e - x,
      matrix.b * point.x + matrix.d * point.y + matrix.f - y,
    ));
  }
  return best;
}

/** The node or edge under the pointer. Thin lines count within `tolerance` screen pixels. */
export function itemAt(items: DiagramItems, target: Node, x: number, y: number, tolerance = 10): Item | null {
  for (const type of ['node', 'edge'] as const) {
    for (const [id, { hit }] of items[type]) {
      if (hit.some(element => element.contains(target))) return { type, id };
    }
  }
  let nearest: Item | null = null;
  let best = tolerance;
  for (const [id, { shape }] of items.edge) {
    if (!shape) continue;
    const away = distance(shape as SVGPathElement, x, y);
    if (away <= best) {
      best = away;
      nearest = { type: 'edge', id };
    }
  }
  return nearest;
}

/** A plain click selects only the item; shift adds or removes it. Null is empty canvas. */
export function select(current: Selection, item: Item | null, additive: boolean): Selection {
  if (!item) return additive ? current : { type: current.type, ids: [] };
  if (!additive || item.type !== current.type) return { type: item.type, ids: [item.id] };
  const ids = current.ids.includes(item.id) ? current.ids.filter(id => id !== item.id) : [...current.ids, item.id];
  return { type: current.type, ids };
}

/** `rgb(…)` or hex to the `#rrggbb` a colour input needs; '' for anything else. */
export function toHex(color: string): string {
  const short = /^#([\da-f])([\da-f])([\da-f])$/i.exec(color);
  if (short) return `#${short.slice(1).map(c => c + c).join('')}`.toLowerCase();
  if (/^#[\da-f]{6}$/i.test(color)) return color.toLowerCase();
  const rgb = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(color);
  if (!rgb || rgb[4] === '0') return '';
  return `#${rgb.slice(1, 4).map(n => Number(n).toString(16).padStart(2, '0')).join('')}`;
}

export const colorsIn = (css: string) => (css.match(/rgba?\([^)]*\)|#[\da-f]{3,6}\b/gi) ?? []).map(toHex).filter(Boolean);

/** A paint as CSS: a hex colour, or a linear-gradient for anything painted with one. */
function paint(svg: SVGSVGElement, value: string) {
  const url = /url\(["']?#([^"')]+)/.exec(value);
  if (!url) return toHex(value);
  const stops = [...svg.querySelectorAll(`[id="${CSS.escape(url[1])}"] stop`)]
    .map(stop => toHex(getComputedStyle(stop).stopColor)).filter(Boolean);
  return stops.length > 1 ? `linear-gradient(to right, ${stops.join(', ')})` : stops[0] ?? '';
}

export type Property = 'fill' | 'stroke' | 'color' | 'stroke-width';

/** What the diagram shows now for one property of one item. */
export function currentValue(svg: SVGSVGElement, item: ItemElements, property: Property): string {
  if (property === 'color') {
    if (!item.text) return '';
    const style = getComputedStyle(item.text);
    if (item.text instanceof SVGElement) return paint(svg, style.fill);
    return style.backgroundImage.startsWith('linear-gradient')
      ? `linear-gradient(to right, ${colorsIn(style.backgroundImage).join(', ')})`
      : toHex(style.color);
  }
  if (!item.shape) return '';
  const style = getComputedStyle(item.shape);
  if (property === 'stroke-width') return String(parseFloat(style.strokeWidth) || 1);
  return paint(svg, property === 'fill' ? style.fill : style.stroke);
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ACCENT = '#2563eb';

/** Draws the selection on its own top layer, so the diagram's elements stay untouched. */
export function markSelection(svg: SVGSVGElement, items: DiagramItems, selection: Selection) {
  clearMarks(svg);
  const root = svg.getScreenCTM();
  if (!root) return;
  const layer = document.createElementNS(SVG_NS, 'g');
  layer.setAttribute('data-selection-mark', '');
  layer.style.pointerEvents = 'none';

  for (const id of selection.ids) {
    const shape = items[selection.type].get(id)?.shape;
    const matrix = shape?.getScreenCTM();
    if (!shape || !matrix) continue;
    const toRoot = root.inverse().multiply(matrix);
    const mark = document.createElementNS(SVG_NS, selection.type === 'edge' ? 'path' : 'rect');
    mark.setAttribute('transform', `matrix(${toRoot.a} ${toRoot.b} ${toRoot.c} ${toRoot.d} ${toRoot.e} ${toRoot.f})`);
    mark.style.setProperty('fill', 'none', 'important');
    mark.style.setProperty('stroke', ACCENT, 'important');
    // As thick on screen when zoomed out.
    mark.style.setProperty('vector-effect', 'non-scaling-stroke');
    if (selection.type === 'edge') {
      mark.setAttribute('d', shape.getAttribute('d') ?? '');
      mark.style.setProperty('stroke-width', `${(parseFloat(getComputedStyle(shape).strokeWidth) || 1) + 10}px`, 'important');
      mark.style.setProperty('stroke-opacity', '0.35', 'important');
      mark.style.setProperty('stroke-linecap', 'round');
    } else {
      // Outside the node, so a changed border colour stays visible.
      const box = shape.getBBox();
      for (const [name, value] of Object.entries({ x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 12, rx: 6 })) {
        mark.setAttribute(name, String(value));
      }
      mark.style.setProperty('stroke-width', '2.5px', 'important');
      mark.style.setProperty('stroke-dasharray', '6 3', 'important');
    }
    layer.appendChild(mark);
  }
  svg.appendChild(layer);
}

export function clearMarks(svg: SVGSVGElement) {
  svg.querySelector('[data-selection-mark]')?.remove();
}
