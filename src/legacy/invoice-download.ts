import { jsPDF } from 'jspdf';
import { proformaModel, PROFORMA_NOTICE } from './proforma-model';
type InvoiceElement = HTMLElement & { __cmOrder?: Record<string, unknown> };
type SiteWindow = Window & { CaptainMarineBusinessContact?: Record<string, string>; CaptainMarineCatalog?: { settings?: Record<string, unknown> }; CaptainMarineInvoice?: { download: () => Promise<void> } };
const site = window as SiteWindow;
let current: InvoiceElement | null = null, ready: Blob | null = null, filename = '', busy = false, signature = '';
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] ?? c));
const human = (v: string) => v.replace(/[_-]/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
function company() {
 const contact = site.CaptainMarineBusinessContact || {};
 const logo = document.querySelector<HTMLImageElement>('.ref-footer .brand img, header .brand img')?.src || '';
 return { name: 'Captain Marine Hardware Trading FZE', logo, address:contact['address'] || '', email:contact['email'] || '', phone:contact['whatsapp'] || '', web:contact['public_url'] || '' };
}
function render(invoice: InvoiceElement) {
 const order=invoice.__cmOrder;if(!order)return;
 const m=proformaModel(order), c=company();
 const money=(n:number)=>`${m.currency} ${n.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
 const date=Number.isNaN(Date.parse(m.date))?m.date:new Date(m.date).toLocaleDateString('en-GB');
 const totals=[['Subtotal',money(m.subtotal)],['Shipping / Delivery',m.quote?'To be quoted':money(m.shippingFee)],...(m.discount?[['Discount','− '+money(m.discount)]]:[]),...(m.vat?[['VAT',money(m.vat)]]:[]),['Grand Total',money(m.total)]];
 invoice.classList.add('cm-proforma');
 invoice.innerHTML=`<div class="pi-header"><div class="pi-brand">${c.logo?`<img src="${esc(c.logo)}" alt="Captain Marine">`:''}<p><strong>${esc(c.name)}</strong><br>${esc(c.address)}<br>${esc(c.phone)} · ${esc(c.email)}<br>${esc(c.web)}</p></div><div class="pi-title"><h2>PROFORMA INVOICE</h2><p>Order Acknowledgement</p><p><strong>${esc(m.number)}</strong><br>Issue Date: ${esc(date)}<br>Order Reference: ${esc(m.reference)}<br>Order Status: ${esc(human(m.status))}</p></div></div><div class="pi-grid"><section><h3>Bill To</h3><p><strong>${esc(m.name)}</strong><br>${esc(m.email)}<br>${esc(m.phone)}<br>${esc(m.billing || 'Not provided')}</p></section><section><h3>Ship To</h3><p><strong>${esc(m.shippingName)}</strong><br>${esc(m.shipping || 'Not provided')}</p></section></div><div class="pi-table-wrap"><table><thead><tr><th>Product / SKU</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th></tr></thead><tbody>${m.items.map(i=>`<tr><td>${i.image?`<img src="${esc(i.image)}" alt="">`:''}<strong>${esc(i.name)}</strong>${i.sku?`<small>SKU: ${esc(i.sku)}</small>`:''}</td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.subtotal)}</td></tr>`).join('')}</tbody></table></div><div class="pi-totals">${totals.map((t,i)=>`<div class="pi-total ${i===totals.length-1?'pi-grand':''}"><span>${esc(t[0])}</span><strong>${esc(t[1])}</strong></div>`).join('')}<p>Currency: ${esc(m.currency)}${m.quote?'<br>Shipping charge will be confirmed separately.':''}</p></div><div class="pi-grid"><section><h3>Payment Method</h3><p>${esc(human(m.method))}</p></section><section><h3>Payment Status</h3><p>${esc(human(m.payment))}</p></section></div><p class="pi-notice">${PROFORMA_NOTICE}</p>`;
}
function rgb(token: string): [number,number,number] {
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');if(!ctx)return [0,0,0];
 ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue(token).trim();ctx.fillRect(0,0,1,1);const p=ctx.getImageData(0,0,1,1).data;return [p[0]??0,p[1]??0,p[2]??0];
}
async function imageData(src:string) {
 if(!src)return '';
 try {const img=new Image();img.crossOrigin='anonymous';img.src=src;await Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('image timeout')),5000))]);const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext('2d');if(!ctx)return '';ctx.drawImage(img,0,0);return canvas.toDataURL('image/png');}catch{return '';}
}
async function prepare(invoice: InvoiceElement) {
 if(busy||!invoice.__cmOrder)return;busy=true;ready=null;
 const button=document.querySelector<HTMLButtonElement>('.cm-invoice-download');if(button){button.disabled=true;button.querySelector('span')?.replaceChildren('Preparing Proforma Invoice…');}
 try {
 const m=proformaModel(invoice.__cmOrder),c=company(),navy=rgb('--secondary'),orange=rgb('--primary');
 const pdf=new jsPDF({unit:'mm',format:'a4',compress:true});pdf.setProperties({title:'PROFORMA INVOICE',subject:'Order Acknowledgement',author:c.name});
 const money=(n:number)=>`${m.currency} ${n.toFixed(2)}`;
 const logo=await imageData(c.logo);const images=await Promise.all(m.items.map(i=>imageData(i.image)));
 let y=16;
 function pageHeader() {pdf.setTextColor(...navy);pdf.setFont('helvetica','bold');pdf.setFontSize(16);pdf.text('PROFORMA INVOICE',198,18,{align:'right'});pdf.setFontSize(9);pdf.setFont('helvetica','normal');pdf.text('Order Acknowledgement',198,24,{align:'right'});pdf.text(m.number,198,30,{align:'right'});if(logo)pdf.addImage(logo,'PNG',12,12,42,17);pdf.setDrawColor(...orange);pdf.setLineWidth(.8);pdf.line(12,35,198,35);y=42;}
 function ensure(height:number) {if(y+height>276){pdf.addPage();pageHeader();}}
 function paragraph(text:string,width=186,x=12,size=9) {pdf.setFontSize(size);const lines=pdf.splitTextToSize(text,width) as string[];for(const line of lines){ensure(5);pdf.text(line,x,y);y+=5;}}
 function section(title:string) {ensure(13);pdf.setFont('helvetica','bold');pdf.setTextColor(...orange);paragraph(title);pdf.setTextColor(...navy);pdf.setFont('helvetica','normal');}
 function tableHeader(){ensure(12);pdf.setFillColor(...navy);pdf.rect(12,y-4,186,8,'F');pdf.setTextColor(255,255,255);pdf.setFontSize(8);pdf.text('PRODUCT / SKU',14,y);pdf.text('QTY',133,y,{align:'right'});pdf.text('UNIT PRICE',164,y,{align:'right'});pdf.text('SUBTOTAL',196,y,{align:'right'});pdf.setTextColor(...navy);y+=10;}
 pageHeader();paragraph(c.name,186,12,11);paragraph([c.address,c.phone,c.email,c.web].filter(Boolean).join(' | '));y+=3;
 paragraph(`Issue Date: ${Number.isNaN(Date.parse(m.date))?m.date:new Date(m.date).toLocaleDateString('en-GB')} | Order Reference: ${m.reference} | Order Status: ${human(m.status)}`);y+=4;
 section('BILL TO');paragraph([m.name,m.email,m.phone,m.billing || 'Not provided'].filter(Boolean).join('\n'));y+=3;section('SHIP TO');paragraph([m.shippingName,m.shipping || 'Not provided'].join('\n'));y+=5;tableHeader();
 for(const [index,item] of m.items.entries()) {
 const lines=pdf.splitTextToSize(item.name+(item.sku?'\nSKU: '+item.sku:''),images[index]?79:100) as string[];
 const height=Math.max(18,lines.length*4+6);if(y+Math.min(height,225)>276){pdf.addPage();pageHeader();tableHeader();}
 const start=y;const image=images[index];if(image)pdf.addImage(image,'PNG',14,y-2,14,14);
 pdf.setFontSize(8);for(const line of lines){if(y>270){pdf.addPage();pageHeader();tableHeader();}pdf.text(line,image?31:14,y);y+=4;}
 const end=y;y=start;pdf.text(String(item.qty),133,y,{align:'right'});pdf.text(money(item.price),164,y,{align:'right'});pdf.text(money(item.subtotal),196,y,{align:'right'});y=Math.max(end,start+14)+5;pdf.setDrawColor(...navy);pdf.setLineWidth(.1);pdf.line(12,y-3,198,y-3);
 }
 y+=5;const totals=[['Subtotal',money(m.subtotal)],['Shipping / Delivery',m.quote?'To be quoted':money(m.shippingFee)],...(m.discount?[['Discount','- '+money(m.discount)]]:[]),...(m.vat?[['VAT',money(m.vat)]]:[]),['Grand Total',money(m.total)],['Currency',m.currency]];
 for(const [label,value] of totals){ensure(8);pdf.setFont('helvetica',label==='Grand Total'?'bold':'normal');pdf.setFontSize(10);pdf.text(label??'',112,y);pdf.text(value??'',198,y,{align:'right'});y+=7;}
 y+=5;section('PAYMENT INFORMATION');paragraph(`Method: ${human(m.method)} | Status: ${human(m.payment)}`);if(m.quote)paragraph('Shipping charge will be confirmed separately.');y+=5;section('IMPORTANT PROFORMA NOTICE');paragraph(PROFORMA_NOTICE,186,12,9);
 const pages=pdf.getNumberOfPages();for(let i=1;i<=pages;i++){pdf.setPage(i);pdf.setFontSize(8);pdf.setFont('helvetica','normal');pdf.text(`${m.number} | Page ${i} of ${pages}`,198,287,{align:'right'});}
 ready=pdf.output('blob');filename=`Captain-Marine-Proforma-${m.reference.replace(/[^a-z0-9-]/gi,'')}.pdf`;
 }catch(error){console.error('Proforma generation failed',error);}finally{busy=false;if(button){button.disabled=false;button.querySelector('span')?.replaceChildren(ready?'Download Proforma Invoice':'Retry Proforma Invoice');}}
}
async function download() {
 if(!ready){if(current)void prepare(current);return;}
 const file=new File([ready],filename,{type:'application/pdf'});
 if(matchMedia('(pointer: coarse)').matches&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:filename});return;}catch(error){if((error as DOMException).name==='AbortError')return;}}
 const url=URL.createObjectURL(ready),link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
site.CaptainMarineInvoice={download};
let timer:ReturnType<typeof setTimeout>;
function sync(){const invoice=document.querySelector<InvoiceElement>('.order-success .order-details');if(!invoice?.__cmOrder)return;const next=JSON.stringify(invoice.__cmOrder);if(invoice===current&&next===signature)return;current=invoice;signature=next;ready=null;render(invoice);clearTimeout(timer);timer=setTimeout(()=>{void prepare(invoice);},400);}
new MutationObserver(sync).observe(document.documentElement,{childList:true,subtree:true});sync();
