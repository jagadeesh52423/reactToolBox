import { lines } from './flowDatabase';
import { arrow, box, directives, documentSvg, ink, measure, orange, peach, slate, text } from './documentSvg';

export function documentState(source: string, statements: string[]) {
  const labels = new Map<string, string[]>();
  const branches = new Map<string, string>();
  const notes: string[] = [];
  let root = '', start = '', note = false;
  for (const s of statements) {
    if (note) {
      if (/^end note$/i.test(s)) note = false;
      else notes.push(...lines(s));
      continue;
    }
    if (/;\s*(?:[\w-]+|\[\*\])\s*-->/.test(s)) return;
    if (s === 'direction LR') continue;
    const annotation = s.match(/^note (?:right|left) of ([\w-]+)$/i);
    if (annotation && annotation[1] === root) {
      note = true;
      continue;
    }
    const transition = s.match(/^(\[\*\]|[\w-]+)\s*-->\s*([\w-]+)(?:\s*:\s*(.*))?$/);
    if (transition) {
      const [, from, to, caption = ''] = transition;
      if (from === '[*]' && !root) {
        root = to;
        start = caption;
      } else if (from === root && root !== to && !branches.has(to)) branches.set(to, caption);
      else return;
      continue;
    }
    const alias = s.match(/^state\s+"([^"]+)"\s+as\s+([\w-]+)$/);
    if (alias) {
      if (labels.has(alias[2])) return;
      labels.set(alias[2], lines(alias[1]));
      continue;
    }
    const label = s.match(/^([\w-]+)\s*:\s*(.+)$/);
    if (!label || labels.has(label[1])) return;
    labels.set(label[1], lines(label[2]));
  }
  if (!root || !branches.size || note || [...labels.keys()].some(id => id !== root && !branches.has(id))) return;
  const parts = (id: string) => labels.get(id) || [id];
  const size = (id: string) => Math.max(...parts(id).map((s, i) => measure(s, i ? 10 : 13, !i))) + 20;
  const left = Math.max(140, measure(start) + 60);
  const w = Math.max(180, size(root));
  const right = left + w + Math.max(210, ...[...branches.values()].map(s => measure(s) + 30));
  const endWidth = Math.max(230, ...[...branches.keys()].map(size));
  const h = Math.max(54, ...[...branches.keys()].map(id => 24 + parts(id).length * 16));
  const height = Math.max((h + 24) * branches.size - 24, parts(root).length * 18 + 24);
  const body: string[] = [];
  const card = (id: string, x: number, y: number, width: number, height: number, dashed = false) => {
    const content = parts(id);
    body.push(box(x, y, width, height, id === root ? peach : '#fff', id === root ? orange : dashed ? slate : ink, dashed));
    content.forEach((s, i) => body.push(text(s, x + width / 2, y + height / 2 + 4 + (i - (content.length - 1) / 2) * 17,
      i ? 10 : 13, i ? slate : ink, 'middle', !i)));
  };
  const mid = 30 + height / 2;
  card(root, left, 30, w, height);
  body.push(arrow(`M30 ${mid}H${left}`, orange), text(start, (30 + left) / 2, mid - 12));
  const highlight = directives(source, 'highlight');
  const dashed = directives(source, 'dashed');
  [...branches].forEach(([id, caption], i) => {
    const y = 30 + h / 2 + (branches.size === 1 ? (height - h) / 2 : i * (height - h) / (branches.size - 1));
    const failure = dashed.includes(id) || /(?:^|[_-])(fail(?:ed|ure)?|error|rejected)$/i.test(id);
    const active = highlight.length ? highlight.includes(id) : !failure && branches.size > 1 && i === Math.floor(branches.size / 2);
    card(id, right, y - h / 2, endWidth, h, failure);
    body.push(arrow(`M${left+w} ${y}H${right}`, active ? orange : slate, failure), text(caption, (left+w+right)/2, y - 9));
  });
  return documentSvg('State transitions', right + endWidth + 40, height + 60, body, [...notes, ...directives(source, 'footer')]);
}
