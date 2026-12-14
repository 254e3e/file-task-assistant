import { describe, expect, it } from 'vitest';
import { SIZE_ONLY_VERSION, productImagePaths, readWatermarkSettings, watermarkDefaults, watermarkPlan, watermarkTiles, watermarkVersion } from './watermark';

const v = watermarkVersion(watermarkDefaults);

describe('watermark plan', () => {
  it('covers main, gallery, variation images and their listing copies', () => {
    const p = { id: 'a', image_url: '/uploads/2026-01-01/main.webp', gallery_urls: ['/uploads/2026-01-01/g1.jpg'], variations: [{ image_url: '/uploads/2026-01-01/var.png?x=1' }] };
    const plan = watermarkPlan([p], { '/uploads/2026-01-01/main.webp': [{ url: '/uploads/2026-01-01/main-320w.webp' }] }, {}, v);
    expect(plan.map(f => f.path)).toEqual(['2026-01-01/g1.jpg', '2026-01-01/main-320w.webp', '2026-01-01/main.webp', '2026-01-01/var.png']);
    expect(plan.every(f => f.state === 'pending')).toBe(true);
  });
  it('treats products without the switch as ON and skips already processed files', () => {
    const plan = watermarkPlan([{ image_url: '/uploads/d/a.webp' }], {}, { 'd/a.webp': v }, v);
    expect(plan).toEqual([{ path: 'd/a.webp', state: 'done' }]);
  });
  it('redraws files made with an older look instead of stacking a second watermark', () => {
    expect(watermarkPlan([{ image_url: '/uploads/d/a.webp' }], {}, { 'd/a.webp': 'old' }, v)[0]?.state).toBe('pending');
    expect(watermarkPlan([{ image_url: '/uploads/d/a.webp' }], {}, { 'd/a.webp': `${v}-${SIZE_ONLY_VERSION}` }, v)[0]?.state).toBe('done');
  });
  it('removes watermarks from products switched OFF, unless another ON product shares the image', () => {
    expect(watermarkPlan([{ watermark: false, image_url: '/uploads/d/a.webp' }], {}, { 'd/a.webp': v }, v)[0]?.state).toBe('remove');
    expect(watermarkPlan([{ watermark: false, image_url: '/uploads/d/a.webp' }, { image_url: '/uploads/d/a.webp' }], {}, {}, v)[0]?.state).toBe('pending');
    expect(watermarkPlan([{ watermark: false, image_url: '/uploads/d/b.webp' }], {}, {}, v)[0]?.state).toBe('skip');
  });
  it('leaves animated GIFs and non-upload links alone', () => {
    expect(productImagePaths({ a: '/media/x.jpg', b: 'https://x.com/y.png', c: '/uploads/../x.png' })).toEqual([]);
    expect(watermarkPlan([{ image_url: '/uploads/d/a.gif' }], {}, {}, v)[0]?.state).toBe('skip');
  });
});

describe('watermark settings and layout', () => {
  it('falls back to defaults for missing or invalid values', () => {
    expect(readWatermarkSettings(undefined)).toEqual(watermarkDefaults);
    expect(readWatermarkSettings({ opacity: 5 })).toEqual(watermarkDefaults);
    expect(readWatermarkSettings({ enabled: false }).enabled).toBe(false);
  });
  it('changes version when the look changes but not when only switched off', () => {
    expect(watermarkVersion({ ...watermarkDefaults, opacity: 0.4 })).not.toBe(v);
    expect(watermarkVersion({ ...watermarkDefaults, enabled: false })).toBe(v);
  });
  it('repeats logos across the whole image with the chosen size', () => {
    const { logoW, tiles } = watermarkTiles(1000, 1000, 0.33, watermarkDefaults);
    expect(logoW).toBe(110);
    expect(tiles.length).toBeGreaterThan(8);
    const smaller = watermarkTiles(1000, 1000, 0.33, { ...watermarkDefaults, size: 10 });
    expect(smaller.tiles.length).toBeGreaterThan(tiles.length);
  });
});

it('keeps the approved layout and makes the default watermark darker',()=>{expect(watermarkDefaults).toEqual({enabled:true,opacity:0.6,size:11,spacing:160,rotation:0,tone:'medium'});});

it('accepts lighter and darker percentages and replans all enabled images', () => {
  const old = watermarkVersion({ ...watermarkDefaults, opacity: 0.3 });
  for (const opacity of [0.05, 0.48, 1]) {
    const settings = readWatermarkSettings({ opacity });
    expect(settings.opacity).toBe(opacity);
    expect(watermarkPlan([{ image_url: '/uploads/d/a.png' }, { image_url: '/uploads/d/b.png' }], {}, { 'd/a.png': old, 'd/b.png': old }, watermarkVersion(settings)).every(f => f.state === 'pending')).toBe(true);
  }
});

describe('listing sizes for hosts that cannot resize', () => {
  const vs = watermarkVersion(watermarkDefaults, true);
  it('redraws every picture once on such hosts and keeps the normal version elsewhere', () => {
    expect(vs).not.toBe(v);
    expect(watermarkPlan([{ image_url: '/uploads/d/a.webp' }], {}, { 'd/a.webp': v }, vs, { sizes: true })[0]?.state).toBe('pending');
  });
  it('gives switched-off products and other site pictures listing sizes only, once', () => {
    const plan = watermarkPlan([{ watermark: false, image_url: '/uploads/d/off.webp' }], {}, {}, vs, { sizes: true, otherImages: ['d/slide.png', 'd/anim.gif'] });
    expect(plan).toEqual([{ path: 'd/anim.gif', state: 'skip' }, { path: 'd/off.webp', state: 'pending', sizeOnly: true }, { path: 'd/slide.png', state: 'pending', sizeOnly: true }]);
    const again = watermarkPlan([{ watermark: false, image_url: '/uploads/d/off.webp' }], {}, { 'd/off.webp': SIZE_ONLY_VERSION }, vs, { sizes: true });
    expect(again).toEqual([{ path: 'd/off.webp', state: 'done', sizeOnly: true }]);
  });
  it('still removes the watermark from a product switched off', () => {
    expect(watermarkPlan([{ watermark: false, image_url: '/uploads/d/a.webp' }], {}, { 'd/a.webp': vs }, vs, { sizes: true })[0]?.state).toBe('remove');
  });
  it('ignores other pictures where the host resizes by itself', () => {
    expect(watermarkPlan([], {}, {}, v, { otherImages: ['d/slide.png'] })).toEqual([]);
  });
});

describe('watermark colour', () => {
  it('is always monochrome: old colourful or grey settings read as medium grey', () => {
    expect(readWatermarkSettings({ tone: 'color' }).tone).toBe('medium');
    expect(readWatermarkSettings({ tone: 'gray' }).tone).toBe('medium');
    expect(readWatermarkSettings({}).tone).toBe('medium');
  });
  it('a different grey tone redraws every image', () => {
    expect(watermarkVersion({ ...watermarkDefaults, tone: 'dark' })).not.toBe(watermarkVersion(watermarkDefaults));
  });
});

describe('servers that draw the watermark live (cPanel)', () => {
  const products = [{ id: 'a', image_url: '/uploads/p/a.jpg' }, { id: 'b', image_url: '/uploads/p/b.jpg' }, { id: 'c', image_url: '/uploads/p/c.jpg', watermark: false }];
  const done = { 'p/a.jpg': 'r2-0.3-11-160-0-light', 'p/c.jpg': 'r2-0.3-11-160-0-light' };
  const v = watermarkVersion(watermarkDefaults);
  it('a settings change needs no re-drawing; only new photos and switched-off products need work', () => {
    expect(watermarkPlan(products, {}, done, v, { anyLook: true })).toEqual([
      { path: 'p/a.jpg', state: 'done' }, { path: 'p/b.jpg', state: 'pending' }, { path: 'p/c.jpg', state: 'remove' },
    ]);
  });
  it('elsewhere a settings change still redraws every photo', () => {
    expect(watermarkPlan(products, {}, done, v).find(f => f.path === 'p/a.jpg')?.state).toBe('pending');
  });
});
