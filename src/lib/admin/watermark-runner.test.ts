import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/watermark-render', () => ({ canWatermark: (t: string) => t !== 'image/gif', drawWatermark: vi.fn(async (b: Blob) => b), resizeImage: vi.fn(async (b: Blob, w: number) => (w === 700 ? null : b)) }));
import { drawWatermark } from '@/lib/watermark-render';
import { runWatermarkJobs } from './watermark-runner';
import { watermarkDefaults } from '@/lib/watermark';

const b64 = btoa('RIFF....WEBP');
const fns = (failOn = '') => ({
  source: vi.fn(async ({ data }: { data: { path: string } }) => { if (data.path === failOn) throw new Error('x'); return { type: 'image/webp', base64: b64 }; }),
  save: vi.fn(async () => ({})),
  remove: vi.fn(async () => ({})),
});

describe('watermark batch runner', () => {
  it('processes pending files, removes switched-off ones and counts failures', async () => {
    const f = fns('d/b.webp');
    const r = await runWatermarkJobs([{ path: 'd/a.webp', state: 'pending' }, { path: 'd/b.webp', state: 'pending' }, { path: 'd/c.webp', state: 'remove' }, { path: 'd/z.webp', state: 'done' }], watermarkDefaults, 'v', f);
    expect(r).toEqual({ processed: 1, failed: ['d/b.webp'], removed: 1 });
    expect(f.save).toHaveBeenCalledTimes(1);
    expect(f.remove).toHaveBeenCalledWith({ data: { paths: ['d/c.webp'] } });
  });
  it('stops when paused so a later run can resume', async () => {
    const f = fns();
    const r = await runWatermarkJobs([{ path: 'd/a.webp', state: 'pending' }], watermarkDefaults, 'v', f, { shouldStop: () => true });
    expect(r.processed).toBe(0);
    expect(f.source).not.toHaveBeenCalled();
  });
  it('draws every pending product image with the selected percentage and saved version', async () => {
    vi.mocked(drawWatermark).mockClear();
    const f = fns();
    const settings = { ...watermarkDefaults, opacity: 0.75 };
    await runWatermarkJobs([{ path: 'd/a.webp', state: 'pending' }, { path: 'd/b.webp', state: 'pending' }], settings, 'selected-version', f);
    expect(drawWatermark).toHaveBeenCalledTimes(2);
    expect(drawWatermark).toHaveBeenNthCalledWith(1, expect.any(Blob), settings, 'image/webp');
    expect(drawWatermark).toHaveBeenNthCalledWith(2, expect.any(Blob), settings, 'image/webp');
    expect(f.save).toHaveBeenCalledWith({ data: expect.objectContaining({ version: 'selected-version' }) });
  });
});

describe('listing sizes', () => {
  it('stores watermarked and original listing sizes when the host cannot resize', async () => {
    const f = fns();
    await runWatermarkJobs([{ path: 'd/a.webp', state: 'pending' }], watermarkDefaults, 'v', f, { sizes: true });
    const sent = (f.save.mock.calls[0] as unknown as [{ data: { sizes: { w: number; wm: boolean }[]; base64: string } }])[0].data;
    expect(sent.base64).toBeTruthy();
    expect(sent.sizes.map(s => `${s.w}-${s.wm}`)).toEqual(['200-true', '400-true', '200-false', '400-false']);
  });
  it('sends only sizes, no watermark, for size-only pictures', async () => {
    vi.mocked(drawWatermark).mockClear();
    const f = fns();
    await runWatermarkJobs([{ path: 'd/slide.png', state: 'pending', sizeOnly: true }], watermarkDefaults, 'v', f, { sizes: true });
    expect(drawWatermark).not.toHaveBeenCalled();
    expect(f.save).toHaveBeenCalledWith({ data: expect.objectContaining({ path: 'd/slide.png', version: 'sz1', sizes: expect.any(Array) }) });
    expect((f.save.mock.calls[0] as unknown as [{ data: { base64?: string } }])[0].data.base64).toBeUndefined();
  });
});
