import { isContainer, sameNumber } from '../../../lib/exactJson';

export type DiffType = 'added' | 'removed' | 'changed' | 'unchanged';

export interface DiffResult {
  type: DiffType;
  leftValue?: unknown;
  rightValue?: unknown;
  children?: Record<string, DiffResult>;
  hasChanges: boolean;
}

export interface Difference {
  path: string;
  type: Exclude<DiffType, 'unchanged'>;
  leftValue?: unknown;
  rightValue?: unknown;
}

export function jsonPath(path: string, key: string): string {
  return /[.\[\]]|^$/.test(key)
    ? `${path}[${JSON.stringify(key)}]`
    : path ? `${path}.${key}` : key;
}

export function compareJson(left: unknown, right: unknown) {
  const differences: Difference[] = [];
  const stats = { additions: 0, deletions: 0, modifications: 0, unchanged: 0 };

  // JSON values cannot be undefined, so it represents a missing own property.
  function visit(a: unknown, b: unknown, path: string): DiffResult {
    const values = { leftValue: a, rightValue: b };
    if (isContainer(a) && isContainer(b)
        && Array.isArray(a) === Array.isArray(b)) {
      const children: Record<string, DiffResult> = Object.create(null);
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      const start = differences.length;
      for (const key of keys) {
        children[key] = visit(
          Object.hasOwn(a, key) ? Reflect.get(a, key) : undefined,
          Object.hasOwn(b, key) ? Reflect.get(b, key) : undefined,
          jsonPath(path, key),
        );
      }
      return { ...values, type: 'unchanged', children, hasChanges: differences.length !== start };
    }

    if (a === b || sameNumber(a, b)) {
      stats.unchanged++;
      return { ...values, type: 'unchanged', hasChanges: false };
    }

    const type = a === undefined ? 'added' : b === undefined ? 'removed' : 'changed';
    if (type === 'added') stats.additions++;
    else if (type === 'removed') stats.deletions++;
    else stats.modifications++;
    differences.push({ ...values, type, path: path || '$' });
    return { ...values, type, hasChanges: true };
  }

  const tree = visit(left, right, '');
  return { tree, differences, stats };
}
