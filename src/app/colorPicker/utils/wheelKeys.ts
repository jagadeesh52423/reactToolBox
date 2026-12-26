import type { HSV } from '../models/ColorModels';

/** Arrow keys on the color wheel: left/right turn the hue, up/down move the saturation. */
export function stepWheel(hsv: HSV, key: string, large: boolean): HSV | null {
  const step = large ? 10 : 1;
  const turn = (by: number) => ({ ...hsv, h: (hsv.h + by + 360) % 360 });
  const move = (by: number) => ({ ...hsv, s: Math.min(100, Math.max(0, hsv.s + by)) });

  switch (key) {
    case 'ArrowLeft': return turn(-step);
    case 'ArrowRight': return turn(step);
    case 'ArrowDown': return move(-step);
    case 'ArrowUp': return move(step);
    default: return null;
  }
}
