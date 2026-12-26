import { escapeText } from './flowDatabase';

import { documentProfile } from './documentProfile';

export const { ink, slate, orange, blue, peach, mono, sans, radius } = documentProfile;

export function directives(source: string, name: string) {
  const prefix = '%% @' + name + ' ';
  return source.split(/\r?\n/).map(s => s.trim()).filter(s => s.startsWith(prefix)).map(s => s.slice(prefix.length).trim());
}

export function measure(s: string, size = 11, bold = false) {
  // Leave room for wider fallback glyphs when an exported SVG is opened elsewhere.
  let units = 0;
  for (const c of s) {
    if (c.codePointAt(0)! > 0x2fff) units += 1.05;
    else if (!bold) units += .62;
    else if (/[MW@%]/.test(c)) units += .95;
    else if (/[ilj .,:]/.test(c)) units += .34;
    else units += /[A-Z]/.test(c) ? .76 : .61;
  }
  return Math.ceil(units * size);
}

export function wrap(s: string, width: number, size = 11) {
  const result: string[] = [];
  let line = '';
  for (const word of s.split(/\s+/)) {
    if (line && measure(line + ' ' + word, size) > width) {
      result.push(line);
      line = '';
    }
    for (const c of (line ? ' ' : '') + word) {
      if (line && measure(line + c, size) > width) {
        result.push(line);
        line = '';
      }
      line += c;
    }
  }
  return [...result, line];
}

export function text(s: string, x: number, y: number, size = 11, color = slate, anchor = 'middle', bold = false) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${bold ? sans : mono}" font-size="${size}" font-weight="${bold ? 700 : 400}" fill="${color}">${escapeText(s)}</text>`;
}

export function box(x: number, y: number, w: number, h: number, fill = '#fff', stroke = ink, dashed = false) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${stroke === orange ? 1.5 : 1}" ${dashed ? 'stroke-dasharray="5 4"' : ''}/>`;
}

export function arrow(path: string, color = slate, dashed = false) {
  return `<path d="${path}" stroke="${color}" stroke-width="1.6" fill="none" ${dashed ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#doc-${color.slice(1)})"/>`;
}

export function documentSvg(title: string, width: number, height: number, body: string[], notes: string[]) {
  const foot = notes.flatMap(note => wrap(note, width - 72));
  if (foot.length) {
    body.push(`<path stroke="#c4c6ca" d="M24 ${height}H${width-24}"/>`);
    foot.forEach((line, i) => body.push(text(line, 32, height + 22 + i * 19, 11, slate, 'start')));
    height += foot.length * 19 + 22;
  }
  const markers = [slate, orange, blue].map(color =>
    `<marker id="doc-${color.slice(1)}" markerWidth="10" markerHeight="8" refX="10" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L10 4L0 8Z" fill="${color}"/></marker>`
  ).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><title>${escapeText(title)}</title><defs>${markers}</defs>${body.join('')}</svg>`;
}
