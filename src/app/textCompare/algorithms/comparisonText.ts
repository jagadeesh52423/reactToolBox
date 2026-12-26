import type { DiffOptions } from '../models/DiffModels';

export function normalizeComparisonText(text: string, options?: DiffOptions): string {
  const spaced = options?.ignoreWhitespace ? text.replace(/\s+/gu, '') : text;
  // Fold both sigma forms so case matching agrees across line and token boundaries.
  return options?.ignoreCase ? spaced.toLowerCase().replace(/ς/gu, 'σ') : spaced;
}
