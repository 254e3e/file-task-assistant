// One URL contract shared by every archived product listing.
export function readShopFilters(search, category = '', brand = '') {
  const p = new URLSearchParams(search);
  const number = (key, fallback) => { const value = p.get(key); return value !== null && Number.isFinite(+value) ? +value : fallback; };
  return { selected: p.get('category') ?? category, brands: p.has('brands') ? p.getAll('brands').filter(Boolean) : (p.get('brand') || brand ? [p.get('brand') || brand] : []), price: p.has('max_price') ? Math.max(0, number('max_price', 0)) : null, stock: p.getAll('stock').filter(v => ['in','out'].includes(v)), rating: [0,3,4,5].includes(number('rating',0)) ? number('rating',0) : 0, sort: ['popularity','rating','low','high'].includes(p.get('sort')) ? p.get('sort') : 'popularity', view: p.get('view') === 'list' ? 'list' : 'grid', page: Math.max(1, Math.floor(number('page',1))) };
}
export function writeShopFilters(search, state, category = '') {
  const p = new URLSearchParams(search);
  for (const key of ['category','brand','brands','max_price','stock','rating','sort','view','page']) p.delete(key);
  if (state.selected !== category) p.set('category', state.selected);
  for (const brand of state.brands) p.append('brands', brand);
  if (state.price !== null) p.set('max_price', String(state.price));
  for (const stock of state.stock) p.append('stock', stock);
  if (state.rating) p.set('rating', String(state.rating));
  if (state.sort !== 'popularity') p.set('sort', state.sort);
  if (state.view !== 'grid') p.set('view', state.view);
  if (state.page > 1) p.set('page', String(state.page));
  return p.toString();
}
