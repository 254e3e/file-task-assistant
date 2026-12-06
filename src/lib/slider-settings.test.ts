// @ts-nocheck
import { describe, expect, it } from 'vitest';
import '../../public/slider-settings.js';
const { resolve } = globalThis.CMSliders;
describe('slider settings', () => {
  it('keeps each slider independent (hero 5s, products 3s)', () => {
    const s = { slider_settings: { hero: { seconds: 5 }, featured_products: { seconds: 3 } } };
    expect(resolve(s, 'hero').seconds).toBe(5);
    expect(resolve(s, 'featured_products').seconds).toBe(3);
  });
  it('falls back to older saved timings and original defaults', () => {
    expect(resolve({ home_products: { product_autoplay: { enabled: false, seconds: 8 } } }, 'featured_products')).toMatchObject({ enabled: false, seconds: 8 });
    expect(resolve({}, 'collections').seconds).toBe(6);
    expect(resolve({}, 'other_rails').seconds).toBe(4.5);
  });
  it('central settings override older ones; manual arrows stay on by default', () => {
    const r = resolve({ hero_slider: { autoplay: true, seconds: 9 }, slider_settings: { hero: { enabled: false } } }, 'hero');
    expect(r).toMatchObject({ enabled: false, seconds: 9, manual: true });
  });
});
