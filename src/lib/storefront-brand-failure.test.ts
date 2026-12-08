// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

it('attempts a missing product logo once instead of repeatedly remounting it', async () => {
  vi.useFakeTimers();
  window.history.replaceState({}, '', '/product/test');
  document.body.innerHTML = '<main class="product-page"><div class="detail-info"><div class="detail-brand">Blue-Airco</div><div class="detail-rating"><span>SKU: Test</span></div></div></main>';
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => [{ name: 'Blue-Airco', logo_url: '/missing.png' }] }));
  let callback: MutationCallback | undefined;
  vi.stubGlobal('MutationObserver', class { constructor(cb: MutationCallback) { callback = cb; } observe() {} disconnect() {} });
  window.eval(readFileSync('public/storefront-brands.js', 'utf8'));
  document.dispatchEvent(new Event('DOMContentLoaded'));
  await vi.advanceTimersByTimeAsync(1);
  const image = document.querySelector('.cmb-product-brand img');
  expect(image).not.toBeNull();
  image?.dispatchEvent(new Event('error'));
  for (let i = 0; i < 5; i++) {
    callback?.([], {} as MutationObserver);
    await vi.advanceTimersByTimeAsync(250);
    expect(document.querySelector('.cmb-product-brand img')).toBeNull();
  }
});