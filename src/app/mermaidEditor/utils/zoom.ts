export interface Size { width: number; height: number }
/** 'auto' is the opening view: the whole diagram, unless that would be too small to read. */
export type Zoom = 'auto' | 'fit' | number;

export const CANVAS_PADDING = 16;
const MIN = 0.02;
const MAX = 4;
const READABLE = 0.4;

export const clampScale = (scale: number) => Math.min(MAX, Math.max(MIN, scale));

/** The height to keep free at the bottom, so that the zoom bar in the left corner covers nothing of a diagram at this scale. */
export function roomForBar(scale: number, diagram: Size, canvas: Size, bar: Size) {
  const beside = (canvas.width - diagram.width * scale) / 2;
  const below = (canvas.height - diagram.height * scale) / 2;
  // Grows with the overlap, so that the diagram does not jump while zooming.
  return beside < bar.width ? Math.min(bar.height, Math.max(0, 2 * (bar.height + CANVAS_PADDING - below))) : 0;
}

/** The scale to draw at. Small diagrams are never enlarged to fill the canvas. */
export function scaleFor(zoom: Zoom, diagram: Size, canvas: Size, bar: Size = { width: 0, height: 0 }) {
  if (typeof zoom === 'number') return clampScale(zoom);
  const fitInto = (height: number) => Math.min(
    (canvas.width - 2 * CANVAS_PADDING) / diagram.width,
    (height - 2 * CANVAS_PADDING) / diagram.height,
    1,
  );
  const whole = fitInto(canvas.height);
  const fit = fitInto(canvas.height - roomForBar(whole, diagram, canvas, bar));
  // Also covers a canvas or a diagram without a size.
  if (!Number.isFinite(fit) || fit <= 0) return 1;
  // The bar's room alone must not make the opening view cut a diagram off.
  return zoom === 'auto' && whole < READABLE ? READABLE : clampScale(fit);
}

/** Along one axis: the scroll offset that keeps the same point of the diagram under the pointer. */
export function scrollAfterZoom({ scroll, pointer, canvas, diagram, from, to, roomAt = () => 0 }: {
  scroll: number;
  /** Distance from the canvas edge. */
  pointer: number;
  canvas: number;
  diagram: number;
  from: number;
  to: number;
  /** Space kept free at the end of the canvas. */
  roomAt?: (scale: number) => number;
}) {
  // A diagram smaller than the canvas is centred.
  const start = (scale: number) => Math.max(CANVAS_PADDING, (canvas - roomAt(scale) - diagram * scale) / 2);
  const point = (scroll + pointer - start(from)) / from;
  return Math.max(0, point * to + start(to) - pointer);
}

/** Zoom factor of a Ctrl+wheel step or a trackpad pinch. A mouse notch is capped, so it does not jump. */
export function wheelFactor(deltaY: number, deltaMode: number) {
  const pixels = deltaY * (deltaMode === 0 ? 1 : 16);
  return Math.exp(-Math.min(25, Math.max(-25, pixels)) / 100);
}

/** The diagram's own size, from its `<svg>` tag. */
export function svgSize(svg: string): Size {
  const [, width, height] = /<svg\b[^>]*?\sviewBox="[-\d.e]+[ ,]+[-\d.e]+[ ,]+([\d.e+-]+)[ ,]+([\d.e+-]+)"/.exec(svg) ?? [];
  return { width: Number(width) || 0, height: Number(height) || 0 };
}
