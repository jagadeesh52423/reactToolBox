// Reads and writes the `style` and `linkStyle` lines of a flowchart.
type Keyword = 'style' | 'linkStyle';

function parseStyles(text: string) {
  const styles: Record<string, string> = {};
  // Pairs are separated by commas; `\,` is a comma inside a value.
  for (const pair of text.split(/(?<!\\),/)) {
    const [property, value] = pair.split(':').map(part => part.trim());
    if (property && value) styles[property] = value;
  }
  return styles;
}

// Quoted labels and comments can contain what looks like a style line, so they are matched first and dropped.
const STATEMENT = /^[ \t]*%%(?!\{).*|"[^"]*"|(?<=^|;)([ \t]*)(style|linkStyle)[ \t]+(\S+)[ \t]+(interpolate[ \t]+\w+[ \t]+)?([\w-]+[ \t]*:[^\r\n;]*);?/gm;

/** The style lines in the code, also those that share a line with other statements. */
function styleStatements(code: string) {
  return [...code.matchAll(STATEMENT)].filter(match => match[2]).map(({ index, 0: text, 1: indent, 2: keyword, 3: ids, 4: curve = '', 5: styles }) =>
    ({ start: index + indent.length, end: index + text.length, keyword, ids, curve, styles }));
}

/** Sets one property of a node (`style`) or of an edge, by its number (`linkStyle`). */
export function setStyle(code: string, keyword: Keyword, id: string, property: string, value: string) {
  const isEdge = keyword === 'linkStyle';
  const found = styleStatements(code).filter(statement => statement.keyword === keyword);
  // The last one wins. `linkStyle 0,1` styles several edges.
  const current = found.findLast(({ ids }) => ids === id || (isEdge && ids.split(',').includes(id)));
  // A linkStyle replaces what an earlier or a default one set, so the new line repeats that.
  const styles = parseStyles((current ?? (isEdge ? found.findLast(({ ids }) => ids === 'default') : undefined))?.styles ?? '');
  // Mermaid writes classDef styles as !important, so a plain style would not show on a node with a class.
  const important = !isEdge && /(?:^|;)[ \t]*classDef\s/m.test(code);
  styles[property] = important ? `${value} !important` : value;
  // Mermaid fills the area under an arrow without this.
  if (isEdge) styles.fill ??= 'none';
  const curve = current?.ids === id ? current.curve : '';
  const line = `${keyword} ${id} ${curve}${Object.entries(styles).map(pair => pair.join(':')).join(',')}`;

  if (current?.ids === id) {
    // Mermaid misreads a hex colour before a semicolon, so a changed style gets a line of its own, and the next line may not end in one.
    const before = code.slice(0, current.start).replace(/;[ \t]*$/, ';\n');
    const after = code.slice(current.end).replace(/^[ \t]+/, '').replace(/^(.*:#\w+);(?=[ \t]*(?:\r?\n|$))/, '$1');
    return before + line + (after && !/^\r?\n/.test(after) ? '\n' : '') + after;
  }
  // Mermaid refuses a linkStyle above its edge, so the line only joins styles that end the code.
  const last = found.at(-1);
  const rest = last && removeStatements(code.slice(last.end), () => true).replace(/^[ \t]*%%(?!\{).*/gm, '').trim();
  if (!last || rest) return `${code}\n\n${line}`;
  const lineEnd = code.indexOf('\n', last.end);
  return lineEnd < 0 ? `${code}\n${line}` : `${code.slice(0, lineEnd)}\n${line}${code.slice(lineEnd)}`;
}

function removeStatements(code: string, isRemoved: (statement: { keyword: string; ids: string }) => boolean) {
  let kept = '';
  let from = 0;
  for (const statement of styleStatements(code).filter(isRemoved)) {
    kept += `${code.slice(from, statement.start)}\0`;
    from = statement.end;
  }
  // A line left empty goes too.
  return (kept + code.slice(from)).replace(/^[ \t\0]*\0[ \t\0]*(?:\r?\n|$)/gm, '').replace(/\0[ \t]*/g, '');
}

/** Removes the styles of these nodes or edges. */
export function removeStyles(code: string, keyword: Keyword, ids: string[]) {
  const removed = new Set(ids);
  const kept = removeStatements(code, statement => statement.keyword === keyword
    && (keyword === 'linkStyle' ? statement.ids.split(',') : [statement.ids]).every(id => removed.has(id)));
  return kept === code ? code : kept.replace(/\n{3,}/g, '\n\n').trimEnd();
}

const withoutStyles = (code: string) =>
  removeStatements(code, () => true).split(/[;\n]/).map(line => line.trim()).filter(Boolean).join('\n');

/** Whether both have the same nodes and edges, in the same order: they differ in style lines at most. */
export const sameDiagram = (a: string, b: string) => a === b || withoutStyles(a) === withoutStyles(b);
