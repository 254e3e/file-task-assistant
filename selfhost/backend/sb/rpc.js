// Re-implementation of the original database functions (called through /rest/v1/rpc/<name>).
import { ApiError, tx, query, insertRow, selectOne, updateRows, fromDb, nowDb, uuid, toDb } from './db.js';
import { afterInsert, afterUpdate } from './hooks.js';

const fail = (m) => { throw new ApiError(400, 'P0001', m); };
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const str = (v) => (v === null || v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v));

async function adjustInventory(conn, product, mode, quantity, threshold, reason, actor) {
  quantity = Math.trunc(Number(quantity)); threshold = Math.trunc(Number(threshold));
  if (!['set', 'increase', 'decrease'].includes(mode) || !(quantity >= 0) || !(threshold >= 0) || String(reason ?? '').trim().length < 3) fail('Invalid adjustment');
  await query(conn, 'SELECT GET_LOCK(?, 10)', ['inv:' + String(product).slice(0, 50)]);
  try {
    const r = await selectOne(conn, 'inventory_levels', { product_id: product }, true);
    if (!r && mode !== 'set') fail('Count stock before increasing or decreasing');
    const n = mode === 'set' ? quantity : mode === 'increase' ? r.quantity + quantity : r.quantity - quantity;
    if (n < 0) fail('Stock cannot be negative');
    if (r) { await updateRows(conn, 'inventory_levels', { quantity: n, low_threshold: threshold, updated_at: new Date() }, { product_id: product }); await afterUpdate(conn, 'inventory_levels', { product_id: product, quantity: n, low_threshold: threshold }); }
    else { const row = await insertRow(conn, 'inventory_levels', { product_id: product, quantity: n, low_threshold: threshold }); await afterInsert(conn, 'inventory_levels', row); }
    await insertRow(conn, 'stock_movements', { product_id: product, before_quantity: r ? r.quantity : null, after_quantity: n, reason, actor: actor || null });
    await insertRow(conn, 'admin_activity', { actor: actor || null, action: 'Inventory adjusted', target: product, details: { before: r ? r.quantity : null, after: n, reason } });
    return n;
  } finally { await query(conn, 'SELECT RELEASE_LOCK(?)', ['inv:' + String(product).slice(0, 50)]); }
}

async function hasPermission(conn, uid, section) {
  if (!uid) return false;
  const a = await selectOne(conn, 'admin_access', { user_id: uid });
  return Boolean(a && a.active && (a.role === 'super_admin' || (a.permissions || []).includes(section)));
}

export const RPC = {
  // name: { roles: who may call, fn }
  is_staff: { roles: ['authenticated', 'service'], fn: async (conn, a, ctx) => {
    if (!(a._user_id === ctx.uid || ctx.role === 'service')) return false;
    const r = await query(conn, 'SELECT 1 FROM admin_access WHERE user_id=? AND active=1 LIMIT 1', [a._user_id]); return r.length > 0;
  } },
  has_role: { roles: ['authenticated', 'service'], fn: async (conn, a, ctx) => {
    if (!(a._user_id === ctx.uid || ctx.role === 'service')) return false;
    const r = await query(conn, 'SELECT 1 FROM user_roles WHERE user_id=? AND role=? LIMIT 1', [a._user_id, a._role]); return r.length > 0;
  } },
  admin_permission: { roles: ['authenticated', 'service'], fn: (conn, a, ctx) => hasPermission(conn, ctx.uid, a._section) },
  allow_submission: { roles: ['service'], tx: true, fn: async (conn, a) => {
    await query(conn, 'INSERT IGNORE INTO submission_limits (`key`, window_start, attempts) VALUES (?,?,0)', [a._key, nowDb()]);
    const r = await selectOne(conn, 'submission_limits', { key: a._key }, true);
    if (new Date(r.window_start).getTime() < Date.now() - 3600e3) { await updateRows(conn, 'submission_limits', { window_start: new Date(), attempts: 1 }, { key: a._key }); return true; }
    await query(conn, 'UPDATE submission_limits SET attempts=attempts+1 WHERE `key`=?', [a._key]);
    return r.attempts < 10;
  } },
  revoke_user_sessions: { roles: ['service'], fn: async (conn, a) => { await query(conn, 'UPDATE auth_refresh_tokens SET revoked=1 WHERE user_id=?', [String(a._user || '')]); return null; } },
  adjust_inventory: { roles: ['service'], tx: true, fn: (conn, a) => adjustInventory(conn, a._product, a._mode, a._quantity, a._threshold, a._reason, a._actor) },
  import_inventory: { roles: ['service'], tx: true, fn: async (conn, a) => {
    const rows = [...(a._rows || [])].sort((x, y) => String(x.id).localeCompare(String(y.id)));
    for (const r of rows) await adjustInventory(conn, String(r.id), 'set', r.quantity, r.threshold, 'Stock list import', a._actor);
    return null;
  } },
  incomplete_checkout_stats: { roles: ['service'], fn: async (conn) => {
    const [r] = await query(conn, `SELECT
      SUM(status='incomplete') AS incomplete,
      SUM(status='incomplete' AND DATE(DATE_ADD(created_at, INTERVAL 4 HOUR))=DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 4 HOUR))) AS today,
      SUM(status IN ('recovered','converted')) AS recovered,
      COALESCE(SUM(CASE WHEN status IN ('incomplete','recovered') THEN total ELSE 0 END),0) AS revenue
      FROM incomplete_orders`);
    return { incomplete: Number(r.incomplete || 0), today: Number(r.today || 0), recovered: Number(r.recovered || 0), revenue: Number(r.revenue || 0) };
  } },
  save_incomplete_checkout: { roles: ['service'], tx: true, fn: async (conn, a) => {
    await query(conn, 'INSERT IGNORE INTO incomplete_orders (id, session_id, token_hash, customer_name, phone, email, billing, shipping_address, items, shipping_method, coupon_code, notes, subtotal, shipping_fee, vat_amount, total, quote_required, status, revision, created_at, last_activity_at) VALUES (?,?,?,\'\',\'\',\'\',\'{}\',\'{}\',\'[]\',\'pickup\',\'\',\'\',0,0,0,0,0,\'incomplete\',0,?,?)',
      [uuid(), toDb('incomplete_orders', 'session_id', a._session), a._hash, nowDb(), nowDb()]);
    const row = await selectOne(conn, 'incomplete_orders', { session_id: a._session }, true);
    if (row.token_hash !== a._hash) fail('Invalid checkout session');
    if (row.status === 'converted' || Number(row.revision) >= Number(a._revision)) return false;
    const s = a._snapshot || {}; const sb = s.billing || {}; const rb = row.billing || {};
    const pick = (k, cur) => (s[k] !== undefined && s[k] !== null ? s[k] : cur);
    const first = sb.first_name ?? rb.first_name ?? '', last = sb.last_name ?? rb.last_name ?? '';
    await updateRows(conn, 'incomplete_orders', {
      billing: { ...rb, ...(s.billing || {}) },
      shipping_address: 'shipping_address' in s ? s.shipping_address : row.shipping_address,
      customer_name: `${first} ${last}`.trim(),
      phone: sb.phone ?? row.phone, email: sb.email ?? row.email,
      items: pick('items', row.items), shipping_method: str(pick('shipping_method', row.shipping_method)),
      notes: str(pick('notes', row.notes)), coupon_code: str(pick('coupon_code', row.coupon_code)),
      subtotal: num(pick('subtotal', row.subtotal)), shipping_fee: num(pick('shipping_fee', row.shipping_fee)),
      vat_amount: num(pick('vat_amount', row.vat_amount)), total: num(pick('total', row.total)),
      quote_required: pick('quote_required', row.quote_required), revision: a._revision, last_activity_at: new Date(),
    }, { id: row.id });
    return true;
  } },
  convert_incomplete_checkout: { roles: ['service'], tx: true, fn: async (conn, a) => {
    const ab = await selectOne(conn, 'incomplete_orders', { id: a._id }, true);
    if (!ab) fail('Incomplete order not found');
    if (ab.converted_order_id) return { order: await selectOne(conn, 'checkout_orders', { id: ab.converted_order_id }), created: false };
    const o = a._order || {};
    let completed = await selectOne(conn, 'checkout_orders', { submission_id: ab.session_id }, true);
    let fresh = false;
    if (!completed) {
      completed = await insertRow(conn, 'checkout_orders', {
        submission_id: ab.session_id, order_number: 'CM-' + uuid().slice(0, 12).toUpperCase(), customer_name: str(o.customer_name),
        billing: o.billing, shipping_address: o.shipping_address, items: o.items, shipping_method: str(o.shipping_method), shipping_label: str(o.shipping_label),
        payment_method: 'cod', notes: o.notes ?? '', subtotal: num(o.subtotal), shipping_fee: num(o.shipping_fee), vat_rate: num(o.vat_rate), vat_amount: num(o.vat_amount),
        total: num(o.total), quote_required: o.quote_required === true || o.quote_required === 'true', coupon_code: o.coupon_code ?? '', discount: num(o.discount) ?? 0,
      });
      await afterInsert(conn, 'checkout_orders', completed);
      completed = await selectOne(conn, 'checkout_orders', { id: completed.id });
      fresh = true;
    }
    await updateRows(conn, 'incomplete_orders', { status: 'converted', converted_order_id: completed.id, last_activity_at: new Date() }, { id: a._id });
    if (fresh) {
      await insertRow(conn, 'order_status_history', { order_id: completed.id, status: 'pending', note: 'Recovered from incomplete checkout', changed_by: a._actor || null, changed_by_email: a._email || '' });
      await insertRow(conn, 'admin_activity', { actor: a._actor || null, actor_email: a._email || '', action: 'Incomplete order converted', target: completed.order_number });
      if (Number(completed.discount) > 0) await query(conn, 'UPDATE coupons SET used_count=used_count+1 WHERE code=?', [completed.coupon_code]);
    }
    return { order: completed, created: fresh };
  } },
  submit_return: { roles: ['service'], tx: true, fn: async (conn, a) => {
    const o = await selectOne(conn, 'checkout_orders', { id: a._order, user_id: a._user }, true);
    if (!o || ['cancelled', 'refunded'].includes(o.status)) fail('Order unavailable for return');
    const items = Array.isArray(a._items) ? a._items : [];
    if (items.length < 1 || String(a._reason ?? '').trim().length < 5) fail('Invalid return');
    if (new Set(items.map((i) => String(i.id))).size !== items.length) fail('Duplicate return items');
    const previous = (await query(conn, "SELECT items FROM return_requests WHERE order_id=? AND status<>'rejected'", [a._order])).map((r) => fromDb('return_requests', r).items);
    for (const line of items) {
      const ordered = (o.items || []).filter((i) => String(i.id) === String(line.id));
      const orderedQty = ordered.length ? ordered.reduce((s, i) => s + Math.trunc(Number(i.qty) || 0), 0) : null;
      const used = previous.flat().filter((i) => String(i.id) === String(line.id)).reduce((s, i) => s + Math.trunc(Number(i.qty) || 0), 0);
      const want = Math.trunc(Number(line.qty));
      if (orderedQty === null || !(want >= 1) || used + want > orderedQty) fail('Return quantity exceeds ordered quantity');
    }
    const row = await insertRow(conn, 'return_requests', { order_id: a._order, user_id: a._user, customer_name: o.customer_name, items, reason: a._reason });
    await afterInsert(conn, 'return_requests', row);
    await insertRow(conn, 'return_history', { return_id: row.id, status: 'pending', refund_status: 'not_requested', note: 'Customer request', actor: a._user });
    return row.id;
  } },
  update_return_request: { roles: ['service'], tx: true, fn: async (conn, a) => {
    const r = await selectOne(conn, 'return_requests', { id: a._id }, true);
    if (!r) fail('Return not found');
    const order = await selectOne(conn, 'checkout_orders', { id: r.order_id });
    if (a._refund === 'refunded' && !['paid', 'refunded'].includes(order?.payment_status)) fail('Unpaid orders cannot be financially refunded');
    await updateRows(conn, 'return_requests', { status: a._status, refund_status: a._refund, internal_notes: a._note, updated_at: new Date() }, { id: a._id });
    await insertRow(conn, 'return_history', { return_id: a._id, status: a._status, refund_status: a._refund, note: a._note ?? '', actor: a._actor || null });
    return null;
  } },
};

export async function callRpc(name, args, ctx) {
  const def = RPC[name];
  if (!def) throw new ApiError(404, 'PGRST202', `Could not find the function public.${name} in the schema cache`);
  if (!def.roles.includes(ctx.role)) throw new ApiError(ctx.role === 'anon' ? 401 : 403, '42501', `permission denied for function ${name}`);
  return def.tx ? tx((conn) => def.fn(conn, args || {}, ctx)) : def.fn(null, args || {}, ctx);
}
