import { z } from 'zod';
const link = z.string().max(1000).refine(v => !v || (v.startsWith('/') && !v.startsWith('//')) || /^https:\/\//.test(v), 'Use a local path or HTTPS link');
const autoplay = z.object({enabled:z.boolean(),seconds:z.number().int().min(1).max(60)}).default({enabled:true,seconds:5});
export const homeProductsSchema = z.object({
  product_autoplay: autoplay,
  category_autoplay: autoplay,
  sections: z.array(z.object({
    id: z.string().min(1).max(100), title: z.string().min(1).max(120), subtitle: z.string().max(300),
    enabled: z.boolean(), layout: z.enum(['slider','grid']), position: z.enum(['top','lower']),
    count: z.number().int().min(1).max(100), category_ids: z.array(z.string()).max(100),
    source: z.enum(['all','featured','new','best','offers']), tabs: z.boolean(), link,
  })).max(20),
});
export type HomeProducts = z.infer<typeof homeProductsSchema>;
export const homeBrandsSchema = z.object({count:z.number().int().min(1).max(100),brand_ids:z.array(z.string()).max(100)});
export const homeCollectionsSchema = z.array(z.object({title:z.string().min(1).max(200),text:z.string().max(1000),image:link,category:z.string().max(200),button:z.string().max(100),link:link.optional(),product:z.string().max(200).optional()}).passthrough()).max(50);
export const defaultHomeProducts: HomeProducts = { product_autoplay:{enabled:true,seconds:5}, category_autoplay:{enabled:true,seconds:5}, sections: [
  {id:'featured',title:'Featured Products',subtitle:'Popular products trusted by boat owners.',enabled:true,layout:'slider',position:'top',count:10,category_ids:[],source:'featured',tabs:false,link:'/shop'},
  {id:'latest',title:'Latest Marine Products',subtitle:'New Arrivals',enabled:true,layout:'grid',position:'lower',count:10,category_ids:[],source:'new',tabs:true,link:'/shop'},
] };

/** Number of enabled top-of-page product sliders the homepage will show, so the first paint can reserve their room.
 * Mirrors the archived HomeProductSection rule: a featured-only slider without tabs shows only when a visible product is featured. */
export function reservedTopSliders(value: unknown, products: Array<Record<string, unknown>>): number {
  const parsed = homeProductsSchema.safeParse(value);
  const sections = parsed.success ? parsed.data.sections : defaultHomeProducts.sections;
  const anyFeatured = products.some(p => p['featured'] === true && p['hidden'] !== true && !p['_deleted']);
  return sections.filter(s => s.enabled && s.position === 'top' && s.layout === 'slider' && (s.tabs || s.source !== 'featured' || anyFeatured)).length;
}
