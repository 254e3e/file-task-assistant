import { navigationItems, type ChromeSettings } from '../../public/storefront-chrome-config.js';
import { escapeHtml } from './storefront-performance';

/** Preserve archived button/icon markup while applying the owner menu before first paint. */
export function headerNavigationMarkup(inner:string,header:ChromeSettings['header'],path:string){
 const originals=[...inner.matchAll(/<(a|button)\b[^]*?<\/\1>/g)].map(m=>m[0]);
 const trigger=originals.find(s=>s.includes('canvas-trigger'))??'';
 const anchors=originals.filter(s=>s.startsWith('<a'));
 const dropdowns=originals.filter(s=>s.startsWith('<button')&&!s.includes('canvas-trigger'));
 const clean=(s:string)=>s.replace(/\s(?:data-status|aria-current)="[^"]*"/g,'').replace(/\bis-active\b/g,'');
 return trigger+navigationItems(header,'header').map(item=>{
  let template=item.kind?dropdowns[item.kind==='brands'?1:0]:anchors.find(s=>s.includes(`href="${escapeHtml(item.url)}"`))??anchors[0];
  if(!template)return '';
  template=clean(template).replace(/<span>[^]*?<\/span>/,'<span>'+escapeHtml(item.label)+'</span>');
  if(!item.kind){template=template.replace(/href="[^"]*"/,'href="'+escapeHtml(item.url)+'"');if(path===item.url)template=template.replace('class="','aria-current="page" class="is-active ');if(/^https:/i.test(item.url))template=template.replace('<a ','<a target="_blank" rel="noopener noreferrer" ');}
  return template;
 }).join('');
}
