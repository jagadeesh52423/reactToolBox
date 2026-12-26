export function serializeDiagram(svg: SVGSVGElement, background: string) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const { x, y, width, height } = svg.viewBox.baseVal;
  if (!width || !height) throw new Error('The diagram has no exportable dimensions.');
  clone.style.removeProperty('max-width');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  const paper = document.createElementNS(svg.namespaceURI, 'rect');
  for (const [key, value] of Object.entries({ x, y, width, height, fill: background })) {
    paper.setAttribute(key, String(value));
  }
  clone.prepend(paper);
  return { source: new XMLSerializer().serializeToString(clone), width, height };
}

export type ExportAction = 'copy-png' | 'copy-svg' | 'download-png' | 'download-svg';

async function pngBlob({ source, width, height }: ReturnType<typeof serializeDiagram>) {
  const canvas = document.createElement('canvas');
  const w = Math.ceil(width * 2);
  const h = Math.ceil(height * 2);
  if (w > 16384 || h > 16384 || w * h > 32_000_000) {
    throw new Error('The diagram is too large for a PNG. Use SVG instead.');
  }
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot make a PNG. Use SVG instead.');
  const image = new Image();
  // Data URLs allow Chromium to rasterize Mermaid's HTML labels.
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
  await image.decode();
  context.drawImage(image, 0, 0, w, h);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(
    result => result ? resolve(result) : reject(new Error('PNG encoding failed. Use SVG instead.')), 'image/png'
  ));
}

function saveFile(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Reads the SVG before its first await, so the caller may change it right after the call. */
export async function exportDiagram(svg: SVGSVGElement, background: string, action: ExportAction, name: string) {
  const diagram = serializeDiagram(svg, background);
  switch (action) {
    case 'copy-svg':
      return navigator.clipboard.writeText(diagram.source);
    case 'copy-png': {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        throw new Error('This browser cannot copy images. Download the PNG instead.');
      }
      // Safari only allows the write during the click, so the item gets the promise.
      const png = pngBlob(diagram);
      try {
        return await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      } catch (error) {
        // If the PNG itself failed, its reason is the useful one.
        await png;
        throw error;
      }
    }
    case 'download-png':
      return saveFile(await pngBlob(diagram), `${name}.png`);
    case 'download-svg':
      return saveFile(new Blob([diagram.source], { type: 'image/svg+xml;charset=utf-8' }), `${name}.svg`);
  }
}

const TITLED = /^(?:gantt|pie|journey|timeline|quadrantChart|xychart-beta|sequenceDiagram|C4\w+)\b/;

/** A file name from the diagram's title, or "diagram". */
export function exportName(code: string) {
  const [frontmatter = ''] = /^\s*---\s*\n[^]*?\n---/.exec(code) ?? [];
  const body = code.slice(frontmatter.length).split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('%%'));
  const find = (lines: string[], pattern: RegExp) => lines.map(line => pattern.exec(line)?.[1]).find(Boolean);
  const title = find(frontmatter.split('\n'), /^title\s*:\s*(.+)/)
    ?? (TITLED.test(body[0] ?? '') ? find(body, /^(?:pie\s+(?:showData\s+)?)?title\b\s*:?\s*(.+)/) : undefined)
    ?? find(body, /^accTitle\s*:\s*(.+)/)
    ?? '';
  // Characters that Windows, macOS or a shell would trip over.
  const name = title.replace(/[\\/:*?"'<>|#%\u0000-\u001f]/g, ' ').trim().replace(/\s+/g, '-').replace(/^[.-]+|[.-]+$/g, '');
  return Array.from(name).slice(0, 80).join('') || 'diagram';
}
