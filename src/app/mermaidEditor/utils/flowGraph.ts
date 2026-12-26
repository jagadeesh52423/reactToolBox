// The Nodes and Edges lists, read from Mermaid's own parser.
import type MermaidAPI from 'mermaid';
import { lines, type FlowDatabase } from './flowDatabase';

export interface FlowNode {
  id: string;
  label: string;
  /** Mermaid's vertex type, so that a relabel which changes a shape is rejected. */
  shape?: string;
}

export interface FlowEdge {
  from: string;
  to: string;
  label: string;
  stroke?: string;
  /** Its linkStyle, as `property:value` pairs. */
  style?: string[];
  type: string;
}

export interface FlowGraph {
  nodes: FlowNode[];
  edges: FlowEdge[];
  subgraphs: { id: string; label: string; nodeIds: string[] }[];
}

function plainText(text: string, type?: string) {
  const source = type === 'markdown' ? text.replace(/\*\*|__|`|(?<!\w)[*_](?=\S)|(?<=\S)[*_](?!\w)/g, '') : text;
  return lines(source.replace(/<\/?(?:i|em|u|s|b|strong|code|sup|sub|span|font|small|big)(?:\s[^<>]*)?>/gi, '')).join('\n');
}

function toFlowGraph(database: unknown): FlowGraph {
  const db = database as FlowDatabase;
  const vertices = db.getVertices();
  const groups = db.getSubGraphs();
  // Mermaid renders an empty subgraph as a plain step.
  const subgraphs = groups.filter(g => g.nodes.length);
  const empty = groups.filter(g => !g.nodes.length);
  const groupIds = new Set(groups.map(g => g.id));
  const nodes: FlowNode[] = Object.values(vertices).filter(v => !groupIds.has(v.id)).map(v => ({
    id: v.id,
    label: plainText(v.text || v.id, v.labelType),
    shape: v.type,
  }));
  for (const group of empty) nodes.push({ id: group.id, label: plainText(group.title || group.id) });
  return {
    nodes,
    edges: db.getEdges().map(e => ({
      from: e.start,
      to: e.end,
      label: plainText(e.text || '', e.labelType),
      stroke: e.stroke,
      style: e.style,
      type: e.type,
    })),
    subgraphs: subgraphs.map(g => ({ id: g.id, label: plainText(g.title || g.id), nodeIds: g.nodes })),
  };
}

/** Mermaid 10 writes a node named __proto__ into Object.prototype, which breaks the page until a reload. */
export function clearLeakedNode() {
  for (const key in Object.prototype) delete (Object.prototype as Record<string, unknown>)[key];
}

/** Null for other diagram types; invalid code throws Mermaid's error. Callers serialise access to Mermaid. */
export async function readFlowGraph(mermaid: typeof MermaidAPI, source: string): Promise<FlowGraph | null> {
  try {
    const diagram = await mermaid.mermaidAPI.getDiagramFromText(source);
    return /^flowchart/.test(diagram.type) ? toFlowGraph(diagram.db) : null;
  } finally {
    clearLeakedNode();
  }
}
