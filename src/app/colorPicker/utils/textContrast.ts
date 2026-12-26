import type { RGB } from '../models/ColorModels';

const MAX_CHANNEL_VALUE = 255;
const LUMINANCE_OFFSET = 0.05;

function linearChannel(value: number): number {
  const normalized = value / MAX_CHANNEL_VALUE;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

export function getTextContrast({ r, g, b }: RGB) {
  const luminance = 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
  const blackRatio = (luminance + LUMINANCE_OFFSET) / LUMINANCE_OFFSET;
  const whiteRatio = (1 + LUMINANCE_OFFSET) / (luminance + LUMINANCE_OFFSET);
  return blackRatio >= whiteRatio
    ? { textColor: '#000000', label: 'Black text', ratio: blackRatio }
    : { textColor: '#ffffff', label: 'White text', ratio: whiteRatio };
}
