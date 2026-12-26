import { arrow, box, directives, documentSvg, ink, measure, orange, peach, slate, text, wrap } from './documentSvg';

type Field = { name: string; type: string; key: string; comment: string };
type Table = { name: string; fields: Field[]; notes: string[] };

// Only draw a field-level link if the endpoints are unambiguous.
export function documentSchema(source: string, statements: string[]) {
  const tables = new Map<string, Table>();
  let current: Table | undefined;
  let link: { parent: string; child: string; caption: string } | undefined;
  for (const s of statements) {
    if (current) {
      if (s === '}') {
        if (!current.fields.length) return;
        current = undefined;
        continue;
      }
      const field = s.match(/^([\w()]+)\s+(\w+)(?:\s+((?:PK|FK|UK)(?:,\s*(?:PK|FK|UK))*))?(?:\s+"([^"]*)")?$/);
      if (!field) return;
      const [, raw, name, key = '', comment = ''] = field;
      const type = raw.replace(/^(varchar|timestamp|char)(\d+)$/i, '$1($2)');
      current.fields.push({ name, type, key, comment });
      continue;
    }
    const table = s.match(/^(\w+)\s*\{$/);
    if (table && !tables.has(table[1])) {
      current = { name: table[1], fields: [], notes: [] };
      tables.set(current.name, current);
      continue;
    }
    const relation = s.match(/^(\w+)\s+\|\|--o\{\s+(\w+)\s*:\s*(?:"([^"]+)"|(\w+))$/);
    if (!relation || link) return;
    link = { parent: relation[1], child: relation[2], caption: relation[3] || relation[4] };
  }
  if (current || !tables.size) return;
  const prefix = directives(source, 'schema')[0];
  const title = (t: Table) => prefix ? prefix + '.' + t.name : t.name;
  for (const line of directives(source, 'table')) {
    const [name, ...words] = line.split(/\s+/);
    if (!tables.has(name) || !words.length) return;
    tables.get(name)!.notes.push(words.join(' '));
  }
  const all = [...tables.values()];
  const fields = all.flatMap(t => t.fields);
  const nameWidth = Math.max(156, ...fields.map(f => measure(f.name, 11) + 16));
  const typeWidth = Math.max(82, ...fields.map(f => measure(f.type, 10) + 12));
  const keyWidth = 78;
  const w = Math.max(nameWidth + typeWidth + keyWidth, ...all.map(t => measure(title(t), 14, true) + 28));
  const rowHeight = 23;
  const header = 36;
  const badges = (f: Field) => [f.key, f.comment].filter(Boolean).join(', ');
  function fieldNotes(f: Field) {
    if (measure(badges(f), 10) <= keyWidth - 10) return [];
    return wrap(f.comment, w - 28, 10);
  }
  const fieldHeight = (f: Field) => rowHeight + fieldNotes(f).length * 15;
  const columns: Table[][] = Array.from({length: Math.min(3, all.length)}, () => []);
  const heights = columns.map(() => 30);
  const locations = new Map<string, number>();
  const parent = link && tables.get(link.parent);
  const child = link && tables.get(link.child);
  if (link && (!parent || !child || parent === child)) return;
  const center = columns.length === 3 ? 1 : 0;
  const gap = 42;
  const channel = link ? 164 : 0;
  const x = (i: number) => 36 + i * (w + gap) + (i > center ? channel : 0);
  const width = x(columns.length - 1) + w + 36 + (columns.length - 1 === center ? channel : 0);
  const place = (t: Table, i: number) => {
    columns[i].push(t);
    locations.set(t.name, heights[i]);
    t.notes = t.notes.flatMap(note => wrap(note, w - 28, 10));
    heights[i] += header + t.fields.reduce((sum, f) => sum + fieldHeight(f), 0) + t.notes.length * 18 + 46;
  };
  if (parent && child) {
    place(parent, center);
    place(child, center);
  }
  // Keep consecutive declarations together on either side of a related pair.
  for (const [index, t] of all.entries()) {
    if (locations.has(t.name)) continue;
    const grouped = parent && child && columns.length === 3 && all.indexOf(parent) > 0 &&
      all.indexOf(child) === all.indexOf(parent) + 1 && all.indexOf(child) < all.length - 1;
    const i = grouped ? (index < all.indexOf(parent) ? 0 : 2) : heights.indexOf(Math.min(...heights));
    place(t, i);
  }
  const body: string[] = [];
  const endpoints = new Map<Field, number>();
  columns.forEach((column, i) => column.forEach(t => {
    const left = x(i);
    const top = locations.get(t.name)!;
    let y = top + header;
    body.push(box(left, top, w, header + 4, t === child ? peach : '#e9eaed', 'none'),
      text(title(t), left + 13, top + 23, 14, ink, 'start', true));
    t.fields.forEach((f, j) => {
      const notes = fieldNotes(f);
      endpoints.set(f, y + rowHeight / 2);
      body.push(`<rect x="${left}" y="${y}" width="${w}" height="${fieldHeight(f)}" fill="${j % 2 ? '#ededed' : '#fafafa'}"/>`,
        text(f.name, left + 12, y + 16, 11, ink, 'start'),
        text(f.type, left + w - keyWidth, y + 16, 10, slate, 'end'),
        text(notes.length ? f.key : badges(f), left + w - 9, y + 16, 10, f.key.includes('FK') ? orange : slate, 'end'));
      notes.forEach((line, n) => body.push(text(line, left + 14, y + 30 + n * 15, 10, slate, 'start')));
      y += fieldHeight(f);
    });
    for (const line of t.notes) {
      body.push(text(line, left + 12, y + 12, 10, slate, 'start'));
      y += 18;
    }
    body.push(`<path d="M${left} ${top+header}h${w}" stroke="#a5abb6"/>`, box(left, top, w, y - top + 4, 'none'));
  }));
  if (link && parent && child) {
    const fk = child.fields.filter(f => f.key.includes('FK'));
    const pk = parent.fields.filter(f => f.key.includes('PK'));
    if (fk.length !== 1 || pk.length !== 1) return;
    const start = endpoints.get(fk[0])!;
    const end = endpoints.get(pk[0])!;
    const edge = x(center) + w;
    const label = ['1 → 0..*', ...wrap(link.caption, channel - 20, 10)];
    if (label.length * 15 > start - end) return;
    body.push(arrow(`M${edge} ${start}h10q8 0 8 -8V${end+8}q0 -8 -8 -8H${edge}`, orange));
    label.forEach((s, i) => body.push(text(s, edge + 27, (start + end) / 2 + (i - (label.length-1)/2) * 15, 10, orange, 'start')));
  }
  return documentSvg('Entity relationship diagram', width, Math.max(...heights) - 12, body, directives(source, 'footer'));
}
