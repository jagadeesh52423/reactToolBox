// Mermaid 10 flowchart database, read immediately after parsing in the render queue.
export interface Vertex {
  id: string;
  text?: string;
  labelType?: string;
  type?: string;
  styles?: string[];
}
export interface Edge {
  start: string;
  end: string;
  text?: string;
  labelType?: string;
  stroke?: string;
  type: string;
  style?: string[];
}
// Mermaid hides `#quot;` and `#9829;` behind these placeholders while it parses.
// ponytail: only the common named entities are decoded; add names here if others are needed.
const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const decodeText = (s: string) => s.replaceAll('ﬂ°°', '&#').replaceAll('ﬂ°', '&').replaceAll('¶ß', ';')
  .replace(/&(?:#(\d{1,6})|(\w+));/g, (all, code: string, name: string) => {
    const char = code ? String.fromCodePoint(+code) : Object.hasOwn(named, name) ? named[name] : '';
    // Characters XML forbids would break the exported file, so their entity stays as text.
    return /^[ -\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]$/u.test(char) ? char : all;
  });

export interface FlowDatabase {
  getDirection(): string;
  getSubGraphs(): { id: string; title: string; nodes: string[] }[];
  getVertices(): Record<string, Vertex>;
  getEdges(): Edge[];
}

export const escapeText = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export const lines = (s: string) => s.replace(/<\/?(?:b|strong)>/gi, '').split(/<br\s*\/?>|\n/i)
  .map(decodeText);
