import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/watermark-render', () => ({ canWatermark: (t: string) => t !== 'image/gif', drawWatermark: vi.fn(async (b: Blob) => b) }));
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
