/** Undo and redo over whole snapshots. The caller keeps the present one. */
export interface History<T> {
  past: T[];
  future: T[];
  /** What the last change was, so that its next steps join it. */
  tag: string;
  at: number;
}

const LIMIT = 100;

export const emptyHistory = <T>(): History<T> => ({ past: [], future: [], tag: '', at: 0 });

/** Records a change. Changes with the same tag within 500 ms undo together; one that changes nothing is left out. */
export function record<T>(history: History<T>, before: T, after: T, tag = '', now = 0): History<T> {
  if (JSON.stringify(before) === JSON.stringify(after)) return history;
  const joins = tag !== '' && tag === history.tag && now - history.at <= 500 && !history.future.length;
  return { past: joins ? history.past : [...history.past, before].slice(-LIMIT), future: [], tag, at: now };
}

export function undo<T>({ past, future }: History<T>, present: T): { history: History<T>; present: T } | null {
  if (!past.length) return null;
  return { present: past[past.length - 1], history: { past: past.slice(0, -1), future: [...future, present], tag: '', at: 0 } };
}

export function redo<T>({ past, future }: History<T>, present: T): { history: History<T>; present: T } | null {
  if (!future.length) return null;
  return { present: future[future.length - 1], history: { past: [...past, present], future: future.slice(0, -1), tag: '', at: 0 } };
}
