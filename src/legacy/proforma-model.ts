type Row = Record<string, unknown>;
const text = (v: unknown) => typeof v === 'string' || typeof v === 'number' ? String(v) : '';
const row = (v: unknown): Row => v && typeof v === 'object' && !Array.isArray(v) ? v as Row : {};
const number = (v: unknown) => Number.isFinite(Number(v)) ? Number(v) : 0;
export const PROFORMA_NOTICE = 'This is a Proforma Invoice issued for order acknowledgement and payment reference purposes. It is not a final tax invoice or payment receipt.';
export function proformaModel(order: Row) {
 const billing = row(order['billing']), shipping = row(order['shipping_address']);
 const address = (r: Row) => [r['address'], r['apartment'], r['address_line1'], r['address_line2'], r['city'], r['state'], r['postal_code'], r['country']].map(text).filter(Boolean).join(', ');
 const person = (r: Row) => [r['first_name'], r['last_name']].map(text).filter(Boolean).join(' ') || text(r['name']);
 return {
  reference: text(order['order_number']), number: 'PI-' + text(order['order_number']), date: text(order['created_at']), status: text(order['status']),
  name: person(billing) || text(order['customer_name']), shippingName: person(shipping) || text(order['customer_name']), email: text(billing['email'] || order['customer_email']), phone: text(billing['phone'] || order['customer_phone']),
  billing: address(billing), shipping: address(shipping) || [text(order['address']),text(order['city'])].filter(Boolean).join(', ') || address(billing),
  method: order['payment_method'] === 'cod' ? 'Cash on Delivery' : text(order['payment_method']) || 'Not specified', payment: text(order['payment_status']) || 'Not specified', currency: text(order['currency']) || 'AED',
  items: (Array.isArray(order['items']) ? order['items'] : []).map(value => { const i = row(value); return {name:text(i['name']),sku:text(i['sku']),image:text(i['image'] || i['image_url']),qty:number(i['qty'] ?? i['quantity']),price:number(i['price'] ?? i['unit_price']),subtotal:number(i['price'] ?? i['unit_price'])*number(i['qty'] ?? i['quantity'])}; }),
  subtotal:number(order['subtotal']), shippingFee:number(order['shipping_fee']), discount:number(order['discount']), vat:number(order['vat_amount']), total:number(order['total']), quote:order['quote_required'] === true,
 };
}
