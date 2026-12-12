import { afterEach, expect, it, vi } from 'vitest';
import { prepareImageUpload } from './image-upload';
afterEach(() => vi.restoreAllMocks());
it('sends a smaller WebP main image instead of a large camera original', async () => {
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 4000, height: 2000, close: vi.fn() }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['compressed'], { type: 'image/webp' })));
  const result = await prepareImageUpload(new File([new Uint8Array(6 * 1024 * 1024)], 'camera.jpg', { type: 'image/jpeg' }));
  expect(result.type).toBe('image/webp');
  expect(result.base64.length).toBeLessThan(100);
  expect(result.variants?.map(v => v.width)).toEqual([320,800,1600]);
  vi.unstubAllGlobals();
});
it('preserves animated GIFs and refuses oversized GIF originals', async () => {
  const file = new File(['GIF89a'], 'animated.gif', { type: 'image/gif' });
  expect((await prepareImageUpload(file)).type).toBe('image/gif');
  await expect(prepareImageUpload(new File([new Uint8Array(6 * 1024 * 1024)], 'large.gif', { type: 'image/gif' }))).rejects.toThrow('Animated GIF');
});