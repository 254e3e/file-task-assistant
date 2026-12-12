import { expect, it } from 'vitest';
import { readShopFilters, writeShopFilters } from '../../public/shop-filter-state.js';
it('every shop filter survives a copied URL and preserves special collection links', () => {
  const state = { selected: 'engine-parts', brands: ['SIERRA','OXE Diesel'], price: 500, stock: ['in'], rating: 4, sort: 'low', view: 'list', page: 3 };
  const search = writeShopFilters('?anchor_setup=abc&q=engine', state);
  expect(readShopFilters(search)).toEqual(state);
  expect(new URLSearchParams(search).get('anchor_setup')).toBe('abc');
  expect(new URLSearchParams(search).get('q')).toBe('engine');
});
it('category-page overrides can select All and legacy brand links still work', () => {
  expect(readShopFilters('?brand=SIERRA','engines').brands).toEqual(['SIERRA']);
  const state = readShopFilters('', 'engines'); state.selected = '';
  expect(readShopFilters(writeShopFilters('', state, 'engines'), 'engines').selected).toBe('');
});
