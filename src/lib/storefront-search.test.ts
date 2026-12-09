// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const script = readFileSync('public/storefront-search.js', 'utf8');

const products = [
  { name: 'Anchor', slug: 'anchor', price: 300, image_url: '/images/p-anchor.jpg', brand: 'OceanPro', sku: 'IMG-ANCHOR', category_id: 'sub-windlasses' },
  { name: 'Anchor Rope', slug: 'anchor-rope', price: 45, image_url: '/images/p-rope.jpg', brand: 'OceanPro', sku: 'IMG-ROPE', category_id: 'sub-windlasses' },
  { name: 'Chain', slug: 'chain', price: 120, image_url: '/images/p-chain.jpg', brand: 'OceanPro', sku: 'IMG-CHAIN', category_id: 'sub-windlasses', search_keywords: ['Mooring tackle'] },
  { name: 'Fish Finder', slug: 'fish-finder', price: 900, image_url: '/images/p-fish.jpg', brand: 'Navico', sku: 'IMG-FISH', category_id: 'cat-nav' },
];
const categories = [
  { id: 'sub-windlasses', name: 'Windlass & Anchors' },
  { id: 'cat-nav', name: 'Electronics & Navigation' },
];

function mountForm() {
  document.body.innerHTML =
    '<form class="search-form"><input aria-label="Search products" placeholder="Search products, part numbers, brands..."/><button type="submit" aria-label="Search">Go</button></form>';
  window.eval(script);
  return document.querySelector('form.search-form input') as HTMLInputElement;
}

async function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(0);
}

function links(): string[] {
  return Array.from(document.querySelectorAll('.search-suggestions a.search-suggestion')).map(
    (item) => item.getAttribute('href') ?? '',
  );
}

describe('storefront search suggestions', () => {
  afterEach(() => { vi.clearAllTimers(); vi.unstubAllGlobals(); vi.useRealTimers(); });
  beforeEach(() => {
    vi.useFakeTimers();
    // Each test mounts the form directly; avoid observers scheduling scans after jsdom teardown.
    Object.defineProperty(document, 'readyState', { value: 'complete', configurable: true });
    vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } });
    document.body.innerHTML = '';
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve(String(url).includes('categories') ? categories : products),
        } as unknown as Response),
      ),
    );
  });

  it('suggests products as soon as 3 characters are typed', async () => {
    const input = mountForm();
    await type(input, 'an');
    expect(document.querySelector('.search-suggestions')).toBeNull();
    await type(input, 'anc');
    expect(links()).toContain('/product/anchor');
    await type(input, 'anch');
    // Anchor and Anchor Rope match by name; Chain follows because its category is "Windlass & Anchors".
    expect(links()).toEqual(['/product/anchor', '/product/anchor-rope', '/product/chain']);
  });

  it('also matches part numbers, brands and category names', async () => {
    const input = mountForm();
    await type(input, 'img-fish');
    expect(links()).toEqual(['/product/fish-finder']);
    await type(input, 'electronic');
    expect(links()).toEqual(['/product/fish-finder']);
    await type(input, 'oceanpro');
    expect(links()).toEqual(['/product/anchor', '/product/anchor-rope', '/product/chain']);
  });
  it('matches keywords saved for the product', async () => {
    const input = mountForm(); await type(input, 'mooring'); expect(links()).toEqual(['/product/chain']);
  });

  it('says so when nothing matches and still offers the full shop search', async () => {
    const input = mountForm();
    await type(input, 'anchor');
    expect(document.querySelector('.search-suggestions-all')?.getAttribute('href')).toBe('/shop?q=anchor');
    await type(input, 'zzzz');
    expect(links()).toEqual([]);
    expect(document.querySelector('.search-suggestions-empty')?.textContent).toContain('No products found for');
  });

  it('closes the list below 3 characters and on Escape', async () => {
    const input = mountForm();
    await type(input, 'anc');
    expect(document.querySelector('.search-suggestions')).not.toBeNull();
    await type(input, 'an');
    expect(document.querySelector('.search-suggestions')).toBeNull();
    await type(input, 'anc');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.search-suggestions')).toBeNull();
  });

  it('matches Arabic product names in UAE Arabic mode', async () => {
    const input = mountForm();
    (window as unknown as { CaptainMarineLanguage: unknown }).CaptainMarineLanguage = {
      current: () => 'ar-AE',
      translate: (value: string) => ({ Anchor: 'مرساة', 'Anchor Rope': 'حبل مرساة' })[value] ?? value,
    };
    await type(input, 'مرسا');
    expect(links()).toContain('/product/anchor');
  });

  it('moves the highlight with the arrow keys', async () => {
    const input = mountForm();
    await type(input, 'anchor');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    const active = document.querySelectorAll('.search-suggestion[data-active="true"]');
    expect(active).toHaveLength(1);
    expect(active[0]?.getAttribute('href')).toBe('/product/anchor');
  });
  it('returns six relevant matches from a 7000-product catalog', () => {
    mountForm();
    const api = (window as unknown as { CaptainMarineSearch: { buildIndex: (products: unknown[], categories: unknown[]) => unknown[]; suggest: (rows: unknown[], query: string) => { slug: string }[] } }).CaptainMarineSearch;
    const rows = Array.from({ length: 7000 }, (_, i) => ({ ...products[0], name: `Anchor ${i}`, slug: `anchor-${i}` }));
    const hits = api.suggest(api.buildIndex(rows, categories), 'anc');
    expect(hits).toHaveLength(6);
    expect(hits.every(hit => hit.slug.startsWith('anchor-'))).toBe(true);
  });
});

describe('search by code and words', () => {
  // The script starts its own page-scan timers; fake ones are dropped with the test instead of firing after teardown.
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return []; } }); });
  afterEach(() => { vi.clearAllTimers(); vi.unstubAllGlobals(); vi.useRealTimers(); });
  const api = () => {
    window.eval(script);
    return (window as unknown as { CaptainMarineSearch: { buildIndex: (p: unknown[], c: unknown[]) => unknown[]; suggest: (r: unknown[], q: string) => { slug: string }[]; matches: (p: unknown, q: string) => boolean } }).CaptainMarineSearch;
  };
  const catalog = [
    { name: 'Galvanised Anchor Shackle', slug: 'shackle', price: 10, brand: 'Sierra', sku: 'CM-00012', category_id: 'c', variations: [{ id: 'v1', sku: '188005S' }] },
    { name: 'Stainless Bow Roller', slug: 'roller', price: 20, brand: 'Lalizas', sku: 'LZ-4410', category_id: 'c' },
  ];
  it('finds a product by SKU typed without the dash', () => {
    const s = api();
    expect(s.suggest(s.buildIndex(catalog, []), 'cm00012').map(r => r.slug)).toEqual(['shackle']);
  });
  it('finds a product by one of its variation SKUs', () => {
    const s = api();
    expect(s.suggest(s.buildIndex(catalog, []), '188005s').map(r => r.slug)).toEqual(['shackle']);
  });
  it('matches every typed word in any order', () => {
    const s = api();
    expect(s.suggest(s.buildIndex(catalog, []), 'shackle anchor').map(r => r.slug)).toEqual(['shackle']);
  });
  it('the shop list filter uses the same rules', () => {
    const s = api();
    expect(catalog.filter(p => s.matches(p, 'LZ 4410')).map(p => p.slug)).toEqual(['roller']);
    expect(catalog.filter(p => s.matches(p, 'roller stainless')).map(p => p.slug)).toEqual(['roller']);
    expect(catalog.filter(p => s.matches(p, 'zzzz')).length).toBe(0);
  });
});
