import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { colorArrowheads } from './arrowheads';

test('each coloured arrow gets a head of its colour, the others keep the shared one', () => {
  const { window } = new JSDOM(`<svg><g>
    <marker id="m-pointEnd"><path/></marker><marker id="m-pointStart"><path/></marker>
    <linearGradient id="edgeGrad-3"><stop stop-color="#111111"/><stop stop-color="#222222"/></linearGradient>
    <g class="edgePaths">
      <path id="plain" marker-end="url(#m-pointEnd)" style="fill:none"/>
      <path id="red" marker-end="url(#m-pointEnd)" style="stroke:#f87171;fill:none"/>
      <path id="red2" marker-end="url(#m-pointEnd)" style="stroke:#f87171"/>
      <path id="both" marker-start="url(#m-pointStart)" marker-end="url(#m-pointEnd)" style="stroke:#60a5fa"/>
      <path id="gradient" marker-end="url(#m-pointEnd)" style="stroke:url(#edgeGrad-3)"/>
      <path id="open" style="stroke:#f87171"/>
    </g></g></svg>`);
  Object.assign(globalThis, { CSS: { escape: (text: string) => text } });
  const svg = window.document.querySelector('svg') as unknown as SVGSVGElement;
  const count = () => svg.querySelectorAll('marker').length;
  colorArrowheads(svg);
  const head = (id: string, end = 'end') => {
    const marker = /#(.+)\)/.exec(svg.querySelector(`#${id}`)!.getAttribute(`marker-${end}`)!)![1];
    return svg.querySelector<SVGElement>(`[id="${marker}"] path`)!.style;
  };
  assert.equal(svg.querySelector('#plain')!.getAttribute('marker-end'), 'url(#m-pointEnd)');
  assert.equal(head('plain').fill, '');
  assert.match(head('red').fill, /#f87171|248, 113, 113/);
  assert.equal(head('red').stroke, head('red').fill);
  assert.equal(head('red2').fill, head('red').fill);
  assert.match(head('both', 'start').fill, /#60a5fa|96, 165, 250/);
  assert.equal(head('both').fill, head('both', 'start').fill);
  assert.match(head('gradient').fill, /#222222|34, 34, 34/);
  assert.equal(svg.querySelector('#open')!.getAttribute('marker-end'), null);
  assert.equal(count(), 6, 'arrows of one colour share a head');
});
