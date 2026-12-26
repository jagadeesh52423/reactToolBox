import { escapeText, lines, type Edge, type FlowDatabase, type Vertex } from './flowDatabase';

import { ink, slate as muted, orange as accent, sans, mono, measure, radius } from './documentSvg';

function style(node: Vertex, key: string) {
  return node.styles?.find(s => s.startsWith(key + ':'))?.split(':')[1].trim() ?? '';
}

function color(node: Vertex, key: string, fallback: string) {
  const value = style(node, key);
  return /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value) ? value : fallback;
}

// Recognize a single service with client chains on the left and direct dependencies
// on the right. Decline anything we cannot draw without losing nodes or edges.
export function architectureModel(database: unknown) {
  const db = database as FlowDatabase;
  if (db.getDirection?.() !== 'LR') return;
  const groups = db.getSubGraphs();
  if (groups.length !== 1) return;
  const [service] = groups;
  const vertices = new Map(Object.values(db.getVertices()).map(v => [v.id, v]));
  const edges = db.getEdges();
  const inside = new Set(service.nodes);
  const entries = edges.filter(e => inside.has(e.end) && !inside.has(e.start));
  const outputs = edges.filter(e => e.start === service.id && !inside.has(e.end));
  if (!entries.length || edges.some(e => e.type !== 'arrow_point' ||
    (e.stroke && !['normal', 'dotted'].includes(e.stroke)))) return;
  // A single straight route per entry keeps every target visually distinct.
  if (new Set(entries.map(e => e.end)).size !== entries.length) return;

  const used = new Set([service.id, ...inside]);
  const clients: Edge[][] = [];
  const accounted = new Set(outputs);
  for (const entry of entries) {
    const chain: Edge[] = [];
    let edge: Edge | undefined = entry;
    while (edge) {
      const id: string = edge.start;
      if (used.has(id)) return;
      used.add(id);
      accounted.add(edge);
      chain.unshift(edge);
      edge = edges.find(e => e.end === id);
    }
    clients.push(chain);
  }
  for (const e of outputs) {
    if (used.has(e.end)) return;
    used.add(e.end);
  }
  if (accounted.size !== edges.length || [...vertices.keys()].some(id => !used.has(id))) return;
  const labels = new Map<string, string[]>();
  for (const id of used) {
    if (id === service.id) continue;
    const v = vertices.get(id);
    if (!v || (v.type && !['square', 'round', 'cylinder'].includes(v.type))) return;
    const parts = lines(v.text || id);
    if (parts.length > 2) return;
    labels.set(id, parts);
  }
  const ports = new Set(entries.map(e => e.end));
  const internals = service.nodes.filter(id => !ports.has(id));
  const rows = entries.map(e => [e.end]);
  for (let i = 0; i < internals.length; i += 2) rows.push(internals.slice(i, i + 2));

  const below = outputs.filter(e => e.stroke === 'dotted' && !e.text);
  const bottom = below.length === 1 ? below[0] : undefined;
  const right = outputs.filter(e => e !== bottom);
  return { service, vertices, labels, clients, rows, right, bottom, entries };
}

export function renderArchitecture(database: unknown) {
  const model = architectureModel(database);
  if (!model) return;
  const { service, vertices, labels, clients, rows, right, bottom, entries } = model;
  const fit = (id: string) => Math.max(...labels.get(id)!.map((s, i) => measure(s, i ? 10 : 13, !i))) + 12;
  const leftWidth = Math.max(200, ...clients.flat().map(e => fit(e.start)),
    ...clients.flatMap(chain => chain.slice(0, -1).map(e => 2 * measure(e.text || '') + 24)));
  const rightWidth = Math.max(200, ...right.map(e => fit(e.end)));
  const centerWidth = Math.max(340, bottom ? fit(bottom.end) : 0, measure(service.title) + 40, ...rows.map(row =>
    40 + (row.length === 2 ? 2 * Math.max(...row.map(fit)) + 16 : fit(row[0]))));
  const gap = (edges: Edge[], min: number) => Math.max(min, ...edges.map(e => measure(e.text || '') + 28));
  const cx = 40 + leftWidth + gap(entries, 60);
  const rx = cx + centerWidth + gap(right, 120);
  const width = (right.length ? rx + rightWidth : cx + centerWidth) + 40;
  const leftHeight = clients.reduce((sum, c) => sum + c.length * 80 + 40, 0);
  const rightHeight = right.reduce((sum, e) => sum + (e.stroke === 'dotted' ? 70 : 80), 0);
  const centerHeight = Math.max(180, leftHeight + (rows.length - entries.length) * 58, rightHeight + 40);
  const height = centerHeight + (bottom ? 170 : 80);
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" role="img" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <title>${escapeText(service.title)}</title><defs>`];
  for (const [id, fill] of [['normal', muted], ['accent', accent]]) {
    svg.push(`<marker id="architecture-${id}" markerWidth="10" markerHeight="8" refX="10" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L10 4L0 8Z" fill="${fill}"/></marker>`);
  }
  svg.push('</defs>');
  function text(s: string, x: number, y: number, heading = false, anchor = 'middle') {
    svg.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${heading ? sans : mono}" font-size="${heading ? 13 : 10}" font-weight="${heading ? 700 : 400}" fill="${heading ? ink : muted}">${escapeText(s)}</text>`);
  }
  function card(id: string, x: number, y: number, w: number, h: number) {
    const node = vertices.get(id)!;
    const [title, detail] = labels.get(id)!;
    const dashed = style(node, 'stroke-dasharray');
    const stroke = color(node, 'stroke', dashed ? muted : ink);
    const thick = style(node, 'stroke-width') === '2px';
    const paint = `fill="${color(node, 'fill', '#fff')}" stroke="${stroke}" stroke-width="${thick ? 1.5 : 1}" ${dashed ? 'stroke-dasharray="5 4"' : ''}`;
    if (node.type === 'cylinder') {
      svg.push(`<path d="M${x} ${y+6}a${w/2} 6 0 0 1 ${w} 0v${h-12}a${w/2} 6 0 0 1 -${w} 0Z M${x} ${y+6}a${w/2} 6 0 0 0 ${w} 0" ${paint}/>`);
    } else {
      svg.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" ${paint}/>`);
    }
    text(title, x + w / 2, y + h / 2 + (detail ? -3 : 4), true);
    if (detail) text(detail, x + w / 2, y + h / 2 + 13);
  }
  function arrow(e: Edge, x: number, y: number, endX: number, endY: number, highlight = false) {
    const vertical = x === endX;
    const destination = labels.get(e.end)?.[0] || e.end;
    svg.push(`<path d="M${x} ${y}L${endX} ${endY}" stroke="${highlight ? accent : muted}" stroke-width="1.4" ${e.stroke === 'dotted' ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#architecture-${highlight ? 'accent' : 'normal'})"><title>${escapeText(e.start + ' → ' + destination)}</title></path>`);
    if (e.text) text(e.text, vertical ? x + 8 : (x + endX) / 2, vertical ? (y + endY) / 2 + 3 : y - 8, false, vertical ? 'start' : 'middle');
  }

  svg.push(`<rect x="${cx}" y="40" width="${centerWidth}" height="${centerHeight}" rx="8" fill="white" stroke="${ink}" stroke-dasharray="2 3"/>`);
  text(service.title, cx + 16, 62, false, 'start');
  let clientY = 76;
  clients.forEach((chain, index) => {
    chain.forEach((e, i) => {
      card(e.start, 40, clientY, leftWidth, 56);
      if (i === chain.length - 1) {
        card(e.end, cx + 20, clientY, centerWidth - 40, 56);
        arrow(e, 40 + leftWidth, clientY + 28, cx + 20, clientY + 28, index === 0);
      } else {
        const mid = 40 + leftWidth / 2;
        arrow(e, mid, clientY + 56, mid, clientY + 80);
      }
      clientY += 80;
    });
    clientY += 40;
  });
  let rowY = clientY - 40;
  for (const row of rows.slice(entries.length)) {
    const w = row.length === 1 ? centerWidth - 40 : (centerWidth - 56) / 2;
    row.forEach((id, i) => card(id, cx + 20 + i * (w + 16), rowY, w, 46));
    rowY += 58;
  }
  let depY = 20 + (centerHeight + 20 - rightHeight) / 2;
  for (const e of right) {
    depY += e.stroke === 'dotted' ? 70 : 80;
    card(e.end, rx, depY - 28, rightWidth, 56);
    arrow(e, cx + centerWidth, depY, rx, depY);
  }
  if (bottom) {
    const mid = cx + centerWidth / 2;
    const w = Math.max(160, fit(bottom.end));
    card(bottom.end, mid - w / 2, centerHeight + 90, w, 52);
    arrow(bottom, mid, centerHeight + 40, mid, centerHeight + 90);
  }
  return svg.join('') + '</svg>';
}
