import { resolvePriceRequestConfig, validatePriceRequestFields } from './price-request-config';
import { loadCatalog } from './catalog-store';
import { priceRequestSchema, priceRequestMessage, requiresPriceRequest } from './price-request';
import { productVariations, variationLabel } from './product-variations';

export async function submitPriceRequest(request: Request) {
  const origin = new URL(request.url).origin;
  if (request.headers.get('origin') !== origin) return new Response(null, { status: 403 });
  if (Number(request.headers.get('content-length') || 0) > 16000) return new Response(null, { status: 413 });
  try {
    const text = await request.text();
    if (text.length > 16000) return new Response(null, { status: 413 });
    const input = priceRequestSchema.parse(JSON.parse(text));
    const catalog = await loadCatalog();
    const config = resolvePriceRequestConfig(catalog.site_settings.find(s => s['key'] === 'price_request_form')?.['value']);
    const fields = validatePriceRequestFields(input.fields, config);
    const product = catalog.products.find(p => p['id'] === input.product_id && !p['_deleted']);
    if (!product) return Response.json({ message: 'This product is no longer available.' }, { status: 400 });
    const variations = productVariations(product);
    const variation = input.variation_id ? variations.find(v => v.id === input.variation_id && v.enabled) : undefined;
    if (input.variation_id && !variation) return Response.json({ message: 'Please choose an available option.' }, { status: 400 });
    if (!requiresPriceRequest(product, variation?.price ?? product['price'])) return Response.json({ message: 'This product has a published price. Please add it to your cart.' }, { status: 400 });
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    // The client keeps the same random id after a timeout: retry cannot insert or notify twice.
    const existing = await db.from('contact_messages').select('id').eq('id', input.submission_id).maybeSingle();
    if (existing.error) throw new Error('Request unavailable');
    if (existing.data) return Response.json({ saved: true }, { headers: { 'Cache-Control': 'no-store' } });
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`price-request:${request.headers.get('cf-connecting-ip') || 'unknown'}:${input.email.toLowerCase()}`));
    const key = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    const allowed = await db.rpc('allow_submission', { _key: key });
    if (allowed.error || !allowed.data) return Response.json({ message: 'Please wait before sending another request.' }, { status: 429 });
    const row = priceRequestMessage(input, product, variation ? variationLabel(variation) : '');
    for (const field of config.fields) row.message += `\n${field.label}: ${fields[field.id]}`;
    const inserted = await db.from('contact_messages').insert(row);
    if (inserted.error) {
      if (inserted.error.code === '23505') return Response.json({ saved: true });
      throw new Error('Request could not be saved');
    }
    // cPanel's committed insert hook sends independent owner/customer SMTP copies.
    // Telegram is sent here on both hosts; ordinary inquiries and order alerts stay unchanged.
    try {
      const { loadNotificationSettings } = await import('./notification-settings.server');
      const { resolveTelegramTarget } = await import('./notification-settings');
      const { sendTelegramText } = await import('./telegram-notify');
      const target = resolveTelegramTarget(await loadNotificationSettings(), process.env);
      const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (target.mode !== 'off') await sendTelegramText(target, `<b>NEW PRICE REQUEST — Captain Marine</b>\nReference: ${row.id}\nName: ${esc(row.name)}\nEmail: ${esc(row.email)}\nPhone: ${esc(row.phone)}\n${esc(row.message)}`);
    } catch { /* The saved request remains available even when a channel fails. */ }
    return Response.json({ saved: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ message: 'Please check your details and try again.' }, { status: 400 });
  }
}