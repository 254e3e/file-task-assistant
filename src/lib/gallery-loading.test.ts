import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

it('updates resized gallery candidates immediately when another picture is selected', async () => {
  const observers: MutationObserver[] = [];
  const NativeObserver = window.MutationObserver;
  vi.stubGlobal('MutationObserver', class extends NativeObserver {
    constructor(callback: MutationCallback) { super(callback); observers.push(this); }
  });
  vi.stubGlobal('fetch', vi.fn());
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0));
  Object.assign(window, { CaptainMarineImages: {} });
  document.body.innerHTML = '<div class="gallery-layout"><div class="gallery-thumbnails"><img src="/uploads/restored-2026-12-01/first.jpeg"><img src="/uploads/restored-2026-12-01/second.jpeg"></div><div class="gallery-main"><img src="/uploads/restored-2026-12-01/first.jpeg"></div></div>';
  window.eval(readFileSync('public/storefront-performance.js', 'utf8'));
  document.dispatchEvent(new Event('DOMContentLoaded'));
  const image = document.querySelector<HTMLImageElement>('.gallery-main img');
  if (!image) throw new Error('Gallery image missing');
  expect(image.srcset).toContain('first.jpeg?w=700');
  image.setAttribute('src', '/uploads/restored-2026-12-01/second.jpeg');
  await new Promise(resolve => setTimeout(resolve, 10));
  expect(image.srcset).toContain('second.jpeg?w=700');
  expect(image.srcset).not.toContain('first.jpeg');
  image.setAttribute('src', '/images/custom.png');
  await new Promise(resolve => setTimeout(resolve, 10));
  expect(image.srcset).toBe('');
  observers.forEach(observer => observer.disconnect());
  await new Promise(resolve => setTimeout(resolve, 10));
  vi.unstubAllGlobals();
});