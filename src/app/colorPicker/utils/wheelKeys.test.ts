import assert from 'node:assert/strict';
import test from 'node:test';
import { stepWheel } from './wheelKeys';

const hsv = { h: 0, s: 50, v: 80 };

test('left and right turn the hue and wrap around', () => {
  assert.deepEqual(stepWheel(hsv, 'ArrowRight', false), { h: 1, s: 50, v: 80 });
  assert.deepEqual(stepWheel(hsv, 'ArrowLeft', false), { h: 359, s: 50, v: 80 });
  assert.deepEqual(stepWheel({ ...hsv, h: 355 }, 'ArrowRight', true), { h: 5, s: 50, v: 80 });
});

test('up and down move the saturation within 0-100', () => {
  assert.deepEqual(stepWheel(hsv, 'ArrowUp', true), { h: 0, s: 60, v: 80 });
  assert.equal(stepWheel({ ...hsv, s: 95 }, 'ArrowUp', true)?.s, 100);
  assert.equal(stepWheel({ ...hsv, s: 0 }, 'ArrowDown', false)?.s, 0);
});

test('other keys are left to the browser', () => {
  assert.equal(stepWheel(hsv, 'Tab', false), null);
});
