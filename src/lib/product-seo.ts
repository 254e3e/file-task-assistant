import { z } from 'zod';

const keywords = z.array(z.string().trim().min(1).max(100)).max(30).default([]);
export const productSeoSchema = z.object({
  seo_title: z.string().trim().max(200).default(''),
  meta_description: z.string().trim().max(500).default(''),
  focus_keyword: z.string().trim().max(100).default(''),
  related_keywords: keywords,
  search_keywords: keywords,
  image_alt: z.string().trim().max(300).default(''),
  seo_description: z.string().trim().max(10000).default(''),
});
export function validateProductSeo(raw: Record<string, unknown>) {
  const result = productSeoSchema.parse(raw);
  return { ...result, related_keywords: [...new Set(result.related_keywords)], search_keywords: [...new Set(result.search_keywords)] };
}
export function plainText(value: unknown) { return String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
export function productMetadata(product: Record<string, any>) {
  return {
    title: product['seo_title'] || `${product['name']} | Captain Marine UAE`,
    description: product['meta_description'] || plainText(product['seo_description'] || product['short_description'] || product['description'] || `Shop ${product['name']} marine equipment from Captain Marine in Dubai, UAE.`).slice(0, 160),
    alt: product['image_alt'] || product['name'],
  };
}
export function seoChecklist(product: Record<string, any>) {
  const m = productMetadata(product), focus = String(product['focus_keyword'] || '').toLowerCase();
  return [
    { label: 'SEO title (30–65 characters)', pass: Boolean(product['seo_title']) && m.title.length >= 30 && m.title.length <= 65 },
    { label: 'Meta description (70–160 characters)', pass: Boolean(product['meta_description']) && m.description.length >= 70 && m.description.length <= 160 },
    { label: 'Focus keyword in title', pass: Boolean(focus) && m.title.toLowerCase().includes(focus) },
    { label: 'Focus keyword in description', pass: Boolean(focus) && m.description.toLowerCase().includes(focus) },
    { label: 'Image alternative text', pass: Boolean(product['image_alt']) },
    { label: 'Product description', pass: plainText(product['seo_description'] || product['description']).length >= 80 },
    { label: 'Search keywords', pass: (product['search_keywords']?.length || 0) > 0 },
    { label: 'Product link name', pass: Boolean(product['slug']) },
  ];
}
/** Deterministic suggestions use the product's own text, never invented specifications. */
export function suggestProductSeo(product: Record<string, any>) {
  const name = plainText(product['name']);
  const source = plainText(product['short_description_plain'] || product['short_description'] || product['description']);
  const focus = String(product['focus_keyword'] || name).slice(0,100);
  const description = `${focus}. ${source}`;
  const cut = (s: string,n: number) => s.length <= n ? s : s.slice(0,n).replace(/\s+\S*$/, '').replace(/[.,;:–-]+$/, '') + '.';
  return {
    focus_keyword: focus,
    seo_title: product['seo_title'] || `${focus} | UAE`,
    meta_description: cut(description,159),
    image_alt: product['image_alt'] || name,
    seo_description: product['seo_description'] || plainText(product['description']),
    search_keywords: [...new Set([...(product['search_keywords'] || []),name,product['brand'],product['sku']].filter(Boolean))].slice(0,30),
    related_keywords: [...new Set([...(product['related_keywords'] || []),focus,product['brand']].filter(Boolean))].slice(0,30),
  };
}
