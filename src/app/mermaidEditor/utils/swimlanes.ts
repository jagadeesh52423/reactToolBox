import { arrow, documentSvg, measure, orange, ink, slate as muted, mono, sans } from './documentSvg';
import { escapeText, lines, type FlowDatabase } from './flowDatabase';


function label(parts: string[], x: number, y: number, start = false) {
  return parts.map((part, i) =>
    `<text x="${x}" y="${y + (i - (parts.length - 1) / 2) * 18 + 5}" text-anchor="${start ? 'start' : 'middle'}" font-family="${i ? mono : sans}" font-size="${i ? 12 : 14}" font-weight="${i ? 400 : 600}" fill="${i ? muted : ink}">${escapeText(part)}</text>`
  ).join('');
}

export function automaticSwimlanes(database: unknown, notes: string[]) {
  const db = database as FlowDatabase;
  const lanes = db.getSubGraphs();
  const vertices = Object.values(db.getVertices());
  if (lanes.length < 2 || vertices.some(v => v.type && !['square', 'diamond', 'round'].includes(v.type))) return;
  // A nested subgraph would be drawn as a step, so nesting stays in native Mermaid.
  if (lanes.some(lane => lanes.some(other => other.id !== lane.id && other.nodes.includes(lane.id)))) return;
  const edges = db.getEdges();
  const rows = new Map<string, number>();
  lanes.forEach((lane, row) => lane.nodes.forEach(id => rows.set(id, row)));
  if (lanes.reduce((n, lane) => n + lane.nodes.length, 0) !== rows.size || !vertices.length || vertices.some(v => !rows.has(v.id)) || rows.size !== vertices.length ||
      edges.some(e => !rows.has(e.start) || !rows.has(e.end) || e.type !== 'arrow_point')) return;

  const titles = lanes.map(l => lines(l.title.replace(' — ', '\n')));
  const header = Math.max(120, ...titles.flatMap(parts => parts.map((s, i) => measure(s, i ? 12 : 14, !i)))) + 32;
  const nodes = vertices.map(v => ({ ...v, row: rows.get(v.id)!, parts: lines(v.text || v.id), col: -1 }));
  const byId = new Map(nodes.map(n => [n.id, n]));
  const incoming = new Map(nodes.map(n => [n.id, 0]));
  for (const e of edges) incoming.set(e.end, incoming.get(e.end)! + 1);
  const queue = nodes.filter(n => !incoming.get(n.id));
  // Place steps in dependency order. A final handoff can share its parent's column.
  let last = -1;
  for (let index = 0; index < queue.length; index++) {
    const n = queue[index];
    const parent = edges.find(e => e.end === n.id);
    const above = parent && byId.get(parent.start);
    const handoff = above && edges.filter(e => e.end === n.id).length === 1 && above.col === last && Math.abs(above.row - n.row) === 1 &&
      (!edges.some(e => e.start === n.id) || above.type === 'diamond') && !nodes.some(other => other.row === n.row && other.col === last) &&
      // An arrow into the parent from this side already runs through the cell below or above it.
      !edges.some(e => e.end === above.id && Math.sign(byId.get(e.start)!.row - above.row) === Math.sign(n.row - above.row));
    n.col = handoff ? last : ++last;
    for (const e of edges) {
      if (e.start !== n.id) continue;
      incoming.set(e.end, incoming.get(e.end)! - 1);
      if (!incoming.get(e.end)) {
        const child = byId.get(e.end)!;
        if (Math.abs(child.row - n.row) === 1 && !edges.some(other => other.start === child.id)) {
          queue.splice(index + 1, 0, child);
        } else {
          queue.push(child);
        }
      }
    }
  }
  if (queue.length !== nodes.length) return; // the flow has a loop

  const w = Math.max(156, ...nodes.map(n => Math.max(...n.parts.map((s, i) => measure(s, i ? 12 : 14, !i))) * (n.type === 'diamond' ? 2 : 1))) + 28;
  const h = 32 + 18 * Math.max(2, ...nodes.map(n => n.parts.length * (n.type === 'diamond' ? 2 : 1)), ...titles.map(t => t.length));
  const gap = Math.max(32, ...edges.map(e => measure(e.text || '', 14, true) + 20));
  const stride = h + 60;
  const width = header + (last + 1) * (w + gap) + 32;
  const height = lanes.length * stride + 32;
  const x = (col: number) => 16 + header + (col + .5) * (w + gap);
  const y = (row: number) => 16 + (row + .5) * stride;
  const output: string[] = [];
  titles.forEach((parts, i) => {
    output.push(`<rect x="16" y="${16 + i * stride}" width="${width - 32}" height="${stride}" fill="${ink}" fill-opacity="${i % 2 ? 0 : .04}" stroke="#c4c6ca"/>`, label(parts, 30, y(i), true));
  });
  output.push(`<path d="M${16 + header} 16v${height - 32}" stroke="#c4c6ca"/>`);
  for (const e of edges) {
    const a = byId.get(e.start)!;
    const b = byId.get(e.end)!;
    const right = x(a.col) + w / 2;
    const left = x(b.col) - w / 2;
    const sign = Math.sign(b.row - a.row);
    const vertical = a.col === b.col;
    const channel = y(a.row) + (sign || 1) * (h / 2 + 17);
    const adjacent = b.col === a.col + 1 && sign !== 0;
    const startY = y(a.row);
    const endY = y(b.row);
    const path = vertical
      ? `M${x(a.col)} ${startY + sign * h / 2}V${endY - sign * h / 2}`
      : adjacent
        ? `M${right} ${startY}H${x(b.col)-8}q8 0 8 ${sign * 8}V${endY - sign * h / 2}`
        : b.col === a.col + 1
          ? `M${right} ${startY}H${left}`
          : `M${right} ${startY}h14V${channel}H${left - 14}V${endY}H${left}`;
    const highlighted = a.styles?.some(s => /^stroke-width:\s*2px$/.test(s));
    output.push(arrow(path, highlighted ? orange : muted, e.stroke === 'dotted'));
    if (e.text) {
      const labelX = vertical ? x(a.col) + 8 : adjacent ? right + 6 : left - gap + 4;
      const labelY = vertical ? (startY + endY) / 2 : adjacent ? startY - 15 : endY - 15;
      output.push(label(lines(e.text), labelX, labelY, true));
    }
  }
  for (const n of nodes) {
    const color = (key: string, fallback: string) => n.styles?.map(s => s.trim()).find(s =>
      new RegExp('^' + key + ': *#([a-f0-9]{3}|[a-f0-9]{6})$', 'i').test(s))?.split(':')[1].trim() || fallback;
    const shape = n.type === 'diamond'
      ? `<polygon points="0,-${h/2} ${w/2},0 0,${h/2} -${w/2},0"/>`
      : `<rect x="-${w/2}" y="-${h/2}" width="${w}" height="${h}" rx="7"/>`;
    output.push(`<g transform="translate(${x(n.col)} ${y(n.row)})"><g fill="${color('fill', '#f5f5f5')}" stroke="${color('stroke', ink)}" stroke-width="1.5">${shape}</g>${label(n.parts, 0, 0)}</g>`);
  }
  return documentSvg('Swimlane flowchart', width, height, output, notes);
}
