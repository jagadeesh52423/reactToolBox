import { renderArchitecture } from './architecture';
import { renderDocumentation } from './documentation';
import { directives } from './documentSvg';
import type { FlowDatabase } from './flowDatabase';
import { automaticSwimlanes } from './swimlanes';

export type Layout =
  | { name: 'Architecture' | 'Swimlanes' | 'Sequence' | 'State' | 'Schema'; svg: string }
  | { name: 'Native Mermaid'; reason: string; svg?: never };

function native(reason: string): Layout {
  return { name: 'Native Mermaid', reason };
}

// Read Mermaid's mutable database inside the editor's serialized render queue.
export async function chooseDocumentLayout(
  source: string, autoLayout: boolean, parse: (source: string) => Promise<unknown>,
): Promise<Layout> {
  if (!autoLayout) return native('Selected manually.');
  const header = source.split(/\r?\n/).map(line => line.trim()).find(line => line && !line.startsWith('%%'));
  if (/^\s*%%\{/m.test(source) || header === '---') return native('Mermaid handles embedded configuration.');
  const flow = header?.match(/^(?:flowchart|graph)\s+(LR|TB|TD)\b/i);
  if (!flow) {
    if (header === 'sequenceDiagram' && /^\s*(?:loop|alt|opt|par|critical|break)\b/im.test(source)) {
      return native('Mermaid preserves sequence control blocks and branches.');
    }
    const svg = renderDocumentation(source);
    switch (header) {
      case 'sequenceDiagram':
        return svg ? { name: 'Sequence', svg } : native('Sequence layout needs explicit participants and simple messages between them.');
      case 'stateDiagram-v2':
        return svg ? { name: 'State', svg } : native('State layout supports a single starting state with direct branches.');
      case 'erDiagram':
        return svg ? { name: 'Schema', svg } : native('Schema layout supports simple tables and at most one unambiguous one-to-many link.');
      default:
        return native('No custom layout for this diagram type or direction.');
    }
  }
  const horizontal = flow[1].toUpperCase() === 'LR';
  if (!/^\s*subgraph\b/im.test(source)) return native('Custom flow layouts need subgraphs.');
  if (/(?:^|;)\s*(?:linkStyle|classDef|class|click|accTitle|accDescr)\b/im.test(source) || source.includes(':::')) {
    return native('Mermaid preserves custom styles, interactions and accessibility metadata.');
  }

  try {
    const db = await parse(source) as FlowDatabase;
    const groups = db.getSubGraphs();
    const edges = db.getEdges();
    if (edges.some(e => e.type !== 'arrow_point' || (e.stroke && !['normal', 'dotted'].includes(e.stroke)))) {
      return native('Custom layouts support single-headed solid or dotted arrows.');
    }
    if (edges.some(e => e.text && /<br\s*\/?>|\n/i.test(e.text))) {
      return native('Mermaid preserves multiline edge labels.');
    }
    if (horizontal) {
      if (groups.length !== 1) return native('Architecture needs exactly one service group.');
      const inside = new Set(groups[0].nodes);
      if (edges.some(e => inside.has(e.start))) return native('Mermaid keeps connections from individual service components.');
      const targets = edges.filter(e => inside.has(e.end)).map(e => e.end);
      if (new Set(targets).size !== targets.length) return native('Multiple clients share a destination.');
      const svg = renderArchitecture(db);
      return svg ? { name: 'Architecture', svg } : native('Architecture needs separate client chains ending at service cards and simple dependencies.');
    }
    const routes = new Set(edges.map(edge => JSON.stringify([edge.start, edge.end])));
    if (routes.size !== edges.length) return native('Parallel arrows would overlap in swimlanes.');
    const svg = automaticSwimlanes(db, directives(source, 'footer'));
    return svg ? { name: 'Swimlanes', svg } : native('Swimlanes need two or more flat groups, supported shapes and no cycles.');
  } catch {
    // A failed layout probe must never prevent Mermaid from rendering or reporting syntax errors.
    return native('The custom layout could not interpret this flowchart.');
  }
}
