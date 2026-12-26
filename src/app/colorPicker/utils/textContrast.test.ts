import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTextContrast } from './textContrast';

test('chooses the higher contrast foreground for black and white backgrounds', () => {
  assert.equal(getTextContrast({ r: 0, g: 0, b: 0 }).textColor, '#ffffff');
  assert.equal(getTextContrast({ r: 255, g: 255, b: 255 }).textColor, '#000000');
  assert.equal(getTextContrast({ r: 0, g: 0, b: 0 }).ratio, 21);
  assert.equal(getTextContrast({ r: 255, g: 255, b: 255 }).ratio, 21);
});

test('uses weighted luminance and compares unrounded contrast ratios', () => {
  const blue = getTextContrast({ r: 51, g: 102, b: 153 });
  assert.equal(blue.label, 'White text');
  assert.equal(blue.ratio.toFixed(2), '6.00');
  assert.equal(getTextContrast({ r: 117, g: 117, b: 117 }).textColor, '#ffffff');
  assert.equal(getTextContrast({ r: 118, g: 118, b: 118 }).textColor, '#000000');
});
