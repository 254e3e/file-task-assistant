import { anchorProducts } from './catalog-selections';
type Row = Record<string, any>;
/** Compose each configured collection from genuine catalog images, never invented products. */
export function collectionPosters(slides: Row[], products: Row[], categories: Row[]) {
 return slides.map(slide => {
  const category = categories.find(c => c['slug'] === slide['category'] || c['id'] === slide['category']);
  if (!category) return null;
  const family = anchorProducts({id:'__collection__',setup_category_ids:[category['id']]},products as Array<Row & {id:string}>,categories as Array<Row & {id:string}>);
  const seen = new Set<string>(), branches = new Set<string>();
  const sorted = [...family].sort((a,b) => Number(Boolean(b['image_url']))-Number(Boolean(a['image_url'])));
  const photos: {src:string;name:string;sku:string}[] = [];
  for (const p of sorted) { const src = String(p['image_url']||''); if(!src||seen.has(src)||branches.has(p['category_id']))continue;seen.add(src);branches.add(p['category_id']);photos.push({src,name:String(p['name']),sku:String(p['sku']||'')});if(photos.length===3)break; }
  for(const p of sorted){const src=String(p['image_url']||'');if(photos.length===3)break;if(!src||seen.has(src))continue;seen.add(src);photos.push({src,name:String(p['name']),sku:String(p['sku']||'')});}
  return {...slide,category:category['slug'],link:'/category/'+encodeURIComponent(category['slug']),product:'',photos};
 }).filter((s):s is NonNullable<typeof s>=>s!==null);
}
