(function(){
'use strict';
var settings=(window.CaptainMarineCatalog || {}).settings || {},config=window.CaptainMarinePage;
if(!config)return;
var saved=settings['page_'+config.key] || {},values=saved.values || {};
function safe(u,image){return !u || /^\/(?!\/)/.test(u) || /^https:\/\//i.test(u) || (!image && /^(mailto:|tel:)/i.test(u));}
function apply(){
 var root=document.querySelector(config.root);if(!root)return;
 config.fields.forEach(function(f){var el=root.querySelector(f.selector),v=values[f.id];if(!el || typeof v!=='string')return;
 if(f.attribute){if((f.attribute==='src'||f.attribute==='href')&&!safe(v,f.attribute==='src'))return;if(el.getAttribute(f.attribute)!==v)el.setAttribute(f.attribute,v);}
 else{var n=el.childNodes[f.node];if(n&&n.nodeType===3&&n.nodeValue!==v)n.nodeValue=v;}
 });
 if(!root.querySelector('[data-page-sections]')&&saved.sections&&saved.sections.length){var holder=document.createElement('section');holder.className='store-container home-section';holder.dataset.pageSections='true';saved.sections.forEach(function(s){var h=document.createElement('h2'),p=document.createElement('p');h.textContent=s.title;p.textContent=s.text;p.style.whiteSpace='pre-line';holder.append(h,p);});root.appendChild(holder);}
 if(config.key==='contact'){root.querySelectorAll('.sales-whatsapp').forEach(function(a){var c=window.CaptainMarineBusinessContact;if(!c)return;var href='https://wa.me/'+c.whatsappDigits+'?text='+encodeURIComponent('Hello, I have a marine equipment enquiry.');if(a.getAttribute('href')!==href)a.setAttribute('href',href);});}
}
var timer;function schedule(){clearTimeout(timer);timer=setTimeout(apply,100);}
document.addEventListener('DOMContentLoaded',schedule);new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});schedule();
})();
