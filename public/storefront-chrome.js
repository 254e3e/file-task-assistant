import { resolveChrome, safeChromeUrl, socialBadge } from './storefront-chrome-config.js?v=20261210';
const saved=window.CaptainMarineCatalog?.settings?.header_footer||{};
if(saved){
 const {header:h,footer:f}=resolveChrome(saved);
 const text=(el,value)=>{if(el&&typeof value==='string'&&el.textContent!==value)el.textContent=value;};
 const image=(el,url,alt)=>{if(!el)return;if(url&&safeChromeUrl(url)&&el.getAttribute('src')!==url){el.removeAttribute('srcset');el.setAttribute('src',url);}if(alt&&el.alt!==alt)el.alt=alt;};
 function links(column,list){
  if(!column||!Array.isArray(list))return;
  const contact=window.CaptainMarineBusinessContact;
  const items=list.filter(x=>safeChromeUrl(x.url)).map(x=>({label:x.label,url:x.url||'https://wa.me/'+(contact?.whatsappDigits||'')}));
  const signature=JSON.stringify(items);
  if(column.dataset.chromeLinks===signature&&column.querySelectorAll(':scope > a').length===items.length)return;
  column.querySelectorAll(':scope > a').forEach(a=>a.remove());
  items.forEach(x=>{const a=document.createElement('a');a.textContent=x.label;a.href=x.url;column.append(a);});column.dataset.chromeLinks=signature;
 }
 function apply(){
  const root=document.querySelector('header');
  if(root){const strip=root.querySelector('.top-strip');if(strip){strip.hidden=!h.show_topbar;strip.style.display=h.show_topbar?'':'none';}
   image(root.querySelector('.brand img'),h.logo,h.logo_alt);
   const search=root.querySelector('.search-form input');if(search&&search.placeholder!==h.search)search.placeholder=h.search;
   text(root.querySelector('.cm-tb-ship span'),h.shipping);text(root.querySelector('.cm-tb-wa span'),h.whatsapp_label);text(root.querySelector('.cm-tb-quote span'),h.quote_label);
   const quote=root.querySelector('.cm-tb-quote');if(quote&&safeChromeUrl(h.quote_link)&&quote.getAttribute('href')!==h.quote_link)quote.setAttribute('href',h.quote_link);
   const nav=root.querySelector('.navigation-inner');if(nav){const items=Array.from(nav.children).filter(e=>!e.classList.contains('canvas-trigger'));[h.home_label,h.shop_label,h.categories_label,h.brands_label].forEach((label,i)=>text(items[i]?.querySelector('span'),label));}
  }
  const footer=document.querySelector('.ref-footer');if(!footer)return;
  image(footer.querySelector('.brand img'),f.logo||h.logo,h.logo_alt);text(footer.querySelector('.footer-brand p'),f.description);
  const columns=footer.querySelector('.footer-main')?.children;
  text(columns?.[1]?.querySelector('h3'),f.quick_title);text(columns?.[2]?.querySelector('h3'),f.service_title);text(footer.querySelector('.footer-contact h3'),f.contact_title);
  links(columns?.[1],f.quick_links);links(columns?.[2],f.service_links);
  const bottom=footer.querySelector('.footer-bottom');text(bottom?.children[0],f.copyright);text(bottom?.children[1],f.credit);
 }
 let timer;const schedule=()=>{clearTimeout(timer);timer=setTimeout(apply,180);};
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});schedule();
}{
 const {footer:bf}=resolveChrome(saved||undefined);
 // Social icons always show; their link comes from the badge or Admin > Contact & social (read at render time, since the catalog may load later). No https link = icon shown but not clickable.
 function badgeGroups(){const socialLinks=window.CaptainMarineCatalog?.settings?.contact||{};return bf.badges_show===false?[]:(bf.badge_groups||[]).map((g,index)=>{const items=(g.items||[]).filter(x=>x&&x.enabled!==false&&x.image&&safeChromeUrl(x.image)).map(x=>socialBadge(x,socialLinks)).map(x=>x.social||safeChromeUrl(x.url||'')?x:{...x,url:''});return{title:String(g.title||''),index,social:items.some(x=>x.social),items};}).filter(g=>g.items.length);}
 function renderBadges(){
  const groups=badgeGroups();const signature=JSON.stringify(groups);
  const footer=document.querySelector('.ref-footer');if(!footer)return;
  let box=footer.querySelector(':scope > .cm-footer-badges');
  if(!groups.length){box?.remove();return;}
  const bottom=footer.querySelector(':scope > .footer-bottom');
  if(box&&box.dataset.sig===signature&&(!bottom||box.nextElementSibling===bottom))return;
  if(!box){box=document.createElement('div');box.className='cm-footer-badges';}
  box.dataset.sig=signature;box.replaceChildren();
  const inner=document.createElement('div');inner.className='cm-footer-badges-inner store-container';inner.style.setProperty('--cm-badge-cols',String(groups.length));
  groups.forEach((g,gi)=>{
   const col=document.createElement('section');col.className='cm-badge-group';col.dataset.group=String(g.index);
   if(g.title){const h=document.createElement('h3');h.textContent=g.title;col.append(h);}
   const row=document.createElement('div');row.className='cm-badge-row';
   g.items.forEach(x=>{
    const img=document.createElement('img');img.src=x.image;img.alt=x.label||'';img.loading='lazy';img.decoding='async';img.width=56;img.height=32;img.addEventListener('error',()=>{const holder=img.parentElement;if(holder)holder.style.display='none';},{once:true});
    let el;
    if(x.url){el=document.createElement('a');el.href=x.url;if(/^https:/i.test(x.url)){el.target='_blank';el.rel='noopener noreferrer';}el.setAttribute('aria-label',x.label||x.url);}
    else{el=document.createElement('span');if(x.label)el.title=x.label;}
    el.className='cm-badge'+(x.social?' cm-social-badge':'');el.append(img);row.append(el);
   });
   col.append(row);inner.append(col);
  });
  box.append(inner);
  if(bottom)footer.insertBefore(box,bottom);else footer.append(box);
 }
 let bt;new MutationObserver(()=>{clearTimeout(bt);bt=setTimeout(renderBadges,120);}).observe(document.documentElement,{childList:true,subtree:true});renderBadges();
}
