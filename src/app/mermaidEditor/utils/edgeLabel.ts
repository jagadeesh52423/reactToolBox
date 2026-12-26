import type { FlowGraph } from './flowGraph';

// `-- text -->`, `== text ==>`, `-. text .->`, or a bare arrow with an optional `|text|`.
const LINK = /([<xo])?(?:--|==|-\.)(?![->=.ox])(?:"[^"]*"|[^"])*?(\.+-+[>xo]?|-{2,}[-xo>]|={2,}[=xo>])|[<xo]?(?:-{2,}[-xo>]|={2,}[=xo>]|-\.+-[xo>]?|~~~+)(?:[ \t]*\|(?:"[^"]*"|[^|]*)\|)?/g;

// Written as it is; any other label is quoted.
const PLAIN = /^[\w .,:!?'+*/=-]*$/;

function candidates(code: string, label: string) {
  const text = PLAIN.test(label) ? label : `"${label.replaceAll('"', '#quot;').replaceAll('|', '#124;')}"`;
  const found: string[] = [];
  // Overlapping matches: an arrow-like run inside a node label must not hide the real one.
  for (let from = 0; from < code.length;) {
    LINK.lastIndex = from;
    const match = LINK.exec(code);
    if (!match) break;
    const [whole, tail = '', closer] = match;
    const arrow = closer ? tail + (closer.startsWith('.') ? '-' : '') + closer : whole.replace(/[ \t]*\|[^]*$/, '');
    found.push(code.slice(0, match.index) + arrow + (label ? `|${text}|` : '') + code.slice(match.index + whole.length));
    from = match.index + 1;
  }
  return found;
}

/**
 * Relabel edge `index`, touching only its arrow. Every rewrite is re-read by Mermaid and accepted only if
 * nothing but that arrow's label changed. Returns null when no rewrite passes.
 */
export async function relabelEdge(
  code: string,
  index: number,
  newLabel: string,
  parse: (source: string) => Promise<FlowGraph | null>,
): Promise<string | null> {
  const label = newLabel.trim();
  const before = await parse(code);
  if (!before?.edges[index]) return null;
  if (before.edges[index].label === label.replace(/<br\s*\/?>/gi, '\n')) return code;
  const shape = (graph: FlowGraph) => JSON.stringify({ ...graph, edges: graph.edges.map(e => ({ ...e, label: '' })) });
  // Each try is a full parse, so start at the arrow most likely to be this edge.
  const found = candidates(code, label);
  const guess = index / before.edges.length * found.length;
  const order = found.map((_, i) => i).sort((a, b) => Math.abs(a - guess) - Math.abs(b - guess));
  for (const next of order.map(i => found[i])) {
    const after = await parse(next).catch(() => null);
    if (!after || shape(after) !== shape(before)) continue;
    // `A & B --> C` is one arrow for several edges, so their labels change together.
    const changed = after.edges.filter((e, i) => e.label !== before.edges[i].label);
    const now = after.edges[index].label;
    // An arrow inside the old label is text: `"x --> y"` must not become `"x -->|new| y"`.
    if (PLAIN.test(label) && now !== label) continue;
    if (changed.includes(after.edges[index]) && changed.every(e => e.label === now) && !now === !label) return next;
  }
  return null;
}
