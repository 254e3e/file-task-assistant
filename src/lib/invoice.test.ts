import { describe, expect, it } from 'vitest';
import { buildInvoice, invoiceNumber, invoiceCompanySchema, resolveInvoiceCompany, renderInvoiceHtml } from './invoice';

const order = { id: 'o1', order_number: 'CM-ABC123', customer_name: 'Farhan', billing: { phone: '0182', email: 'f@example.com', address: 'Road 1', city: 'Feni', country: 'Bangladesh' }, items: [{ name: 'GPS', qty: 1, price: 500 }], subtotal: 500, discount: 0, shipping_fee: 30, vat_rate: 5, vat_amount: 26.5, total: 556.5, status: 'confirmed', payment_status: 'unpaid', created_at: '2026-11-20T10:00:00Z' };

describe('invoice', () => {
  it('keeps the custom company logo when building invoices without changing the order', () => {
    const company = resolveInvoiceCompany({ logo_url: 'https://captainmarineuae.com/company-logo.png' }, {});
    const d = buildInvoice(order, null, company);
    expect(d.logo_url).toBe('https://captainmarineuae.com/company-logo.png');
    expect(d.total).toBe(556.5);
    expect(order.total).toBe(556.5);
  });
  it('preserves additional company information and chosen positions in saved settings', () => {
    const fields = [{ label: 'Licence', value: 'CM-2026', position: 'above_address' }, { label: 'Bank details', value: 'Account 12345', position: 'footer' }];
    const resolved = resolveInvoiceCompany({ extra_fields: fields }, {});
    expect(invoiceCompanySchema.parse(resolved).extra_fields).toEqual(fields);
  });
  it('retains compatibility with invoice settings saved before custom fields existed', () => {
    const company = resolveInvoiceCompany({}, {});
    expect(company.logo_url).toBe('');
    expect(company.extra_fields).toEqual([]);
    expect(buildInvoice(order, null, company).logo_url).toMatch(/\/images\/captain-marine-logo.jpg$/);
  });
  it('rejects executable logo links', () => {
    expect(invoiceCompanySchema.safeParse({ ...resolveInvoiceCompany({}, {}), logo_url: 'javascript:alert(1)' }).success).toBe(false);
  });
  it('uses uploaded local logos as absolute website images in email invoices', () => {
    const company = invoiceCompanySchema.parse({ ...resolveInvoiceCompany({}, {}), website: 'https://captainmarineuae.com', logo_url: '/uploads/2026-11-24/company.png' });
    expect(buildInvoice(order, null, company).logo_url).toBe('https://captainmarineuae.com/uploads/2026-11-24/company.png');
    expect(invoiceCompanySchema.safeParse({ ...company, logo_url: '//attacker.test/logo.png' }).success).toBe(false);
  });
  it('shows company name, address, WhatsApp and email on the invoice', () => {
    const company = resolveInvoiceCompany({ name: 'Captain Marine Hardware Trading FZE' }, { email: 'info@captainmarineuae.com', whatsapp: '0555538760', address: 'Dubai Maritime City' });
    const html = renderInvoiceHtml(buildInvoice(order, null, company));
    for (const v of ['Captain Marine Hardware Trading FZE', 'Dubai Maritime City', '0555538760', 'info@captainmarineuae.com']) expect(html).toContain(v);
  });
  it('numbers invoices from the order number', () => {
    expect(invoiceNumber('CM-ABC123')).toBe('INV-ABC123');
  });
  it('keeps the placed order totals when the invoice is not edited', () => {
    const d = buildInvoice(order, null, resolveInvoiceCompany({}, {}));
    expect(d.total).toBe(556.5);
  });
  it('recalculates VAT and total after editing items', () => {
    const d = buildInvoice(order, { items: [{ name: 'GPS', qty: 2, price: 500 }], shipping_fee: 30, discount: 0 }, resolveInvoiceCompany({}, {}));
    expect(d.subtotal).toBe(1000);
    expect(d.vat_amount).toBe(51.5);
    expect(d.total).toBe(1081.5);
  });
});
