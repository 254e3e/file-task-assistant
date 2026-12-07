import { describe, expect, it } from 'vitest';
import { contentBox } from './logo-normalize';

describe('contentBox', () => {
  it('ignores white and transparent margins around the logo', () => {
    const w = 10, h = 6, d = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 2; y <= 3; y++) for (let x = 3; x <= 6; x++) { const i = (y * w + x) * 4; d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; }
    expect(contentBox(d, w, h)).toEqual({ x: 3, y: 2, w: 4, h: 2 });
  });
});
