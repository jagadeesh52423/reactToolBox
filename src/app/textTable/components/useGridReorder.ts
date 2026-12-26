import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { ReorderAxis } from '../utils/reorderSheet';

type Move = (axis: ReorderAxis, index: number, delta: number, preventScroll: boolean) => void;
type Mark = 'source' | 'destination' | undefined;
type Point = { x: number; y: number };
type Drag = {
  axis: ReorderAxis;
  index: number;
  pointerId: number;
  handle: HTMLButtonElement;
  origin: Point;
  point: Point;
  moved: boolean;
  target: number | null;
  frame: number | null;
};

const SCROLL_EDGE = 28;
const SCROLL_STEP = 12;
const DRAG_THRESHOLD = 4;

function viewport(grid: HTMLDivElement, axis: ReorderAxis) {
  const bounds = grid.getBoundingClientRect();
  const left = bounds.left + grid.clientLeft;
  const top = bounds.top + grid.clientTop;
  const stickyRight = axis === 'column' ? grid.querySelector('[data-row-heading]')?.getBoundingClientRect().right : undefined;
  return { left: Math.max(left, stickyRight ?? left), top, right: left + grid.clientWidth, bottom: top + grid.clientHeight };
}

function isInside(point: Point, bounds: ReturnType<typeof viewport>) {
  return point.x >= bounds.left && point.x < bounds.right && point.y >= bounds.top && point.y < bounds.bottom;
}

function hitIndex(grid: HTMLDivElement, axis: ReorderAxis, point: Point) {
  if (!isInside(point, viewport(grid, axis))) return null;

  const vertical = axis === 'row';
  const coordinate = vertical ? point.y : point.x;
  const attribute = `data-reorder-${axis}`;
  for (const element of grid.querySelectorAll<HTMLElement>(`[${attribute}]`)) {
    const rect = element.getBoundingClientRect();
    const start = vertical ? rect.top : rect.left;
    const end = vertical ? rect.bottom : rect.right;
    if (coordinate >= start && coordinate < end) return Number(element.getAttribute(attribute));
  }
  return null;
}

function stopTracking(drag: Drag) {
  if (drag.frame !== null) cancelAnimationFrame(drag.frame);
  if (drag.handle.hasPointerCapture(drag.pointerId)) drag.handle.releasePointerCapture(drag.pointerId);
}

export default function useGridReorder(
  gridRef: RefObject<HTMLDivElement | null>,
  counts: Record<ReorderAxis, number>,
  onMove: Move,
) {
  const active = useRef<Drag | null>(null);
  const [indicator, setIndicator] = useState<{ axis: ReorderAxis; index: number; target: number | null } | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const cancel = useCallback(() => {
    const drag = active.current;
    if (!drag) return;
    active.current = null;
    stopTracking(drag);
    setIndicator(null);
  }, []);

  useEffect(() => {
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && active.current) {
        event.preventDefault();
        cancel();
      }
    };
    window.addEventListener('keydown', handleEscape);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('blur', cancel);
      const drag = active.current;
      active.current = null;
      if (drag) stopTracking(drag);
    };
  }, [cancel]);

  const markTarget = (drag: Drag, grid: HTMLDivElement) => {
    const target = hitIndex(grid, drag.axis, drag.point);
    if (target === drag.target) return;
    drag.target = target;
    setIndicator({ axis: drag.axis, index: drag.index, target });
  };

  const scrollAtEdge = () => {
    const grid = gridRef.current;
    const drag = active.current;
    if (!grid || !drag) return;

    const bounds = viewport(grid, drag.axis);
    if (isInside(drag.point, bounds)) {
      const vertical = drag.axis === 'row';
      const position = vertical ? drag.point.y : drag.point.x;
      const start = vertical ? bounds.top : bounds.left;
      const end = vertical ? bounds.bottom : bounds.right;
      const delta = position < start + SCROLL_EDGE ? -SCROLL_STEP : position > end - SCROLL_EDGE ? SCROLL_STEP : 0;
      if (delta) {
        const previous = vertical ? grid.scrollTop : grid.scrollLeft;
        if (vertical) grid.scrollTop += delta;
        else grid.scrollLeft += delta;
        if (previous !== (vertical ? grid.scrollTop : grid.scrollLeft)) markTarget(drag, grid);
      }
    }
    drag.frame = requestAnimationFrame(scrollAtEdge);
  };

  const move = (axis: ReorderAxis, from: number, to: number, preventScroll: boolean) => {
    if (to === from || to < 0 || to >= counts[axis]) return;

    onMove(axis, from, to - from, preventScroll);
    setAnnouncement(`${axis === 'row' ? 'Row' : 'Column'} ${from + 1} moved to position ${to + 1}.`);
  };

  const startDrag = (event: PointerEvent<HTMLButtonElement>, axis: ReorderAxis, index: number) => {
    if (!event.isPrimary || event.button !== 0 || active.current) return;

    event.preventDefault();
    const handle = event.currentTarget;
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    active.current = {
      axis, index, handle, pointerId: event.pointerId, origin: point, point,
      target: index, moved: false, frame: null,
    };
    setIndicator({ axis, index, target: index });
  };

  const updateDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = active.current;
    const grid = gridRef.current;
    if (!grid || !drag || drag.pointerId !== event.pointerId) return;

    drag.point = { x: event.clientX, y: event.clientY };
    if (!drag.moved) {
      const distance = drag.axis === 'row' ? drag.point.y - drag.origin.y : drag.point.x - drag.origin.x;
      if (Math.abs(distance) <= DRAG_THRESHOLD) return;
      drag.moved = true;
      drag.frame = requestAnimationFrame(scrollAtEdge);
    }
    markTarget(drag, grid);
  };

  const drop = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = active.current;
    const grid = gridRef.current;
    if (!grid || !drag || drag.pointerId !== event.pointerId) return;

    const target = drag.moved ? hitIndex(grid, drag.axis, { x: event.clientX, y: event.clientY }) : null;
    cancel();
    if (target !== null) move(drag.axis, drag.index, target, true);
  };

  const cancelPointer = (event: PointerEvent<HTMLButtonElement>) => {
    if (active.current?.pointerId === event.pointerId) cancel();
  };

  const moveByKeyboard = (event: KeyboardEvent<HTMLButtonElement>, axis: ReorderAxis, index: number) => {
    const previous = axis === 'row' ? 'ArrowUp' : 'ArrowLeft';
    const next = axis === 'row' ? 'ArrowDown' : 'ArrowRight';
    if (active.current || (event.key !== previous && event.key !== next)) return;

    event.preventDefault();
    move(axis, index, index + (event.key === previous ? -1 : 1), false);
  };

  const gripProps = (axis: ReorderAxis, index: number) => ({
    'data-reorder-grip': `${axis}-${index}`,
    'aria-label': `Drag ${axis} ${index + 1}`,
    'aria-keyshortcuts': axis === 'row' ? 'ArrowUp ArrowDown' : 'ArrowLeft ArrowRight',
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => startDrag(event, axis, index),
    onPointerMove: updateDrag,
    onPointerUp: drop,
    onPointerCancel: cancelPointer,
    onLostPointerCapture: cancelPointer,
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => moveByKeyboard(event, axis, index),
  });

  const mark = (axis: ReorderAxis, index: number): Mark => {
    if (indicator?.axis !== axis) return undefined;
    if (indicator.index === index) return 'source';
    if (indicator.target === index) return 'destination';
    return undefined;
  };

  return { gripProps, mark, announcement };
}
