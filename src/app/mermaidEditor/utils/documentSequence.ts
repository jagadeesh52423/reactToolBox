import { lines } from './flowDatabase';
import { arrow, blue, box, directives, documentSvg, ink, measure, orange, peach, slate, text, wrap } from './documentSvg';

type Row = {
  kind: 'note' | 'message' | 'section';
  from: number;
  to: number;
  parts: string[];
  dashed?: boolean;
  side?: string;
  phase: number;
  number: number;
};

export function documentSequence(source: string, statements: string[]) {
  const actors = new Map<string, string[]>();
  const rows: Row[] = [];
  let phase = 0, sections = 0, number = 0;
  const footer = directives(source, 'footer');
  for (const raw of statements) {
    // A second statement on the same line must not become part of a label.
    if (/;\s*(?:[\w-]+\s*-+>|(?:participant|actor|note|loop|alt|opt|end)\b)/i.test(raw.replace(/&?#\d+;/g, ''))) return;
    const line = raw.replace(/&?#(\d{1,7});/g, (token, value) => {
      const n = Number(value);
      return n >= 32 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : token;
    });
    const participant = line.match(/^participant\s+([\w-]+)(?:\s+as\s+(.+))?$/i);
    if (participant) {
      if (actors.has(participant[1]) || rows.length) return;
      actors.set(participant[1], lines(participant[2] || participant[1]));
      continue;
    }
    if (/^rect\s+rgb\([\d, ]+\)$/i.test(line)) {
      if (phase) return;
      phase = ++sections;
      continue;
    }
    if (line === 'end' && phase) {
      phase = 0;
      continue;
    }
    const ids = [...actors.keys()];
    const message = line.match(/^([\w-]+?)\s*(--?>>)\s*([\w-]+)\s*:\s*(.+)$/);
    if (message) {
      const from = ids.indexOf(message[1]), to = ids.indexOf(message[3]);
      if (from < 0 || to < 0 || from === to) return;
      rows.push({ kind: 'message', from, to, parts: lines(message[4]), dashed: message[2] === '-->>', number: ++number, phase });
      continue;
    }
    const note = line.match(/^note\s+(over|right of|left of)\s+([\w-]+)(?:\s*,\s*([\w-]+))?\s*:\s*(.+)$/i);
    if (!note) return;
    const from = ids.indexOf(note[2]), to = ids.indexOf(note[3] || note[2]);
    if (from < 0 || to < 0) return;
    const parts = lines(note[4]);
    const full = from === 0 && to === ids.length - 1;
    if (full && sections && !phase && raw === statements.at(-1)) footer.unshift(...parts);
    else rows.push({ kind: full && phase && rows.at(-1)?.phase !== phase ? 'section' : 'note',
      from, to, parts, phase, number, side: note[1].toLowerCase() });
  }
  if (phase || actors.size < 2 || !number || sections !== rows.filter(r => r.kind === 'section').length) return;
  const participants = [...actors.values()];
  const highlights = directives(source, 'highlight');
  const accents = directives(source, 'accent').flatMap(s => s.split(/[,\s]+/).map(Number));
  const blues = directives(source, 'blue').flatMap(s => s.split(/[,\s]+/).map(Number));
  const cardWidth = Math.max(146, ...participants.flatMap(parts => parts.map((s, i) => measure(s, i ? 10 : 13, !i) + 16)));
  const cardHeight = 26 + Math.max(2, ...participants.map(p => p.length)) * 15;
  const gap = cardWidth + (sections ? 84 : 24);
  const width = gap * actors.size + 32;
  const x = (i: number) => 16 + gap * (i + .5);
  const body: string[] = [];
  const back: string[] = [];
  let y = 32 + cardHeight;
  [...actors.entries()].forEach(([id, parts], i) => {
    const active = highlights.includes(id);
    body.push(box(x(i) - cardWidth / 2, 32, cardWidth, cardHeight, active ? peach : '#fff', active ? orange : ink));
    parts.forEach((s, j) => body.push(text(s, x(i), 36 + cardHeight / 2 + (j - (parts.length - 1) / 2) * 16,
      j ? 10 : 13, j ? slate : ink, 'middle', !j)));
  });
  const phaseStarts = new Map<number, Row>();
  for (const r of rows) {
    if (r.kind === 'message' && !r.dashed && !phaseStarts.has(r.phase)) phaseStarts.set(r.phase, r);
  }
  const phaseLabels = new Map<number, string>();
  for (const row of rows) {
    const { from, to, parts } = row;
    const mid = (x(from) + x(to)) / 2;
    if (row.kind === 'section') {
      const title = parts.join(' ');
      phaseLabels.set(row.phase, title);
      y += 30;
      const end = measure(title) + 74;
      if (end > width - 20) return;
      body.push(text(title, 24, y, 11, slate, 'start'),
        `<path d="M${end} ${y-4}H${width-24}" stroke="${slate}" stroke-dasharray="2 4"/>`);
      y += 10;
      continue;
    }
    if (row.kind === 'note') {
      const w = Math.min(width - 50, Math.max(120, Math.min(400, Math.max(...parts.map(s => measure(s))) + 24)));
      const content = parts.flatMap(s => wrap(s, w - 20));
      const desired = row.side === 'right of' ? mid + 12 : row.side === 'left of' ? mid - 12 - w : mid - w / 2;
      const left = Math.min(width - 20 - w, Math.max(20, desired));
      y += 16;
      body.push(box(left, y, w, 14 + content.length * 16, '#fff', slate, true));
      content.forEach((s, i) => body.push(text(s, left + w / 2, y + 18 + i * 16)));
      y += content.length * 16 + 15;
      continue;
    }
    const span = Math.abs(x(to) - x(from)) + Math.min(52, gap / 3);
    const titles = wrap(parts[0], span, 11);
    const detail = parts.slice(1).flatMap(s => wrap(s, span, 10));
    const phaseStart = row.phase && phaseStarts.get(row.phase);
    const phasePath = phaseStart && ((from === phaseStart.from && to === phaseStart.to) ||
      (from === phaseStart.to && to === phaseStart.from));
    const color = blues.includes(row.number) ? blue : accents.includes(row.number) ? orange :
      !accents.length && !blues.length && phasePath ? (row.phase % 2 ? orange : blue) : slate;
    y += 43 + (titles.length - 1) * 15;
    body.push(arrow(`M${x(from)} ${y}H${x(to)}`, color, row.dashed));
    titles.forEach((s, i) => body.push(text(s, mid, y - 9 - (titles.length - 1 - i) * 15, 11, ink)));
    detail.forEach((s, i) => body.push(text(s, mid, y + 15 + i * 14, 10)));
    y += detail.length * 14;
  }
  participants.forEach((_, i) => back.push(`<path d="M${x(i)} ${32+cardHeight}V${y+16}" stroke="${slate}" stroke-opacity=".45" stroke-dasharray="4 4"/>`));
  y += 34;
  for (const [index, title] of phaseLabels) {
    const color = index % 2 ? orange : blue;
    body.push(`<path d="M30 ${y}h34" stroke="${color}" stroke-width="2"/>`, text(title, 76, y + 4, 10, color, 'start'));
    y += 20;
  }
  return documentSvg('Sequence diagram', width, y + 6, [...back, ...body], footer);
}
