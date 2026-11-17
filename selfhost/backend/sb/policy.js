// Row-level access rules copied from the original database policies.
// service = trusted server code (full access); authenticated = signed-in user; anon = visitor.
import { query } from './db.js';
import { ADMIN_SECTIONS } from './sections.js';

// table -> { select|insert|update|delete: owner column }
const OWN = {
  admin_access: { select: 'user_id' },
  checkout_orders: { select: 'user_id' },
  customer_addresses: { select: 'user_id', insert: 'user_id', update: 'user_id', delete: 'user_id' },
  notification_receipts: { select: 'user_id', insert: 'user_id', update: 'user_id', delete: 'user_id' },
  product_reviews: { select: 'user_id' },
  profiles: { select: 'id', insert: 'id', update: 'id' },
  return_requests: { select: 'user_id' },
  user_roles: { select: 'user_id' },
};

// Returns { allowed:false } or { allowed:true, where:[sql, params] | null, check:(row)=>bool }
export async function rule(table, op, ctx) {
  if (ctx.role === 'service') return { allowed: true, where: null, check: () => true };
  if (ctx.role !== 'authenticated' || !ctx.uid) return { allowed: false };
  if (table === 'admin_notifications' && op === 'select') {
    const [a] = await query(null, 'SELECT role, active, permissions FROM admin_access WHERE user_id=?', [ctx.uid]);
    if (!a || !Number(a.active)) return { allowed: true, where: ['1=0', []], check: () => false };
    const perms = typeof a.permissions === 'string' ? JSON.parse(a.permissions) : a.permissions || [];
    const sections = a.role === 'super_admin' ? ADMIN_SECTIONS : perms;
    if (!sections.length) return { allowed: true, where: ['1=0', []], check: () => false };
    return { allowed: true, where: [`\`section\` IN (${sections.map(() => '?').join(',')})`, sections], check: () => true };
  }
  const col = OWN[table]?.[op];
  if (!col) return { allowed: false };
  return { allowed: true, where: [`\`${col}\`=?`, [ctx.uid]], check: (row) => String(row[col] ?? '') === ctx.uid };
}
