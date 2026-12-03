import { createFileRoute } from '@tanstack/react-router';
import { loadCatalog } from '@/lib/catalog-store';
import { productVariations } from '@/lib/product-variations';

// Public storefront read: option lists and prices of variable products (already public catalog data).
export const Route = createFileRoute('/api/product-variations')({
  server: { handlers: { GET: async ({ request }) => {
    const slug = new URL(request.url).searchParams.get('slug')?.slice(0, 300) ?? '';
    const cat = await loadCatalog();
    const headers = { 'Cache-Control': 'no-store' };
    if (!slug) return Response.json({ slugs: cat.products.filter(p => productVariations(p).length).map(p => String(p['slug'])) }, { headers });
    const p = cat.products.find(x => x['slug'] === slug);
    if (!p) return Response.json({ variations: [] }, { status: 404, headers });
    return Response.json({ id: String(p['id']), name: String(p['name']), slug: String(p['slug']), image_url: p['image_url'] ?? '', brand: p['brand'] ?? '', category_id: p['category_id'] ?? '', stock: p['stock'] ?? 'in', variations: productVariations(p) }, { headers });
  } } },
});
