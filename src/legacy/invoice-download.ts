import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

let current: Element | null = null;
let ready: Blob | null = null;
let filename = 'Captain-Marine-Invoice.pdf';
let busy = false;

function label(en: string, ar: string) {
  return document.documentElement.lang === 'ar-AE' ? ar : en;
}

async function prepare(invoice: HTMLElement) {
  if (busy) return;
  busy = true;
  ready = null;
  const button = document.querySelector<HTMLButtonElement>('.cm-invoice-download');
  if (button) { button.disabled = true; button.querySelector('span')?.replaceChildren(label('Preparing invoice…', 'جارٍ تجهيز الفاتورة…')); }
  const stage = invoice.cloneNode(true) as HTMLElement;
  stage.classList.add('cm-invoice-export');
  stage.setAttribute('aria-hidden', 'true');
  document.body.appendChild(stage);
  try {
    await document.fonts.ready;
    await Promise.all(Array.from(stage.querySelectorAll('img')).map(img => img.decode().catch(() => undefined)));
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({ title: 'Captain Marine Proforma Invoice', subject: 'Order acknowledgement — payment pending' });
    const number = invoice.querySelector('.order-meta strong')?.textContent?.trim() || 'Order';
    filename = `Captain-Marine-${number.replace(/[^a-z0-9-]/gi, '')}.pdf`;
    let y = 12;
    const blocks = Array.from(stage.children).flatMap(node => node.classList.contains('ordered-lines') ? Array.from(node.children) : [node]);
    for (const block of blocks) {
      if (!(block instanceof HTMLElement)) continue;
      const canvas = await html2canvas(block, { scale: 2, useCORS: true, logging: false, backgroundColor: getComputedStyle(stage).backgroundColor });
      if (!canvas.width || !canvas.height) continue;
      const height = 186 * canvas.height / canvas.width;
      if (y + height > 282 && y > 12) { pdf.addPage(); y = 12; }
      const fit = Math.min(height, 265);
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 12, y, 186, fit);
      y += fit + 3;
    }
    ready = pdf.output('blob');
    if (button) { button.disabled = false; button.querySelector('span')?.replaceChildren(label('Download Invoice', 'تنزيل الفاتورة')); }
  } catch (error) {
    console.error('Invoice generation failed', error);
    if (button) { button.disabled = false; button.querySelector('span')?.replaceChildren(label('Retry invoice', 'إعادة تجهيز الفاتورة')); }
  } finally {
    stage.remove();
    busy = false;
  }
}

async function download() {
  if (!ready) {
    const invoice = document.querySelector<HTMLElement>('.order-success .order-details');
    if (!invoice) return;
    await prepare(invoice);
    if (!ready) return;
  }
  const file = new File([ready], filename, { type: 'application/pdf' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if ((error as DOMException).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(ready);
  const link = document.createElement('a');
  link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

Object.assign(window, { CaptainMarineInvoice: { download } });
let timer: ReturnType<typeof setTimeout> | undefined;
function syncInvoice() {
  const invoice = document.querySelector<HTMLElement>('.order-success .order-details');
  // Thank You page document is a proforma invoice (payment still pending); other order views keep their title.
  const title = invoice?.querySelector('.cm-invoice-title strong');
  if (title && title.textContent?.trim() === 'INVOICE') title.textContent = 'PROFORMA INVOICE';
  if (invoice === current) return;
  current = invoice; ready = null;
  clearTimeout(timer);
  if (invoice) timer = setTimeout(() => { void prepare(invoice); }, 650);
}
new MutationObserver(syncInvoice).observe(document.documentElement, { childList: true, subtree: true });
syncInvoice();