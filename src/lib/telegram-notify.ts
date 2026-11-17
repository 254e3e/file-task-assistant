// Telegram Bot order notification — isolated add-on.
// Sends through the linked Telegram connection; TELEGRAM_CHAT_ID selects the recipient chat.
// Never throws: a Telegram failure must never interrupt a successful order.
// PHP migration: call https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/sendMessage
// with JSON { chat_id: TELEGRAM_CHAT_ID, text, parse_mode: 'HTML' } after the order is saved.

interface TelegramOrderItem { name: string; qty: number; price: number; variation?: string }
interface TelegramOrder {
  order_number: string;
  created_at: string;
  status: string;
  payment_status?: string;
  customer_name: string;
  billing: { phone: string; email: string };
  shipping_address: { address: string; apartment?: string; city: string; state?: string; district?: string; postal_code?: string; country: string };
  items: TelegramOrderItem[];
  subtotal: number;
  shipping_fee: number;
  vat_amount: number;
  total: number;
  discount?: number;
  shipping_label: string;
  payment_method: string;
  quote_required: boolean;
}

const esc = (value: unknown) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const money = (value: number) => `AED ${Number(value).toFixed(2)}`;

export function formatTelegramOrderMessage(order: TelegramOrder): string {
  const address = order.shipping_address;
  const date = new Date(order.created_at);
  const validDate = Number.isFinite(date.getTime());
  const divider = '━━━━━━━━━━━━━━━━━━';
  const lines = [
    '<b>🛍️ NEW ORDER RECEIVED — Captain Marine</b>', divider, '',
    '<b>📦 ORDER INFORMATION</b>', '',
    `<b>Order ID:</b> #${esc(order.order_number)}`,
    ...(validDate ? [
      `<b>Date:</b> ${date.toLocaleDateString('en-GB', { timeZone: 'Asia/Dubai' })}`,
      `<b>Time:</b> ${date.toLocaleTimeString('en-GB', { timeZone: 'Asia/Dubai', hour12: false })} (UAE, UTC+4)`,
    ] : []),
    `<b>Order Status:</b> ${esc(order.status)}`,
    '', divider, '', '<b>👤 CUSTOMER INFORMATION</b>', '',
    `<b>Customer Name:</b> ${esc(order.customer_name)}`,
    `<b>Phone Number:</b> ${esc(order.billing.phone)}`,
    `<b>Email Address:</b> ${esc(order.billing.email)}`,
    '', divider, '', '<b>📍 DELIVERY INFORMATION</b>', '',
    `<b>Full Address:</b> ${esc([address.address, address.apartment].filter(Boolean).join(', '))}`,
    ...([['City', address.city], ['State / Region', address.state], ['District', address.district], ['Postal Code', address.postal_code], ['Country', address.country]]
      .filter(([, value]) => Boolean(value)).map(([label, value]) => `<b>${label}:</b> ${esc(value)}`)),
    `<b>Shipping method:</b> ${esc(order.shipping_label)}`,
    '', divider, '', '<b>🛒 ORDERED PRODUCTS</b>', '',
    ...order.items.flatMap((item, index) => [
      `<b>${index + 1}. Product Name:</b> ${esc(item.name)}`,
      ...(item.variation ? [`<b>Variation:</b> ${esc(item.variation)}`] : []),
      `<b>Quantity:</b> ${item.qty}`,
      `<b>Unit Price:</b> ${money(item.price)}`,
      `<b>Line Total:</b> ${money(Math.round(item.price * item.qty * 100) / 100)}`, '',
    ]),
    divider, '', '<b>💰 PAYMENT SUMMARY</b>', '',
    `<b>Subtotal:</b> ${money(order.subtotal)}`,
    `<b>Shipping Cost:</b> ${order.quote_required ? 'Quotation required (not included)' : money(order.shipping_fee)}`,
    ...(order.discount !== undefined ? [`<b>Discount:</b> ${money(order.discount)}`] : []),
    `<b>VAT:</b> ${money(order.vat_amount)}`,
    `<b>TOTAL AMOUNT:</b> ${money(order.total)}`,
    ...(order.quote_required ? ['International shipping is subject to quotation.'] : []),
    '', `<b>Payment Method:</b> ${esc(order.payment_method === 'cod' ? 'Cash on Delivery' : order.payment_method)}`,
    `<b>Payment Status:</b> ${esc(order.payment_status ?? (order.payment_method === 'cod' ? 'Unpaid' : 'Not recorded'))}`,
    '', divider, '', '<b>🔔 NEW ORDER ALERT</b>', '',
    'A new customer order has been successfully received on the website.',
    'Please review the order in the Admin Dashboard.',
  ];
  return lines.join('\n');
}

// Split without cutting HTML tags, entities or Unicode code points; preserve all products.
export function splitTelegramMessage(message: string): string[] {
  const parts: string[] = [];
  let current = '';
  let bold = false;
  for (const token of message.match(/<b>|<\/b>|&(?:amp|lt|gt);|[\s\S]/gu) ?? []) {
    if (current.length + token.length > 3500) {
      parts.push(current + (bold ? '</b>' : ''));
      current = bold ? '<b>' : '';
    }
    current += token;
    if (token === '<b>') bold = true;
    if (token === '</b>') bold = false;
  }
  if (current) parts.push(current);
  return parts;
}

const TELEGRAM_GATEWAY_URL = 'https://connector-gateway.lovable.dev/telegram';

export async function sendTelegramOrderNotification(order: TelegramOrder): Promise<{ ok: boolean; reason?: string }> {
  try {
    const lovableKey = process.env['LOVABLE_API_KEY'];
    const connectionKey = process.env['TELEGRAM_API_KEY'];
    const chatId = process.env['TELEGRAM_CHAT_ID'];
    if (!lovableKey || !connectionKey || !chatId) return { ok: false, reason: 'Telegram connection or TELEGRAM_CHAT_ID is not configured' };
    for (const text of splitTelegramMessage(formatTelegramOrderMessage(order))) {
      const response = await fetch(`${TELEGRAM_GATEWAY_URL}/sendMessage`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${lovableKey}`, 'X-Connection-Api-Key': connectionKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      });
      const raw = await response.text();
      let body: { ok?: boolean } = {};
      try { body = JSON.parse(raw); } catch { /* non-JSON error body */ }
      if (!response.ok || body.ok !== true) {
        console.error(`Telegram notification failed [${response.status}]: ${raw.slice(0, 500)}`);
        return { ok: false, reason: `Telegram API ${response.status}` };
      }
    }
    return { ok: true };
  } catch {
    console.error('Telegram notification request failed');
    return { ok: false, reason: 'network error' };
  }
}
