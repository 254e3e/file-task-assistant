import { describe, expect, it } from 'vitest';
import { homeDisplayLists, HOME_DISPLAY_FIELD } from './homepage-display';

const categories = [
  { id: 'root-on', parent_id: null, show_on_home: true, sort_order: 2 },
  { id: 'root-off', parent_id: null, show_on_home: false, top_enabled: true, top_order: 5 },
  { id: 'sub-default', parent_id: 'root-on', sort_order: 1 },
  { id: 'sub-off', parent_id: 'root-on', top_enabled: false, show_on_home: true },
];
const products = [{ id: 'b', name: 'B', featured: true }, { id: 'a', name: 'A', featured: true }, { id: 'c', name: 'C', featured: false }];

describe('homepage display lists', () => {
  it('lists only products switched on for the homepage', () => {
    expect(homeDisplayLists(categories, products).products.map(p => p.id)).toEqual(['a', 'b']);
  });
  it('lists only top-level categories with Show on home page on as main categories', () => {
    expect(homeDisplayLists(categories, products).main.map(c => c.id)).toEqual(['root-on']);
  });
  it('lists Top Categories with the same rule the homepage uses', () => {
    expect(homeDisplayLists(categories, products).top.map(c => c.id)).toEqual(['sub-default', 'root-off']);
  });
  it('uses the existing product and category switches, not new ones', () => {
    expect(HOME_DISPLAY_FIELD).toEqual({ top: 'top_enabled', main: 'show_on_home', products: 'featured' });
  });
});
