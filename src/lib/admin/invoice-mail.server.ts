// Server-only: builds an invoice and hands it to the hosting's mail sender.
// cPanel answers `send-invoice-email` over SMTP; hosting without a sender records "not_configured".
import { loadCatalog, setting } from '@/lib/catalog-store';
import { buildInvoice, invoiceText, renderInvoiceHtml, resolveInvoiceCompany, type InvoiceRecord } from '@/lib/invoice';

export async function invoiceContext(db: any, orderId: string) {
  const [order, rec, catalog] = await Promise.all([
    db.from('checkout_orders').select('*').eq('id', orderId).single(),
    db.from('catalog_items').select('data').eq('kind', 'invoices').eq('id', orderId).maybeSingle(),
    loadCatalog(),
  ]);
  if (order.error || !order.data) throw new Error('Order not found');
  const company = resolveInvoiceCompany(setting(catalog, 'invoice'), setting(catalog, 'contact'));
  const record = (rec.data?.data ?? {}) as InvoiceRecord;
  return { order: order.data, record, company, doc: buildInvoice(order.data, record, company) };
}

const validEmail = (s: string) => /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(s);

/** key "confirmed" sends at most once per order; manual resends pass a unique key. */
export async function deliverInvoice(db: any, orderId: string, key: string) {
  const { order, record, doc } = await invoiceContext(db, orderId);
  // Always the email the customer gave at checkout; an edited invoice address never redirects the mail.
  const to = String((order as any)?.billing?.email ?? '').trim();
  let status = 'failed';
  if (!validEmail(to)) status = 'no_email';
  else {
    const intro = `Dear ${doc.bill_name.replace(/[<>&]/g, '')},<br>Thank you for your order. Your order <b>${doc.order_number}</b> has been confirmed and your invoice is below. For any questions, reply to this email or message us on WhatsApp.`;
    try {
      const res = await db.functions.invoke('send-invoice-email', { body: { order_id: orderId, key, to, subject: `${doc.company.name} — Invoice ${doc.number} (Order ${doc.order_number})`, html: renderInvoiceHtml(doc, { intro }), text: invoiceText(doc) } });
      status = res.error ? 'not_configured' : String(res.data?.status ?? 'failed');
    } catch { status = 'not_configured'; }
  }
  const next: InvoiceRecord = { ...record, email_status: status, email_to: to, ...(status === 'accepted' ? { emailed_at: new Date().toISOString() } : {}) };
  if (status !== 'duplicate_skipped') await db.from('catalog_items').upsert({ kind: 'invoices', id: orderId, data: next, updated_at: new Date().toISOString() });
  return status;
}
