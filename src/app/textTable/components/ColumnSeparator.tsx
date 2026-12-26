import { useRef, type PointerEvent } from 'react';
import { MAX_WIDTH, MIN_WIDTH, columnWidth } from '../utils/columnWidths';

type Props = {
  column: number;
  width: number;
  onResize: (width: number) => void;
};

export default function ColumnSeparator({ column, width, onResize }: Props) {
  const drag = useRef<{ id: number; x: number; width: number } | null>(null);

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, width };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const origin = drag.current;
    if (!origin || origin.id !== event.pointerId) return;
    // Use the original pointer position, even when the moving edge hits a bound.
    const next = columnWidth(origin.width + event.clientX - origin.x);
    if (next !== width) onResize(next);
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    if (event.type === 'pointerup') move(event);
    drag.current = null;
  }

  return (
    <div
      role="separator"
      aria-label={`Column ${column + 1} width`}
      aria-orientation="vertical"
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={MAX_WIDTH}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels`}
      tabIndex={0}
      title="Drag to resize or use Left and Right arrows. Hold Shift for larger steps."
      className="group relative flex w-6 shrink-0 cursor-col-resize touch-none select-none items-center justify-center self-stretch border-r-2 border-slate-300 text-slate-500 hover:border-blue-600 hover:bg-blue-100 hover:text-blue-700 focus-visible:border-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 active:bg-blue-100 dark:border-slate-600 dark:text-slate-300 dark:hover:border-blue-400 dark:hover:bg-blue-950 dark:hover:text-blue-300 dark:active:bg-blue-950"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onKeyDown={event => {
        if (drag.current) return;
        const step = event.shiftKey ? 40 : 8;
        switch (event.key) {
          case 'ArrowLeft': onResize(columnWidth(width - step)); break;
          case 'ArrowRight': onResize(columnWidth(width + step)); break;
          case 'Home': onResize(MIN_WIDTH); break;
          case 'End': onResize(MAX_WIDTH); break;
          default: return;
        }
        event.preventDefault();
      }}
    >
      <svg aria-hidden="true" className="size-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M8 1v14M4.5 5 1.5 8l3 3m7-6 3 3-3 3" />
      </svg>
      <span aria-hidden="true" className="pointer-events-none absolute right-full hidden whitespace-nowrap rounded bg-slate-800 px-2 py-1 text-xs font-normal tabular-nums text-white group-focus-visible:block group-active:block">
        {width} px
      </span>
    </div>
  );
}
