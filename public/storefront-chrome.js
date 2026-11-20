import { resolveChrome, safeChromeUrl } from './storefront-chrome-config.js';
const saved=window.CaptainMarineCatalog?.settings?.header_footer;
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
}