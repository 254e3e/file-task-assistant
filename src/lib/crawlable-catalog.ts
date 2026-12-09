import { escapeHtml } from './storefront-performance';
import { plainText, productMetadata } from './product-seo';
import { productCategories } from './product-options';
import { requiresPriceRequest } from './price-request';
import { catalogPage } from './catalog-pagination';

/** Archived pages hydrate their own UI; no-JS content exposes the same live catalog to crawlers. */
export function crawlableCatalog(catalog: any, path: string, search: URLSearchParams) {
  const product = catalog.products.find((p:any) => `/product/${p.slug}` === path);
  if (product) {
    const meta = productMetadata(product), cat = catalog.categories.find((c:any)=>c.id===product.category_id);
    return `<noscript><main class="store-container product-page reference-product"><p class="crumbs"><a href="/">Home</a> › <a href="/shop">Shop</a>${cat?` › <a href="/category/${escapeHtml(cat.slug)}">${escapeHtml(cat.name)}</a>`:''}</p><div class="product-detail"><div class="gallery-main"><img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(meta.alt)}" width="800" height="800"/></div><div class="detail-info"><h1>${escapeHtml(product.name)}</h1><p>${escapeHtml(product.brand || '')} · SKU: ${escapeHtml(product.sku)}</p><p class="detail-price">${requiresPriceRequest(product) ? 'Price on Request' : 'AED '+Number(product.price).toFixed(2)}</p><p>${product.stock==='out'?'Out of stock':'In stock'}</p><p class="detail-intro">${escapeHtml(plainText(product.seo_description || product.description || product.short_description))}</p></div></div></main></noscript>`;
  }
  const category = catalog.categories.find((c:any)=>`/category/${c.slug}`===path);
  if (!category && path !== '/shop') return '';
  const byId = new Map(catalog.categories.map((c:any)=>[c.id,c]));
  const matches = (id:string) => { const seen=new Set();let current:any=byId.get(id);while(current&&!seen.has(current.id)){if(current.id===category?.id)return true;seen.add(current.id);current=byId.get(current.parent_id);}return false; };
  const term=(search.get('q')||'').toLowerCase(), brand=search.get('brand');
  const products=catalog.products.filter((p:any)=>!p._deleted&&p.hidden!==true&&(!category||productCategories(p).some(matches))&&(!brand||p.brand===brand)&&(!term||[p.name,p.sku,...(p.search_keywords||[])].join(' ').toLowerCase().includes(term)));
  const page=catalogPage(search.get('page')), total=Math.ceil(products.length/24);
  return `<noscript><main class="store-container shopping-page"><h1>${escapeHtml(category?.name || 'All Products')}</h1><div class="product-grid six">${products.slice((page-1)*24,page*24).map((p:any)=>`<article class="product-card"><a href="/product/${escapeHtml(p.slug)}"><img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(productMetadata(p).alt)}" loading="lazy" width="300" height="300"/><h2>${escapeHtml(p.name)}</h2></a><p>${requiresPriceRequest(p) ? 'Price on Request' : 'AED '+Number(p.price).toFixed(2)}</p></article>`).join('')}</div>${total>1?`<nav aria-label="Pagination">${page>1?`<a href="${path}?page=${page-1}">Previous</a>`:''} ${page<total?`<a href="${path}?page=${page+1}">Next</a>`:''}</nav>`:''}</main></noscript>`;
}