export interface ReplaceOptions {
  caseSensitive: boolean;
  useRegex: boolean;
}

export type ReplaceResult = { text: string; count: number; unmatched: string[] } | { error: string };

// Pairs are applied in order. Without useRegex, both sides are taken exactly as typed.
export function replaceAll(
  input: string,
  pairs: { search: string; replace: string }[],
  { caseSensitive, useRegex }: ReplaceOptions
): ReplaceResult {
  let text = input;
  let count = 0;
  const unmatched: string[] = [];
  for (const { search, replace } of pairs) {
    let pattern: RegExp;
    try {
      const flags = caseSensitive ? 'g' : 'gi';
      // The u flag pairs letters such as ß and ẞ when case is ignored.
      pattern = useRegex ? new RegExp(search, flags) : new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), `${flags}u`);
    } catch (error) {
      return { error: `Invalid regex pattern "${search}": ${error instanceof Error ? error.message : 'Unknown error'}` };
    }
    const matches = text.match(pattern)?.length ?? 0;
    count += matches;
    if (!matches) unmatched.push(search);
    // A function keeps $1 and $& in a plain replacement as they are.
    text = useRegex ? text.replace(pattern, replace) : text.replace(pattern, () => replace);
  }
  return { text, count, unmatched };
}

// A guess, used only to point at the "Regular expression" checkbox when a plain search found nothing.
export function looksLikeRegex(search: string): boolean {
  if (!/\\[bBdDsSwWnrt.?*+()[\]{}|^$]|\[.+\]|\(.*\)|\{\d+(,\d*)?\}|\.[*+?]|[\]+*]\??$|^\^|[^\\]\$$|\|/.test(search)) return false;
  try {
    new RegExp(search);
    return true;
  } catch {
    return false;
  }
}
