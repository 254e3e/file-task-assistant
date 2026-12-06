import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeNotificationSettings } from './notification-settings';
vi.mock('./notification-settings.server', () => ({ loadNotificationSettings: async () => normalizeNotificationSettings({}) }));
import { formatTelegramOrderMessage, sendTelegramOrderNotification, splitTelegramMessage } from './telegram-notify';

const order = {
  order_number: 'CM-TEST', created_at: '2026-11-12T09:03:00Z', status: 'pending',
  customer_name: 'Test <Customer> & Co', billing: { phone: '+000000000', email: 'test@example.com' },
  shipping_address: { address: 'Test address', city: 'Dubai', country: 'United Arab Emirates' },
  items: [{ name: 'Anchor', qty: 2, price: 300 }], subtotal: 600, shipping_fee: 35,
  vat_amount: 31.75, total: 666.75, shipping_label: 'UAE Delivery', payment_method: 'cod', quote_required: false,
};
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe('Telegram saved order data', () => {
  it('keeps quantities, unit prices and line totals accurate', () => {
    const message = formatTelegramOrderMessage(order);
    expect(message).toContain('AED 300.00'); expect(message).toContain('AED 600.00'); expect(message).toContain('AED 666.75');
    expect(message).toContain('AED 35.00'); expect(message).toContain('AED 31.75');
  });
  it('escapes customer HTML rather than allowing markup injection', () => {
    const message = formatTelegramOrderMessage(order);
    expect(message).toContain('Test &lt;Customer&gt; &amp; Co'); expect(message).not.toContain('<Customer>');
  });
  it('uses saved status and never declares unpaid COD paid', () => {
    expect(formatTelegramOrderMessage(order)).toContain('Unpaid');
    expect(formatTelegramOrderMessage({ ...order, status: 'cancelled' })).toContain('cancelled');
  });
  it('uses the saved timestamp in UAE time rather than the current time', () => {
    expect(formatTelegramOrderMessage(order)).toContain('13:03:00');
  });
  it('does not turn international quotation into free shipping', () => {
    expect(formatTelegramOrderMessage({ ...order, quote_required: true, shipping_fee: 0 })).toContain('Quotation required');
  });
  it('preserves every product and valid HTML within Telegram limits', () => {
    const message = formatTelegramOrderMessage({ ...order, items: Array.from({ length: 100 }, (_, i) => ({ name: `Product ${i} <&> ${'🌊'.repeat(100)}`, qty: 3, price: 2.5 })) });
    const parts = splitTelegramMessage(message);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      expect(part.length).toBeLessThanOrEqual(4096);
      expect((part.match(/<b>/g) ?? []).length).toBe((part.match(/<\/b>/g) ?? []).length);
      expect(part.replace(/&(?:amp|lt|gt);/g, '')).not.toContain('&');
    }
    const text = parts.join('').replace(/<\/?b>/g, '');
    expect(text).toBe(message.replace(/<\/?b>/g, ''));
    expect(text).toContain('Product 99');
  });
  it('checks Telegram ok even when HTTP status is successful', async () => {
    vi.stubEnv('LOVABLE_API_KEY', 'test-only'); vi.stubEnv('TELEGRAM_API_KEY', 'test-only'); vi.stubEnv('TELEGRAM_CHAT_ID', 'test-only');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ok: false })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await sendTelegramOrderNotification(order)).ok).toBe(false);
  });
  it('contains network failures without exposing secrets or interrupting orders', async () => {
    vi.stubEnv('LOVABLE_API_KEY', 'test-only'); vi.stubEnv('TELEGRAM_API_KEY', 'test-only'); vi.stubEnv('TELEGRAM_CHAT_ID', 'test-only');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sensitive URL')));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await sendTelegramOrderNotification(order)).ok).toBe(false);
    expect(JSON.stringify(log.mock.calls)).not.toContain('sensitive URL');
  });
});