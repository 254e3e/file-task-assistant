import { canClaimHistoricalOrders } from './registration.js';
// Re-implementation of the original database triggers. Every function runs inside the caller's transaction.
import { ApiError, insertRow, query, selectOne, updateRows, nowDb, fromDb, q } from './db.js';
import { afterCommit } from './transaction-effects.js';

async function notify(conn, section, title, target) {
  await insertRow(conn, 'admin_notifications', { section, title, target: String(target) });
}

async function alertPrefs(conn) {
  const { loadNotificationSettings, notificationPrefs } = await import('./mail.js');
  return notificationPrefs(await loadNotificationSettings(conn));
}

async function submissionEmail(conn, table, row) {
  const prefs = await alertPrefs(conn);
  if (!prefs.enabled || !prefs.contact_alerts) return;
  const setting = await selectOne(conn, 'catalog_items', { kind: 'site_settings', id: 'contact' });
  const officialEmail = prefs.business_email || (typeof setting?.data?.value?.email === 'string' ? setting.data.value.email : '');
  afterCommit(conn, async () => {
    const { sendSubmissionEmail } = await import('./submission-mail.js');
    await sendSubmissionEmail(table, row, { officialEmail });
  });
}

export async function afterInsert(conn, table, row) {
  if (table === 'checkout_orders') {
    const contactSetting = await selectOne(conn, 'catalog_items', { kind: 'site_settings', id: 'contact' });
    const prefs = await alertPrefs(conn);
    const officialEmail = prefs.business_email || (typeof contactSetting?.data?.value?.email === 'string' ? contactSetting.data.value.email : '');
    afterCommit(conn, async () => {
      const { sendOrderEmails } = await import('./order-mail.js');
      await sendOrderEmails(row, { officialEmail, kinds: prefs.enabled && prefs.order_alerts ? ['admin', 'customer'] : ['customer'] });
    });
    // link_completed_checkout
    await query(conn, "UPDATE incomplete_orders SET status='converted', converted_order_id=?, last_activity_at=? WHERE session_id=? AND converted_order_id IS NULL", [row.id, nowDb(), row.submission_id]);
    // management_event
    await notify(conn, 'orders', 'New order ' + row.order_number, row.id);
    // deduct_order_stock
    const totals = new Map();
    for (const line of Array.isArray(row.items) ? row.items : []) {
      const id = line && line.id != null ? String(line.id) : null;
      if (id === null) continue;
      totals.set(id, (totals.get(id) || 0) + Math.trunc(Number(line.qty) || 0));
    }
    for (const id of [...totals.keys()].sort()) {
      const qty = totals.get(id);
      const level = await selectOne(conn, 'inventory_levels', { product_id: id }, true);
      if (!level) continue;
      if (level.quantity < qty) throw new ApiError(400, 'P0001', 'Insufficient stock');
      await updateRows(conn, 'inventory_levels', { quantity: level.quantity - qty, updated_at: new Date() }, { product_id: id });
      await afterInventoryChange(conn, { ...level, quantity: level.quantity - qty });
      await insertRow(conn, 'stock_movements', { product_id: id, before_quantity: level.quantity, after_quantity: level.quantity - qty, reason: 'Order placed', order_id: row.id });
    }
  } else if (table === 'profiles') await notify(conn, 'customers', 'New customer', row.id);
  else if (table === 'contact_messages') {
    await notify(conn, 'messages', 'New customer inquiry', row.id);
    const setting = await selectOne(conn, 'catalog_items', { kind: 'site_settings', id: 'contact' });
    let data = setting?.data; if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
    const prefs = await alertPrefs(conn);
    const officialEmail = prefs.business_email || (typeof data?.value?.email === 'string' ? data.value.email : '');
    if (String(row.subject).startsWith('Price Request —')) afterCommit(conn, async () => {
      const { sendPriceRequestEmails } = await import('./price-request-mail.js');
      await sendPriceRequestEmails(row, { officialEmail, kinds: prefs.enabled && prefs.contact_alerts ? ['admin', 'customer'] : ['customer'] });
    });
    else if (prefs.enabled && prefs.contact_alerts) afterCommit(conn, async () => {
      const { sendInquiryEmail } = await import('./inquiry-mail.js');
      await sendInquiryEmail(row, { officialEmail });
    });
  }
  else if (table === 'return_requests') {
    await notify(conn, 'returns', 'New return request', row.id);
    await submissionEmail(conn, table, row);
  }
  else if (table === 'newsletter_subscribers' || table === 'product_reviews') await submissionEmail(conn, table, row);
  else if (table === 'inventory_levels') await afterInventoryChange(conn, row);
  else if (table === 'admin_activity' && String(row.action || '').startsWith('Admin access')) {
    // cPanel copy of admin device/access security events: one JSON line per event in <app>/logs/admin-security.log
    // (outside the public web folder), reviewable from cPanel File Manager. Written after commit only.
    afterCommit(conn, async () => {
      try {
        const { appendFile, mkdir } = await import('node:fs/promises');
        const { join, resolve } = await import('node:path');
        const dir = process.env.SECURITY_LOG_DIR || resolve(process.env.UPLOADS_DIR || join(process.cwd(), 'uploads'), '..', 'logs');
        await mkdir(dir, { recursive: true, mode: 0o700 });
        const line = JSON.stringify({ at: new Date().toISOString(), action: row.action, target: row.target, by: row.actor || '', details: row.details || {} });
        await appendFile(join(dir, 'admin-security.log'), line + '\n', { mode: 0o600 });
      } catch (e) { console.error('[security-log] write failed', e?.code || e); }
    });
  }
}

export async function afterUpdate(conn, table, row) {
  if (table === 'inventory_levels') await afterInventoryChange(conn, row);
}

async function afterInventoryChange(conn, row) {
  if (Number(row.quantity) <= Number(row.low_threshold)) await notify(conn, 'inventory', Number(row.quantity) === 0 ? 'Out of stock' : 'Low stock', row.product_id);
}

// protect_super_admin (BEFORE UPDATE OR DELETE on admin_access)
export async function beforeChange(conn, table, oldRow, newRow /* null for delete */) {
  if (table !== 'admin_access') return;
  await query(conn, 'SELECT user_id FROM admin_access WHERE role=? FOR UPDATE', ['super_admin']);
  if (oldRow.role === 'super_admin' && oldRow.active && (!newRow || !newRow.active || newRow.role !== 'super_admin')) {
    const others = await query(conn, "SELECT 1 FROM admin_access WHERE role='super_admin' AND active=1 AND user_id<>? LIMIT 1", [oldRow.user_id]);
    if (!others.length) throw new ApiError(400, 'P0001', 'The last active Super Admin cannot be removed or disabled');
  }
}

export const tablesWithInsertHooks = new Set(['checkout_orders', 'profiles', 'contact_messages', 'return_requests', 'inventory_levels', 'newsletter_subscribers', 'product_reviews', 'admin_activity']);

// Auth lifecycle (create_customer_profile + claim_customer_orders)
export async function afterUserCreated(conn, user) {
  const meta = user.raw_user_meta_data || {};
  const exists = await selectOne(conn, 'profiles', { id: user.id });
  if (!exists) {
    const profile = await insertRow(conn, 'profiles', {
      id: user.id,
      full_name: String(meta.full_name ?? meta.name ?? '').slice(0, 120),
      phone: String(meta.phone ?? '').slice(0, 30),
    });
    await afterInsert(conn, 'profiles', profile);
  }
  if (user.email_confirmed_at) await claimOrders(conn, user);
}
export async function claimOrders(conn, user) {
  if (!canClaimHistoricalOrders(user)) return;
  await query(conn, "UPDATE checkout_orders SET user_id=? WHERE user_id IS NULL AND LOWER(JSON_UNQUOTE(JSON_EXTRACT(billing,'$.email')))=LOWER(?)", [user.id, user.email]);
}
export { fromDb, q };
