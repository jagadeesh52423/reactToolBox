/** Mermaid shares one marker between all arrows, so a coloured arrow needs its own copy to match its line. */
export function colorArrowheads(svg: SVGSVGElement) {
  svg.querySelectorAll<SVGPathElement>('.edgePaths path, .edges.edgePath > path').forEach(path => {
    const stroke = path.style.stroke;
    if (!stroke || stroke === 'none') return;
    const gradient = /url\(["']?#([^"')]+)/.exec(stroke)?.[1];
    const stops = gradient ? svg.querySelectorAll(`[id="${CSS.escape(gradient)}"] stop`) : null;
    for (const end of ['start', 'end'] as const) {
      const id = /#([^"')]+)/.exec(path.getAttribute(`marker-${end}`) ?? '')?.[1];
      const marker = id && svg.querySelector(`[id="${CSS.escape(id)}"]`);
      // ponytail: a gradient line's head takes its nearest stop, which is exact for lines running down or right.
      const color = stops ? stops[end === 'start' ? 0 : stops.length - 1]?.getAttribute('stop-color') : stroke;
      if (!marker || !color) continue;
      const copyId = `${id}-${color.replace(/[^\w]/g, '_')}`;
      if (!svg.querySelector(`[id="${CSS.escape(copyId)}"]`)) {
        const copy = marker.cloneNode(true) as SVGMarkerElement;
        copy.id = copyId;
        copy.querySelectorAll<SVGElement>('*').forEach(part => {
          part.style.setProperty('fill', color, 'important');
          part.style.setProperty('stroke', color, 'important');
        });
        marker.after(copy);
      }
      path.setAttribute(`marker-${end}`, `url(#${copyId})`);
    }
  });
}
