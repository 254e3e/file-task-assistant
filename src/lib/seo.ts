import { ICON_VERSION, withBrandIcons } from '@/lib/brand-icons';
import { escapeHtml, imageAssets } from './storefront-performance';
import { plainText, productMetadata } from './product-seo';
import { resolveBusinessContact } from './business-contact';
import { requiresPriceRequest } from './price-request';
import { catalogPage } from './catalog-pagination';

export function seoBase(seo: any, contact?: any) {
  const candidate = seo?.base_url || resolveBusinessContact(contact).public_url;
  return /^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(candidate) ? candidate.replace(/\/$/, '') : '';
}
export function privatePage(path: string) { return /^\/(cart|checkout|my-account|auth|reset-password|wishlist|compare|admin|api)(\/|$)/.test(path); }
export function applySeo(html: string, path: string, seo: any, product?: any, catalog?: any, search = new URLSearchParams()) {
  const entry = seo?.entries?.[path] || {}, base = seoBase(seo, catalog?.site_settings?.find((r: any) => r.key === 'contact')?.value);
  const category = catalog?.categories?.find((c: any) => `/category/${c.slug}` === path);
  const titles: Record<string, string> = {'/':'Captain Marine | Marine Equipment & Spare Parts Dubai, UAE','/shop':'Marine Equipment, Boat Accessories & Parts | Captain Marine UAE','/categories':'Marine Equipment Categories | Captain Marine UAE','/brands':'Marine Brands | Captain Marine UAE','/contact':'Contact Captain Marine | Dubai Maritime City','/about-us':'About Captain Marine | Dubai, UAE','/get-a-quote':'Marine Equipment Quotation | Captain Marine UAE','/service-warranty':'Service & Warranty | Captain Marine UAE','/privacy-policy':'Privacy Policy | Captain Marine UAE','/shipping-delivery':'Shipping & Delivery | Captain Marine UAE'};
  const descriptions: Record<string, string> = {
    '/': 'Marine equipment, boat accessories, engines, lighting and genuine spare parts from Captain Marine Hardware Trading FZE in Dubai, UAE.',
    '/shop': 'Shop marine spare parts, boat accessories, hardware, pumps, electrical equipment and lighting from Captain Marine in Dubai, UAE.',
    '/categories': 'Browse marine engines, boat hardware, navigation, lighting, pumps, safety equipment and spare parts by category at Captain Marine UAE.',
    '/brands': 'Browse Captain Marine’s marine equipment brands and find boat accessories, engine parts, hardware and electrical equipment in Dubai, UAE.',
    '/about-us': 'Learn about Captain Marine Hardware Trading FZE and its marine equipment, boat accessories and spare parts business in Dubai, UAE.',
    '/contact': 'Contact Captain Marine in Dubai Maritime City for marine equipment, spare parts, boat accessories and product enquiries.',
  };
  const productMeta = product ? productMetadata(product) : null;
  const page = catalogPage(search.get('page'));
  const suffix = page > 1 ? ` — Page ${page}` : '';
  const savedTitle = typeof entry.title === 'string' ? entry.title.replace(/Genuine Marine/g,'Captain Marine UAE') : entry.title;
  const title = (productMeta?.title || savedTitle || (category ? `${category.name} | Captain Marine UAE` : titles[path]) || `${path.split('/').filter(Boolean).join(' ').replace(/-/g,' ')} | Captain Marine UAE`) + suffix;
  const description = productMeta?.description || entry.description || (category ? plainText(category.description) || `Shop ${category.name} for boats and yachts from Captain Marine in Dubai, UAE.` : descriptions[path] || `Captain Marine ${titles[path]?.split(' | ')[0] || path.slice(1).replace(/-/g,' ')}: marine equipment and customer services in Dubai, UAE.`);
  const meta = (name: string, value: string, property = false) => {
    const attr = property ? 'property' : 'name';
    html = html.replace(new RegExp(`<meta\\b[^>]*${attr}=["']${name}["'][^>]*>`, 'gi'), '');
    html = html.replace('</head>', `<meta ${attr}="${name}" content="${escapeHtml(value)}"/></head>`);
  };
  html = html.replace(/<title>[^]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  meta('description', description); meta('og:title', product ? title : entry.og_title || title, true); meta('og:description', entry.og_description || description, true);
  meta('og:type', product ? 'product' : 'website', true); meta('twitter:card', 'summary_large_image'); meta('og:locale', 'en_AE', true);
  meta('twitter:title', title); meta('twitter:description', description); meta('og:site_name', 'Captain Marine UAE', true);
  const canonical = `${base}${path}${page > 1 ? `?page=${page}` : ''}`;
  html = html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, '');
  html = html.replace('</head>', `<link rel="canonical" href="${escapeHtml(canonical)}"/></head>`);
  meta('og:url', canonical, true);
  meta('robots', privatePage(path) || product?.hidden === true || category?.hidden === true || ['q','brand','sort','stock'].some(k => search.has(k)) ? 'noindex,follow' : 'index,follow');
  html = withBrandIcons(html);
  const imagePath = product?.image_url;
  // Share only the product image actually shown; avoid the original oversized file.
  const image = imagePath ? (imageAssets[imagePath]?.thumb?.url || imageAssets[imagePath]?.display.url || imagePath) : '';
  html = html.replace(/<meta\b[^>]*(?:property=["']og:image["']|name=["']twitter:image["'])[^>]*>/gi, '');
  // Pages without a product photo share the official Captain Marine icon, never a host's default preview image.
  const shareImage = image || `/icon-512.png?v=${ICON_VERSION}`;
  if (shareImage && base) {
    const absolute = /^https:\/\//.test(shareImage) ? shareImage : `${base}${shareImage}`;
    meta('og:image', absolute, true); meta('twitter:image', absolute);
  }
  const schemas: any[] = [];
  if (path === '/' && base) {
    const contact = resolveBusinessContact(catalog?.site_settings?.find((r: any) => r.key === 'contact')?.value);
    schemas.push({'@context':'https://schema.org','@type':['Store','LocalBusiness','Organization'],'@id':base+'/#organization',name:'Captain Marine',url:base,logo:base+'/images/captain-marine-logo.jpg',email:contact.email,telephone:contact.whatsapp,address:{'@type':'PostalAddress',streetAddress:contact.address,addressLocality:'Dubai',addressCountry:'AE'}});
    schemas.push({'@context':'https://schema.org','@type':'WebSite','@id':base+'/#website',name:'Captain Marine',url:base,publisher:{'@id':base+'/#organization'}});
  }
  if (product && base) {
    const structured: any = {'@context':'https://schema.org','@type':'Product',name:product.name,sku:product.sku,description:plainText(product.seo_description || product.description || product.short_description),image:image ? (/^https:\/\//.test(image) ? image : base+image) : undefined,offers:{'@type':'Offer',priceCurrency:'AED',price:Number(product.price),url:canonical,availability:product.stock==='out'?'https://schema.org/OutOfStock':'https://schema.org/InStock'}};
    if (requiresPriceRequest(product) || !Number.isFinite(Number(product.price))) delete structured.offers;
    structured['@id'] = canonical + '#product';
    if (product.brand) structured.brand = {'@type':'Brand',name:product.brand};
    // Imported/manual totals are not evidence of real review records.
    const reviews = (catalog?.product_reviews || []).filter((r:any) => r.product_id === product.id && r.approved === true);
    if (reviews.length && Number(product.manual_review_count || 0) === 0) structured.aggregateRating = {'@type':'AggregateRating',ratingValue:reviews.reduce((s:number,r:any)=>s+Number(r.rating),0)/reviews.length,reviewCount:reviews.length};
    if (reviews.length) structured.review = reviews.slice(0,10).map((r:any)=>({'@type':'Review',author:{'@type':'Person',name:r.customer_name},reviewRating:{'@type':'Rating',ratingValue:r.rating,bestRating:5},reviewBody:r.review_text}));
    schemas.push(structured);
  }
  if ((product || category) && base) {
    const crumbs = [{name:'Home',url:base},{name:'Shop',url:base+'/shop'}];
    if (product) { const c = catalog?.categories?.find((c:any)=>c.id===product.category_id); if(c) crumbs.push({name:c.name,url:base+'/category/'+c.slug}); }
    crumbs.push({name:product?.name || category.name,url:canonical});
    schemas.push({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.name,item:c.url}))});
  }
  html = html.replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[^]*?<\/script>/gi, '');
  html = html.replace('</head>', schemas.map(s=>`<script type="application/ld+json">${JSON.stringify(s).replace(/</g,'\\u003c')}</script>`).join('')+'</head>');
  // The archived router has old head values. Keep the served page's exact head
  // during hydration; the browser add-on only reasserts it at this same path.
  html = html.replace('</head>', `<script>window.CaptainMarineHead=${JSON.stringify({path,title,description,canonical}).replace(/</g,'\\u003c')};</script></head>`);
  return html;
}
export function sitemapXml(base: string, paths: string[]) { return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...new Set(paths)].filter(p=>!privatePage(p)).map(p=>`<url><loc>${escapeHtml(base+p)}</loc></url>`).join('')+'</urlset>'; }