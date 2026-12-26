import type { FlowEdge } from './flowGraph';

const ELK_PATHS = '.edges.edgePath > path';

/** Each edge's path and label in a Mermaid flowchart SVG, by edge number. DOM order differs inside subgraphs. */
export function edgeElements(svg: SVGSVGElement, edges: FlowEdge[]) {
  // The ELK renderer gives paths no ids, but draws them in order, each followed by its label.
  const elk = svg.querySelectorAll<SVGPathElement>(ELK_PATHS);
  if (elk.length) return edges.map((_, i) => elk[i] && { path: elk[i], label: elk[i].nextElementSibling as SVGGraphicsElement });

  const found = new Map<string, { path: SVGPathElement; label?: SVGGraphicsElement }>();
  svg.querySelectorAll('.edgePaths').forEach(group => {
    // Mermaid adds one label per path, in the same order, beside each group of paths.
    const labels = group.parentElement!.querySelectorAll<SVGGraphicsElement>(':scope > .edgeLabels > .edgeLabel');
    group.querySelectorAll<SVGPathElement>(':scope > path').forEach((path, i) => found.set(path.id, { path, label: labels[i] }));
  });
  const seen = new Map<string, number>();
  return edges.map(({ from, to }) => {
    const id = `L-${from}-${to}`;
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    return found.get(`${id}-${n}`);
  });
}

/** Mermaid's ELK renderer ignores the line colours and widths of linkStyle. */
export function styleElkEdges(svg: SVGSVGElement, edges: FlowEdge[]) {
  const paths = svg.querySelectorAll<SVGPathElement>(ELK_PATHS);
  edges.forEach(({ style }, i) => style?.forEach(pair => {
    const [property, value] = pair.split(':').map(part => part.trim());
    if (property.startsWith('stroke')) paths[i]?.style.setProperty(property, value);
  }));
}
