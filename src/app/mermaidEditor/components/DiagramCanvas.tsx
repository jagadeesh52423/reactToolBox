'use client';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { CANVAS_PADDING, clampScale, roomForBar, scaleFor, scrollAfterZoom, wheelFactor, type Size, type Zoom } from '../utils/zoom';

interface DiagramCanvasProps {
  /** Where the editor puts the SVG. */
  paperRef: RefObject<HTMLDivElement | null>;
  /** The diagram's own size; null while there is none. */
  size: Size | null;
  background: string;
  busy: boolean;
  /** The diagram is older than the code. */
  outdated: boolean;
  /** Changes when another diagram is loaded, which returns to the opening view. */
  viewKey: number;
  /** Called for a press without movement. */
  onPress?: (event: MouseEvent) => void;
  isItem?: (event: MouseEvent) => boolean;
  /** Lies over the top of the canvas. */
  banner: ReactNode;
  children: ReactNode;
}

const STEP = 1.25;
const DRAG_THRESHOLD = 4;
const BUTTON = 'inline-flex touch-manipulation h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm font-medium text-slate-700 transition-colors enabled:hover:bg-slate-100 disabled:opacity-50 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:min-w-10 dark:text-slate-200 dark:enabled:hover:bg-slate-800';

export default function DiagramCanvas({ paperRef, size, background, busy, outdated, viewKey, onPress, isItem, banner, children }: DiagramCanvasProps) {
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const bannerBox = useRef<HTMLDivElement>(null);
  const [bannerHeight, setBannerHeight] = useState(0);
  const zoomBar = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<Size>({ width: 0, height: 0 });
  const [canvas, setCanvas] = useState<Size>({ width: 0, height: 0 });
  const [zoom, setZoom] = useState<Zoom>('auto');
  const [shownKey, setShownKey] = useState(viewKey);
  if (shownKey !== viewKey) {
    setShownKey(viewKey);
    setZoom('auto');
  }
  const scale = size ? scaleFor(zoom, size, canvas, bar) : 1;
  const barRoomAt = (at: number) => size ? roomForBar(at, size, canvas, bar) : 0;
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);

  const hasDiagram = !!size;
  useLayoutEffect(() => {
    const element = frame.current!;
    const corner = zoomBar.current;
    const measure = () => {
      setCanvas({ width: scroller.current!.clientWidth, height: element.clientHeight });
      setBannerHeight(bannerBox.current!.offsetHeight);
      if (corner) setBar({ width: corner.offsetLeft + corner.offsetWidth, height: element.clientHeight - corner.offsetTop });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(bannerBox.current!);
    if (corner) observer.observe(corner);
    return () => observer.disconnect();
  }, [hasDiagram]);

  // Room to scroll the diagram out from under the banner. Scrolling by the same amount keeps it from jumping.
  const room = size && bannerHeight ? bannerHeight + CANVAS_PADDING : 0;
  const spacer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = scroller.current!;
    // Read before the height changes: a shorter canvas can cut the scroll position.
    const top = element.scrollTop + room - spacer.current!.offsetHeight;
    spacer.current!.style.height = `${room}px`;
    element.scrollTop = top;
  }, [room]);

  // Browsers keep whole pixels of a scroll position, and the lost parts add up over the many steps of a pinch.
  const exact = useRef({ left: 0, top: 0 });
  const scrollPosition = (element: HTMLElement, side: 'left' | 'top') => {
    const shown = side === 'left' ? element.scrollLeft : element.scrollTop;
    return Math.abs(exact.current[side] - shown) < 1 ? exact.current[side] : shown;
  };

  /** Zooms around a point of the screen; around the middle without one. The point may have moved by `pan` since the last step. */
  const zoomTo = (target: number, clientX?: number, clientY?: number, pan = { x: 0, y: 0 }) => {
    const element = scroller.current;
    if (!element || !size) return;
    const within = (value: number, max: number) => Math.min(max, Math.max(0, value));
    const to = clampScale(target);
    const box = element.getBoundingClientRect();
    const left = scrollAfterZoom({
      scroll: within(scrollPosition(element, 'left') - pan.x, element.scrollWidth - element.clientWidth), pointer: clientX === undefined ? element.clientWidth / 2 : clientX - box.left,
      canvas: element.clientWidth, diagram: size.width, from: scale, to,
    });
    const top = scrollAfterZoom({
      scroll: within(scrollPosition(element, 'top') - pan.y, element.scrollHeight - element.clientHeight) - room, pointer: clientY === undefined ? element.clientHeight / 2 : clientY - box.top,
      canvas: element.clientHeight, diagram: size.height, from: scale, to, roomAt: barRoomAt,
    });
    // The new size must be in the page before the scroll position can follow it.
    flushSync(() => setZoom(to));
    exact.current = { left, top: top + room };
    element.scrollTo({ ...exact.current, behavior: 'instant' });
  };
  const latest = useRef({ zoomTo, scale });
  useLayoutEffect(() => { latest.current = { zoomTo, scale }; });

  // React's wheel and touch listeners are passive, so they cannot stop the page from zooming.
  useEffect(() => {
    const element = scroller.current!;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      latest.current.zoomTo(latest.current.scale * wheelFactor(event.deltaY, event.deltaMode), event.clientX, event.clientY);
    };

    let pinch: { distance: number; scale: number; x: number; y: number } | null = null;
    const fingers = ({ touches: [a, b] }: TouchEvent) => ({
      distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    });
    const touch = (event: TouchEvent) => {
      if (event.touches.length !== 2) {
        pinch = null;
        return;
      }
      event.preventDefault();
      const now = fingers(event);
      if (pinch) {
        // Two fingers also carry the diagram along.
        latest.current.zoomTo(pinch.scale * now.distance / pinch.distance, now.x, now.y, { x: now.x - pinch.x, y: now.y - pinch.y });
        pinch = { ...pinch, x: now.x, y: now.y };
      } else {
        pinch = { ...now, scale: latest.current.scale };
      }
    };

    // Safari on a Mac reports a trackpad pinch with these events instead of Ctrl+wheel.
    let gestureScale = 1;
    const gesture = (event: Event) => {
      if (pinch) return;
      event.preventDefault();
      const { scale: factor, clientX, clientY } = event as Event & { scale: number; clientX: number; clientY: number };
      if (event.type === 'gesturestart') gestureScale = latest.current.scale;
      else latest.current.zoomTo(gestureScale * factor, clientX, clientY);
    };

    const active = { passive: false };
    element.addEventListener('wheel', wheel, active);
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) element.addEventListener(type, touch, active);
    for (const type of ['gesturestart', 'gesturechange']) element.addEventListener(type, gesture, active);
    return () => {
      element.removeEventListener('wheel', wheel);
      for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) element.removeEventListener(type, touch);
      for (const type of ['gesturestart', 'gesturechange']) element.removeEventListener(type, gesture);
    };
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    const box = element.getBoundingClientRect();
    // Touch scrolls natively, and a press on a scrollbar is not a drag.
    const onScrollbar = event.clientX > box.left + element.clientWidth || event.clientY > box.top + element.clientHeight;
    drag.current = event.button !== 0 || event.pointerType === 'touch' || onScrollbar ? null
      : { x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop, moved: false };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    const start = drag.current;
    if (!start || !event.buttons) {
      const pannable = element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight;
      element.style.cursor = isItem?.(event) ? 'pointer' : pannable ? 'grab' : '';
      return;
    }
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (!start.moved) {
      if (Math.hypot(x, y) < DRAG_THRESHOLD) return;
      start.moved = true;
      element.setPointerCapture(event.pointerId);
      element.style.cursor = 'grabbing';
    }
    element.scrollTo({ left: start.left - x, top: start.top - y, behavior: 'instant' });
  };

  const handleKeys = (event: KeyboardEvent) => {
    if (!size || event.ctrlKey || event.metaKey || event.altKey) return;
    const actions: Record<string, () => void> = {
      '+': () => zoomTo(scale * STEP),
      '=': () => zoomTo(scale * STEP),
      '-': () => zoomTo(scale / STEP),
      '0': () => setZoom('fit'),
      '1': () => zoomTo(1),
    };
    if (!Object.hasOwn(actions, event.key)) return;
    event.preventDefault();
    actions[event.key]();
  };

  return (
    <div ref={frame} className="relative min-h-0 flex-1 overflow-hidden">
      <div
        ref={scroller}
        role="region"
        aria-label="Diagram canvas"
        aria-busy={busy}
        aria-keyshortcuts="+ - 0 1"
        tabIndex={0}
        onKeyDown={handleKeys}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onClick={event => {
          const panned = drag.current?.moved;
          drag.current = null;
          if (!panned) onPress?.(event);
        }}
        onDragStart={event => event.preventDefault()}
        className="absolute inset-0 select-none overflow-auto [overflow-anchor:none] [scrollbar-gutter:stable] bg-slate-100 focus-visible:-outline-offset-2 dark:bg-slate-800/60"
      >
        <div ref={spacer} />
        <div className={size ? 'flex min-h-full w-max min-w-full' : 'hidden'} style={{ padding: CANVAS_PADDING, paddingBottom: CANVAS_PADDING + barRoomAt(scale) }}>
          <div
            ref={paperRef}
            className={`m-auto shrink-0 shadow-sm ring-1 ring-slate-900/10 transition-opacity dark:ring-white/15 [&>div>svg]:block [&>div>svg]:!h-auto [&>div>svg]:!w-full [&>div>svg]:!max-w-none ${outdated ? 'opacity-40' : ''}`}
            style={size ? { width: size.width * scale, height: size.height * scale, backgroundColor: background } : undefined}
          />
        </div>
      </div>
      <div ref={bannerBox} className="absolute inset-x-3 top-3 flex max-h-[70%] flex-col">{banner}</div>
      {children}
      {size && (
        <div ref={zoomBar} role="group" aria-label="Zoom" onKeyDown={handleKeys}
          className="absolute bottom-2 left-2 flex sm:bottom-3 sm:left-3 items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <button type="button" className={BUTTON} aria-label="Zoom out" title="Zoom out (−)" onClick={() => zoomTo(scale / STEP)}>−</button>
          <output aria-label="Zoom level" className="w-11 text-center max-sm:hidden text-xs tabular-nums text-slate-600 dark:text-slate-300">{Math.round(scale * 100)}%</output>
          <button type="button" className={BUTTON} aria-label="Zoom in" title="Zoom in (+)" onClick={() => zoomTo(scale * STEP)}>+</button>
          <span aria-hidden="true" className="mx-0.5 h-5 border-l border-slate-200 dark:border-slate-700" />
          <button type="button" className={BUTTON} title="Show the whole diagram (0)" onClick={() => setZoom('fit')}>Fit</button>
          <button type="button" className={BUTTON} aria-label="100%, actual size" title="Actual size (1)" onClick={() => zoomTo(1)}>100%</button>
        </div>
      )}
    </div>
  );
}
