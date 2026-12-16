import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

function bootstrap() {
  let networkCalls = 0;
  const window = {
    CaptainMarineCatalog: { categories: [{ id: 'lighting', name: 'Lighting' }], settings: { currency: 'AED' } },
    fetch: async (_input: RequestInfo | URL, _init?: RequestInit) => { networkCalls++; return Response.json([{ id: 'fresh' }]); },
  };
  const source = readFileSync('public/storefront-performance.js', 'utf8');
  const stop = source.indexOf('  function enhance(image)');
  if (stop < 0) throw new Error('Missing performance fetch boundary');
  runInNewContext(source.slice(0, stop) + '})();', {
    window, location: { href: 'https://captainmarine.test/shop', origin: 'https://captainmarine.test' },
    URL, Response, Request, setTimeout: () => 1, clearTimeout: () => {},
  });
  return { window, calls: () => networkCalls };
}

describe('storefront document bootstrap', () => {
  it('reuses public categories once, then refreshes them from the server', async () => {
    const b = bootstrap();
    const url = '/local-sb/rest/v1/categories?select=*&order=sort_order.asc';
    expect(await (await b.window.fetch(url)).json()).toEqual([{ id: 'lighting', name: 'Lighting' }]);
    expect(b.calls()).toBe(0);
    await b.window.fetch(url);
    expect(b.calls()).toBe(1);
  });
  it('does not replace filtered reads with the full category list', async () => {
    const b = bootstrap();
    await b.window.fetch('/local-sb/rest/v1/categories?select=*&id=eq.lighting');
    expect(b.calls()).toBe(1);
  });
  it('never substitutes document data for a write request', async () => {
    const b = bootstrap();
    await b.window.fetch(new Request('https://captainmarine.test/local-sb/rest/v1/categories?select=*', { method: 'POST' }));
    expect(b.calls()).toBe(1);
  });
  it('reuses document data for the self-hosted catalog address too, but never for other self-hosted tables', async () => {
    const b = bootstrap();
    expect(await (await b.window.fetch('/sb/rest/v1/categories?select=*&order=sort_order.asc')).json()).toEqual([{ id: 'lighting', name: 'Lighting' }]);
    expect(b.calls()).toBe(0);
    await b.window.fetch('/sb/rest/v1/checkout_orders?select=*');
    await b.window.fetch('/sb/rest/v1/checkout_orders?select=*');
    expect(b.calls()).toBe(2);
  });
});
