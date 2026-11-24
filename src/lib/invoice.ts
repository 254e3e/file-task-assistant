// Shared invoice model + email-safe HTML. Used by admin preview/print and the confirmation email.
import { z } from 'zod';
import { resolveBusinessContact } from './business-contact';
import { taxTotals } from './tax';

export const INVOICE_DEFAULT_COMPANY = 'Captain Marine Hardware Trading FZE';

export const invoiceCompanyFieldSchema = z.object({
  label: z.string().trim().min(1).max(100),
  value: z.string().trim().max(1000),
  position: z.enum(['above_address', 'below_address', 'below_contact', 'footer']),
});
const invoiceLogoSchema = z.string().trim().max(2000).refine(v => {
  if (!v) return true;
  if (/^\/uploads\/[a-zA-Z0-9/_.-]+$/.test(v) && !v.includes('..')) return true;
  try { return new URL(v).protocol === 'https:'; } catch { return false; }
}, 'Use a secure HTTPS image link.');
export const invoiceCompanySchema = z.object({
  name: z.string().trim().min(2).max(160),
  trn: z.string().trim().max(60).default(''),
  address: z.string().trim().min(5).max(1000),
  whatsapp: z.string().trim().min(6).max(40),
  email: z.string().trim().email().max(200),
  website: z.string().trim().max(300).default(''),
  footer_note: z.string().trim().max(500).default(''),
  terms: z.string().trim().max(2000).default(''),
  logo_url: invoiceLogoSchema.default(''),
  extra_fields: z.array(invoiceCompanyFieldSchema).max(20).default([]),
});
export type InvoiceCompany = z.infer<typeof invoiceCompanySchema>;

export const invoiceItemSchema = z.object({ name: z.string().trim().min(1).max(300), qty: z.number().int().min(1).max(100000), price: z.number().min(0).max(10_000_000) });
export const invoiceEditSchema = z.object({
  number: z.string().trim().min(1).max(60),
  issued_at: z.string().trim().min(8).max(40),
  bill_name: z.string().trim().min(1).max(160),
  bill_phone: z.string().trim().max(60).default(''),
  bill_email: z.string().trim().max(200).default(''),
  bill_address: z.string().trim().max(1000).default(''),
  items: z.array(invoiceItemSchema).min(1).max(200),
  shipping_fee: z.number().min(0).max(1_000_000),
  discount: z.number().min(0).max(10_000_000),
  notes: z.string().trim().max(2000).default(''),
});
export type InvoiceEdit = z.infer<typeof invoiceEditSchema>;
export type InvoiceRecord = Partial<InvoiceEdit> & { edited?: boolean; email_status?: string; emailed_at?: string; email_to?: string };

export type InvoiceDoc = InvoiceEdit & {
  order_id: string; order_number: string; status: string; payment_status: string; payment_method: string; shipping_label: string;
  subtotal: number; vat_rate: number; vat_amount: number; total: number; quote_required: boolean; company: InvoiceCompany; logo_url: string;
  email_status: string; emailed_at: string;
};

const num = (v: unknown) => Number(v || 0);
const round = (v: number) => Math.round(v * 100) / 100;

export function invoiceNumber(orderNumber: string) {
  return 'INV-' + String(orderNumber || '').replace(/^CM-/i, '');
}

/** Company details: saved invoice settings first, then the public contact details, then defaults. */
export function resolveInvoiceCompany(invoiceSetting: unknown, contactSetting: unknown): InvoiceCompany {
  const contact = resolveBusinessContact((contactSetting ?? {}) as Record<string, unknown>);
  const s = (invoiceSetting ?? {}) as Record<string, unknown>;
  const pick = (k: string, fallback: string) => (typeof s[k] === 'string' && String(s[k]).trim() ? String(s[k]).trim() : fallback);
  return {
    name: pick('name', INVOICE_DEFAULT_COMPANY), trn: pick('trn', ''), address: pick('address', contact.address),
    whatsapp: pick('whatsapp', contact.whatsapp), email: pick('email', contact.email), website: pick('website', contact.public_url),
    footer_note: pick('footer_note', 'Thank you for choosing Captain Marine.'),
    terms: pick('terms', 'Goods remain the property of Captain Marine until paid in full. Please quote the invoice number in all correspondence.'),
    logo_url: invoiceLogoSchema.safeParse(s['logo_url']).success ? String(s['logo_url'] ?? '').trim() : '',
    extra_fields: (Array.isArray(s['extra_fields']) ? s['extra_fields'] : []).flatMap(field => { const parsed = invoiceCompanyFieldSchema.safeParse(field); return parsed.success ? [parsed.data] : []; }).slice(0, 20),
  };
}

export function buildInvoice(order: Record<string, any>, record: InvoiceRecord | null | undefined, company: InvoiceCompany): InvoiceDoc {
  const r = record ?? {};
  const b = order['billing'] ?? {};
  const ship = order['shipping_address'] ?? b;
  const address = [ship.address, ship.apartment, ship.city, ship.state, ship.country].filter(Boolean).join(', ');
  const items = r.items ?? (Array.isArray(order['items']) ? order['items'] : []).map((i: any) => ({ name: String(i.name ?? ''), qty: Math.max(1, Math.trunc(num(i.qty))), price: num(i.price) }));
  const shipping_fee = r.shipping_fee ?? num(order['shipping_fee']);
  const discount = r.discount ?? num(order['discount']);
  const edited = Boolean(r.items || r.shipping_fee !== undefined || r.discount !== undefined);
  let subtotal = num(order['subtotal']); let vat_amount = num(order['vat_amount']); let total = num(order['total']);
  const vat_rate = num(order['vat_rate']);
  if (edited) {
    // Keep the order's original VAT style: inclusive when its stored total already contained VAT.
    const base0 = num(order['subtotal']) - num(order['discount']) + num(order['shipping_fee']);
    const inclusive = vat_amount > 0 && Math.abs(total - base0) < 0.011;
    subtotal = round(items.reduce((a: number, i: { qty: number; price: number }) => a + i.qty * i.price, 0));
    const t = taxTotals(Math.max(0, subtotal - discount + shipping_fee), vat_rate, vat_rate > 0, inclusive);
    vat_amount = t.vat_amount; total = t.total;
  }
  const site = company.website.replace(/\/$/, '');
  return {
    order_id: String(order['id']), order_number: String(order['order_number']), status: String(order['status'] ?? ''),
    payment_status: String(order['payment_status'] ?? ''), payment_method: String(order['payment_method'] ?? 'cod'), shipping_label: String(order['shipping_label'] ?? ''),
    number: r.number ?? invoiceNumber(order['order_number']), issued_at: r.issued_at ?? String(order['created_at'] ?? new Date().toISOString()),
    bill_name: r.bill_name ?? String(order['customer_name'] ?? ''), bill_phone: r.bill_phone ?? String(b.phone ?? ''), bill_email: r.bill_email ?? String(b.email ?? ''),
    bill_address: r.bill_address ?? address, items, shipping_fee, discount, notes: r.notes ?? String(order['notes'] ?? ''),
    subtotal, vat_rate, vat_amount, total, quote_required: Boolean(order['quote_required']), company,
    logo_url: company.logo_url.startsWith('/uploads/') ? `${site}${company.logo_url}` : company.logo_url || `${site}/images/captain-marine-logo.jpg`, email_status: r.email_status ?? '', emailed_at: r.emailed_at ?? '',
  };
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
const nl = (s: string) => esc(s).replace(/\n/g, '<br>');
export const invoiceMoney = (n: number) => `AED ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (s: string) => { const d = new Date(s); return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); };

/** Table-based inline-styled document so it renders the same in email clients and print. */
export function renderInvoiceHtml(doc: InvoiceDoc, opts: { print?: boolean; intro?: string } = {}) {
  const c = doc.company;
  const navy = '#0B1F3A', orange = '#F47B10', line = '#E6E9EF', muted = '#5B6B82';
  const extra = (position: z.infer<typeof invoiceCompanyFieldSchema>['position']) => c.extra_fields.filter(f => f.position === position && f.value).map(f => `<div style="font-size:12px;line-height:1.6;color:${muted};margin-top:6px"><b>${esc(f.label)}:</b> ${nl(f.value)}</div>`).join('');
  const rows = doc.items.map((i, n) => `<tr><td style="padding:10px 12px;border-bottom:1px solid ${line};color:${muted}">${n + 1}</td><td style="padding:10px 12px;border-bottom:1px solid ${line};color:${navy}">${esc(i.name)}</td><td style="padding:10px 12px;border-bottom:1px solid ${line};text-align:center">${i.qty}</td><td style="padding:10px 12px;border-bottom:1px solid ${line};text-align:right;white-space:nowrap">${invoiceMoney(i.price)}</td><td style="padding:10px 12px;border-bottom:1px solid ${line};text-align:right;white-space:nowrap;font-weight:600">${invoiceMoney(i.qty * i.price)}</td></tr>`).join('');
  const sum = (l: string, v: string, strong = false) => `<tr><td style="padding:6px 0;color:${strong ? navy : muted};${strong ? 'font-weight:700;font-size:16px' : ''}">${l}</td><td style="padding:6px 0;text-align:right;white-space:nowrap;color:${navy};${strong ? 'font-weight:700;font-size:16px' : ''}">${v}</td></tr>`;
  const pay = doc.payment_method === 'cod' ? 'Cash on delivery' : doc.payment_method;
  const wa = c.whatsapp.replace(/[^\d+]/g, '');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(doc.number)} · ${esc(c.name)}</title>
<style>@page{size:A4;margin:12mm}body{margin:0;background:${opts.print ? '#fff' : '#F3F5F9'};font-family:Arial,Helvetica,sans-serif;color:${navy};-webkit-print-color-adjust:exact;print-color-adjust:exact}@media (max-width:600px){.stack td.col{display:block!important;width:auto!important;text-align:left!important;padding-bottom:12px}.stack td.col table{margin-left:0!important}.pad{padding-left:16px!important;padding-right:16px!important}.inv-title{font-size:24px!important}.spacer{width:0!important}.items th,.items td{padding:8px 5px!important;font-size:11px!important;letter-spacing:0!important}.wrap{padding:12px 6px!important}}@media print{.wrap{padding:0!important}.card{box-shadow:none!important;border:0!important}}</style></head>
<body><div class="wrap" style="padding:24px 12px">
${opts.intro ? `<div style="max-width:720px;margin:0 auto 16px;font-size:15px;line-height:1.6;color:${navy}">${opts.intro}</div>` : ''}
<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" style="max-width:720px;margin:0 auto;background:#fff;border:1px solid ${line};border-radius:10px;overflow:hidden;box-shadow:0 8px 24px rgba(11,31,58,.08)">
<tr><td style="height:6px;background:${orange};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="pad" style="padding:28px 32px 20px"><table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0"><tr>
<td class="col" valign="top" style="width:55%"><img src="${esc(doc.logo_url)}" alt="${esc(c.name)}" style="height:56px;display:block;margin-bottom:12px">
<div style="font-size:16px;font-weight:700">${esc(c.name)}</div>
${extra('above_address')}
<div style="font-size:12px;line-height:1.6;color:${muted};margin-top:4px">${nl(c.address)}</div>
${extra('below_address')}
<div style="font-size:12px;line-height:1.7;color:${muted};margin-top:6px">WhatsApp: <a href="https://wa.me/${esc(wa.replace(/^\+/, ''))}" style="color:${navy};text-decoration:none">${esc(c.whatsapp)}</a><br>Email: <a href="mailto:${esc(c.email)}" style="color:${navy};text-decoration:none">${esc(c.email)}</a>${c.website ? `<br>${esc(c.website.replace(/^https?:\/\//, ''))}` : ''}${c.trn ? `<br>TRN: ${esc(c.trn)}` : ''}</div>${extra('below_contact')}</td>
<td class="col" valign="top" style="text-align:right"><div class="inv-title" style="font-size:30px;font-weight:800;letter-spacing:4px;color:${orange}">INVOICE</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-left:auto;margin-top:10px;font-size:12px">
<tr><td style="padding:3px 10px 3px 0;color:${muted}">Invoice no.</td><td style="font-weight:700">${esc(doc.number)}</td></tr>
<tr><td style="padding:3px 10px 3px 0;color:${muted}">Order no.</td><td>${esc(doc.order_number)}</td></tr>
<tr><td style="padding:3px 10px 3px 0;color:${muted}">Date</td><td>${esc(date(doc.issued_at))}</td></tr>
<tr><td style="padding:3px 10px 3px 0;color:${muted}">Payment</td><td style="text-transform:capitalize">${esc(doc.payment_status || 'unpaid')}</td></tr></table></td></tr></table></td></tr>
<tr><td class="pad" style="padding:0 32px"><table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F8FB;border-radius:8px"><tr>
<td class="col" valign="top" style="padding:16px 18px;width:50%"><div style="font-size:11px;letter-spacing:1.5px;font-weight:700;color:${orange}">BILL TO</div><div style="font-weight:700;margin-top:6px">${esc(doc.bill_name)}</div><div style="font-size:12px;line-height:1.6;color:${muted};margin-top:2px">${[doc.bill_phone, doc.bill_email].filter(Boolean).map(esc).join('<br>')}${doc.bill_address ? `<br>${nl(doc.bill_address)}` : ''}</div></td>
<td class="col" valign="top" style="padding:16px 18px"><div style="font-size:11px;letter-spacing:1.5px;font-weight:700;color:${orange}">DELIVERY</div><div style="font-weight:700;margin-top:6px">${esc(doc.shipping_label || '—')}</div><div style="font-size:12px;line-height:1.6;color:${muted};margin-top:2px">Payment method: ${esc(pay)}</div></td></tr></table></td></tr>
<tr><td class="pad" style="padding:20px 32px 0"><table role="presentation" class="items" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse">
<tr style="background:${navy};color:#fff"><th style="padding:10px 12px;text-align:left;font-size:11px;letter-spacing:1px">#</th><th style="padding:10px 12px;text-align:left;font-size:11px;letter-spacing:1px">DESCRIPTION</th><th style="padding:10px 12px;text-align:center;font-size:11px;letter-spacing:1px">QTY</th><th style="padding:10px 12px;text-align:right;font-size:11px;letter-spacing:1px">UNIT PRICE</th><th style="padding:10px 12px;text-align:right;font-size:11px;letter-spacing:1px">AMOUNT</th></tr>${rows}</table></td></tr>
<tr><td class="pad" style="padding:16px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="spacer" style="width:50%"></td><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px">
${sum('Subtotal', invoiceMoney(doc.subtotal))}${doc.discount ? sum('Discount', '− ' + invoiceMoney(doc.discount)) : ''}${sum('Shipping', doc.quote_required ? 'To be quoted' : invoiceMoney(doc.shipping_fee))}${sum(`VAT${doc.vat_rate ? ` (${doc.vat_rate}%)` : ''}`, invoiceMoney(doc.vat_amount))}
<tr><td colspan="2" style="border-top:2px solid ${navy};font-size:0;line-height:0;padding-top:4px">&nbsp;</td></tr>${sum('Total due', invoiceMoney(doc.total), true)}</table></td></tr></table></td></tr>
${doc.notes ? `<tr><td style="padding:16px 32px 0"><div style="font-size:12px;line-height:1.6;color:${muted};border-left:3px solid ${orange};padding:8px 12px;background:#FFF7EE"><b style="color:${navy}">Note:</b> ${nl(doc.notes)}</div></td></tr>` : ''}
<tr><td style="padding:22px 32px 26px"><div style="font-size:11px;line-height:1.6;color:${muted}">${nl(c.terms)}</div>
${extra('footer')}
<div style="margin-top:14px;padding-top:14px;border-top:1px solid ${line};font-size:12px;font-weight:700;color:${navy};text-align:center">${esc(c.footer_note)}</div></td></tr>
</table></div>${opts.print ? '<script>onload=()=>setTimeout(()=>print(),300)</script>' : ''}</body></html>`;
}

export function invoiceText(doc: InvoiceDoc) {
  return [`${doc.company.name} — Invoice ${doc.number}`, `Order ${doc.order_number} · ${date(doc.issued_at)}`, '',
    ...doc.items.map((i) => `${i.name} × ${i.qty} — ${invoiceMoney(i.qty * i.price)}`), '',
    `Subtotal: ${invoiceMoney(doc.subtotal)}`, doc.discount ? `Discount: ${invoiceMoney(doc.discount)}` : '', `Shipping: ${doc.quote_required ? 'To be quoted' : invoiceMoney(doc.shipping_fee)}`,
    `VAT: ${invoiceMoney(doc.vat_amount)}`, `Total due: ${invoiceMoney(doc.total)}`, '',
    doc.company.address, `WhatsApp: ${doc.company.whatsapp}`, `Email: ${doc.company.email}`,
    ...doc.company.extra_fields.filter(f => f.value).map(f => `${f.label}: ${f.value}`)].filter((l) => l !== '').join('\n');
}
