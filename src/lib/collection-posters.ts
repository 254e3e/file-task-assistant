import { anchorProducts } from './catalog-selections';
type Row = Record<string, any>;
/** Compose each configured collection. An uploaded slide image always wins; otherwise genuine catalog images are used. Every saved slide is shown. */
export function collectionPosters(slides: Row[], products: Row[], categories: Row[]) {
 return slides.filter(s => s && (String(s['title']||'').trim() || s['image'] || s['category'])).map(slide => {
  const category = categories.find(c => c['slug'] === slide['category'] || c['id'] === slide['category']);
  const ownLink = String(slide['link']||'').trim();
  const link = ownLink || (slide['product'] ? '/product/'+encodeURIComponent(slide['product']) : category ? '/category/'+encodeURIComponent(category['slug']) : '/shop');
  const raw = String(slide['image']||'').trim();
  // The bundled starter pictures (/media/collection-*) are replaced by real product photos; any picture the owner uploads is shown as-is.
  const image = /^\/media\/collection-/.test(raw) ? '' : raw;
  if (image) return {...slide,category:category?.['slug']||'',link,photos:[{src:image,name:String(slide['title']||''),sku:''}],custom:true};
  const photos: {src:string;name:string;sku:string}[] = [];
  if (category) {
   const family = anchorProducts({id:'__collection__',setup_category_ids:[category['id']]},products as Array<Row & {id:string}>,categories as Array<Row & {id:string}>);
   const seen = new Set<string>(), branches = new Set<string>();
   const sorted = [...family].sort((a,b) => Number(Boolean(b['image_url']))-Number(Boolean(a['image_url'])));
   for (const p of sorted) { const src = String(p['image_url']||''); if(!src||seen.has(src)||branches.has(p['category_id']))continue;seen.add(src);branches.add(p['category_id']);photos.push({src,name:String(p['name']),sku:String(p['sku']||'')});if(photos.length===5)break; }
   for(const p of sorted){const src=String(p['image_url']||'');if(photos.length===5)break;if(!src||seen.has(src))continue;seen.add(src);photos.push({src,name:String(p['name']),sku:String(p['sku']||'')});}
  }
  return {...slide,category:category?.['slug']||'',link,photos};
 });
}
