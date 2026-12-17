import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); history.replaceState(null, '', '/'); document.body.innerHTML = ''; });

it('restores the shipping address only after the archived entry starts and preserves query and hash', () => {
  history.replaceState(null, '', '/about-us?source=footer#delivery');
  Object.assign(window, { CaptainMarineHostedPath: '/shipping-delivery', CaptainMarineHead: { title: 'Saved shipping title' } });
  document.body.innerHTML = '<main class="about-page"></main>';
  const callbacks: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { callbacks.push(fn); return 1; });
  window.eval(readFileSync('public/shipping.js', 'utf8'));
  expect(location.pathname).toBe('/about-us');
  window.dispatchEvent(new Event('load'));
  while (callbacks.length) callbacks.shift()?.(0);
  expect(location.pathname + location.search + location.hash).toBe('/shipping-delivery?source=footer#delivery');
  expect(document.title).toBe('Saved shipping title');
});