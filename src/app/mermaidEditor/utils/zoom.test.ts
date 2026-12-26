import assert from 'node:assert/strict';
import test from 'node:test';
import { CANVAS_PADDING, roomForBar, scaleFor, scrollAfterZoom, svgSize, wheelFactor } from './zoom';

const canvas = { width: 832, height: 632 };

test('fit shows the whole diagram and never enlarges it', () => {
  assert.equal(scaleFor('fit', { width: 1600, height: 100 }, canvas), 0.5);
  assert.equal(scaleFor('fit', { width: 100, height: 1200 }, canvas), 0.5);
  assert.equal(scaleFor('fit', { width: 100, height: 100 }, canvas), 1);
  assert.equal(scaleFor('fit', { width: 8000, height: 100 }, canvas), 0.1);
});

test('the opening view fits too, but stays readable for a very large diagram', () => {
  assert.equal(scaleFor('auto', { width: 1600, height: 100 }, canvas), 0.5);
  assert.equal(scaleFor('auto', { width: 8000, height: 100 }, canvas), 0.4);
});

test('the zoom bar never covers a fitted diagram, and takes room only where it would', () => {
  const bar = { width: 200, height: 56 };
  const box = (width: number, height: number, frame = canvas) => {
    const diagram = { width, height };
    const scale = scaleFor('fit', diagram, frame, bar);
    const free = frame.height - roomForBar(scale, diagram, frame, bar);
    return { scale, left: (frame.width - width * scale) / 2, bottom: (free + height * scale) / 2 };
  };
  for (const frame of [canvas, { width: 359, height: 567 }, { width: 344, height: 260 }]) {
    for (const [width, height] of [[230, 560], [1600, 1200], [3000, 200], [150, 4000], [400, 400], [60, 40]]) {
      const { left, bottom } = box(width, height, frame);
      assert.ok(left >= bar.width || bottom <= frame.height - bar.height, `${width}x${height} in ${frame.width}x${frame.height}`);
    }
  }
  // Tall or wide enough to stay clear of the corner: as large as without the bar.
  assert.equal(box(100, 1200).scale, 0.5);
  assert.equal(box(1600, 100).scale, 0.5);
  assert.equal(box(1600, 1200).scale, (632 - 56 - 32) / 1200);
  assert.equal(scaleFor('auto', { width: 1200, height: 1400 }, canvas, bar), (632 - 56 - 32) / 1400, 'still opens whole');
});

test('the room for the zoom bar grows gradually while zooming', () => {
  const diagram = { width: 230, height: 560 };
  const roomAt = (scale: number) => roomForBar(scale, diagram, { width: 359, height: 567 }, { width: 200, height: 56 });
  assert.equal(roomAt(0.5), 0);
  assert.equal(roomAt(1), 56);
  for (let scale = 0.5; scale < 1; scale += 0.001) assert.ok(Math.abs(roomAt(scale + 0.001) - roomAt(scale)) < 2, `at ${scale}`);
});

test('a chosen zoom is kept within limits, and a missing size is harmless', () => {
  assert.equal(scaleFor(1.5, { width: 1, height: 1 }, canvas), 1.5);
  assert.equal(scaleFor(99, { width: 1, height: 1 }, canvas), 4);
  assert.equal(scaleFor(0, { width: 1, height: 1 }, canvas), 0.02);
  assert.equal(scaleFor('fit', { width: 100, height: 100 }, { width: 0, height: 0 }), 1);
  assert.equal(scaleFor('fit', { width: 0, height: 0 }, canvas), 1);
});

test('the point under the pointer stays there', () => {
  const axis = { canvas: 800, diagram: 2000 };
  // Where a diagram coordinate appears on the canvas.
  const seen = (point: number, scale: number, scroll: number) =>
    Math.max(CANVAS_PADDING, (axis.canvas - axis.diagram * scale) / 2) + point * scale - scroll;
  for (const [from, to] of [[1, 1.25], [1.25, 1], [0.5, 3], [0.3, 1]]) {
    const scroll = from === 0.3 ? 0 : 150;
    const pointer = 420;
    const point = (scroll + pointer - Math.max(CANVAS_PADDING, (axis.canvas - axis.diagram * from) / 2)) / from;
    const next = scrollAfterZoom({ ...axis, scroll, pointer, from, to });
    assert.ok(Math.abs(seen(point, to, next) - pointer) < 1e-6, `${from} to ${to}`);
  }
  assert.equal(scrollAfterZoom({ ...axis, scroll: 0, pointer: 600, from: 1, to: 0.5 }), 0);
  // At 0.3 the diagram starts at 70 instead of 100, because 60 below it are kept free.
  assert.ok(Math.abs(scrollAfterZoom({ ...axis, scroll: 0, pointer: 370, from: 0.3, to: 1, roomAt: () => 60 }) - (1000 + CANVAS_PADDING - 370)) < 1e-6);
});

test('wheel steps zoom in and out evenly, and a mouse notch is capped', () => {
  assert.ok(wheelFactor(-4, 0) > 1);
  assert.ok(Math.abs(wheelFactor(-4, 0) * wheelFactor(4, 0) - 1) < 1e-9);
  assert.equal(wheelFactor(-120, 0), wheelFactor(-3, 1));
  assert.ok(wheelFactor(-120, 0) < 1.3);
});

test('the size is read from the svg tag', () => {
  assert.deepEqual(svgSize('<svg id="m" width="10" viewBox="-8 -8 310.5 902" class="x"><svg viewBox="0 0 1 1"/></svg>'), { width: 310.5, height: 902 });
  assert.deepEqual(svgSize(''), { width: 0, height: 0 });
});
