import { createFileRoute } from '@tanstack/react-router';
import { loadCatalog, setting } from '@/lib/catalog-store';
import { productVariations, publicVariations, storedVariations } from '@/lib/product-variations';
import { ATTRIBUTES_SETTING, attributeLabel, findAttribute, globalAttributes } from '@/lib/product-attributes';

// Public storefront read: option lists, prices, images and stock labels of variable products (already public catalog data; exact counts stay private).
export const Route = createFileRoute('/api/product-variations')({
  server: { handlers: { GET: async ({ request }) => {
    const slug = new URL(request.url).searchParams.get('slug')?.slice(0, 300) ?? '';
    const cat = await loadCatalog();
    const headers = { 'Cache-Control': 'no-store' };
    if (!slug) return Response.json({ slugs: cat.products.filter(p => productVariations(p).length).map(p => String(p['slug'])) }, { headers });
    const p = cat.products.find(x => x['slug'] === slug);
    if (!p) return Response.json({ variations: [] }, { status: 404, headers });
    const variations = publicVariations(p);
    const global = globalAttributes(setting(cat, ATTRIBUTES_SETTING));
    // Attribute order and value order follow the product's chosen attributes, then the global value order.
    const chosen: { name: string; values: string[] }[] = Array.isArray(p['product_attributes']) ? p['product_attributes'].filter((a: any) => a?.variation !== false) : [];
    const names: string[] = [];
    for (const a of chosen) if (!names.includes(a.name)) names.push(a.name);
    for (const v of storedVariations(p)) for (const a of v.attributes) if (!names.includes(a.name)) names.push(a.name);
    const attributes = names.map(name => {
      const g = findAttribute(global, name);
      const used = [...new Set(variations.flatMap(v => v.attributes.filter(a => a.name === name).map(a => a.value)))];
      const order = [...(chosen.find(a => a.name === name)?.values ?? []), ...(g?.terms.map(t => t.name) ?? [])];
      used.sort((a, b) => { const ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib); });
      return { name, label: g ? attributeLabel(g) : name, display: g?.display ?? 'buttons', values: used.map(value => ({ value, color: g?.terms.find(t => t.name.toLowerCase() === value.toLowerCase())?.color ?? '' })) };
    }).filter(a => a.values.length);
    const defaults = Array.isArray(p['default_attributes']) ? p['default_attributes'] : [];
    return Response.json({ id: String(p['id']), name: String(p['name']), slug: String(p['slug']), price: Number(p['price']), price_on_request: p['price_on_request'] === true, image_url: p['image_url'] ?? '', brand: p['brand'] ?? '', category_id: p['category_id'] ?? '', stock: p['stock'] ?? 'in', variable: productVariations(p).length > 0, attributes, default_attributes: defaults, variations }, { headers });
  } } },
});
