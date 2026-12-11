import { z } from 'zod';
type Item = { id: string; category_id?: string; category_ids?: string[] };
export function productCategories(product: Omit<Item, 'id'>) {
  return [...new Set([product.category_id, ...(product.category_ids ?? [])].filter((id): id is string => Boolean(id)))];
}
export function reviewTotals(count: number, rating: number, reviews: { rating: number }[]) {
  const total = count + reviews.length;
  return { reviews: total, rating: total ? (count * rating + reviews.reduce((sum, r) => sum + r.rating, 0)) / total : 0 };
}
export function validateProductOptions(raw: Record<string, any>, categories: {id: string}[], products: Item[]) {
  const ids = z.array(z.string().min(1).max(200)).max(200);
  const category_ids = ids.min(1).parse(productCategories(raw));
  const setup_category_ids = [...new Set(ids.parse(raw['setup_category_ids'] ?? []))];
  const setup_product_ids = [...new Set(ids.parse(raw['setup_product_ids'] ?? []))];
  const related_category_ids = [...new Set(ids.parse(raw['related_category_ids'] ?? []))];
  const related_product_ids = [...new Set(ids.parse(raw['related_product_ids'] ?? []))];
  const cat = new Set(categories.map(c => c.id)), prod = new Set(products.map(p => p.id));
  if ([...category_ids, ...setup_category_ids, ...related_category_ids].some(id => !cat.has(id))) throw new Error('Choose existing categories.');
  if (related_product_ids.some(id => id === raw['id'] || !prod.has(id))) throw new Error('Choose other existing related products.');
  if (setup_product_ids.some(id => id === raw['id'] || !prod.has(id))) throw new Error('Choose other existing setup products.');
  const gallery_urls = z.array(z.string().max(2000).refine(v => /^\/(?!\/)/.test(v) || /^https:\/\//.test(v), 'Use a secure image link.')).max(30).parse(raw['gallery_urls'] ?? []);
  const manual_review_count = z.coerce.number().int().min(0).max(1000000).parse(raw['manual_review_count'] ?? 0);
  const manual_rating = z.coerce.number().min(0).max(5).parse(raw['manual_rating'] ?? 0);
  return {related_configured: raw['related_configured'] === true, related_category_ids, related_product_ids, setup_configured: true, category_id: category_ids[0], category_ids, setup_category_ids, setup_product_ids, gallery_urls, manual_review_count, manual_rating};
}