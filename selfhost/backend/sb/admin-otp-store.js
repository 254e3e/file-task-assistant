// cPanel-only transaction adapter. Reuses private catalog rows; no schema/data migration.
import bcrypt from 'bcryptjs';
import { query, tx, nowDb, insertRow } from './db.js';
import { afterCommit } from './transaction-effects.js';
import { sendMail, loadNotificationSettings, smtpConfig } from './mail.js';
import { createAdminRecovery } from './admin-otp.js';
const parse = value => typeof value === 'string' ? JSON.parse(value) : value;
export async function adminOtpRecovery(body) {
  return createAdminRecovery({
    secret: process.env.JWT_SECRET,
    send: async (email, code, kind) => {
      try {
        const ok = await sendMail({ to: email, subject: `Captain Marine — ${kind === 'password' ? 'Reset Password' : 'Change Username'} verification`, text: `Your verification code is ${code}. It expires in 5 minutes. If you did not request this, ignore this email.`, html: `<p>Your verification code is <strong>${code}</strong>.</p><p>It expires in 5 minutes. If you did not request this, ignore this email.</p>` });
        if (!ok) console.error('[admin-otp] email not accepted');
      } catch { console.error('[admin-otp] email delivery failed'); }
    },
    transaction: fn => tx(async conn => fn({
      primary: async () => {
        // Lock the single primary identity before its operation rows, serializing resend/verify/update.
        const accounts = await query(conn, "SELECT user_id FROM admin_access WHERE active=1 AND role='super_admin' ORDER BY user_id FOR UPDATE");
        if (accounts.length !== 1) return null;
        const settings = await loadNotificationSettings(conn);
        if (!smtpConfig(settings)) throw new Error('SMTP email is not configured on this server.');
        const [contact] = await query(conn, "SELECT data FROM catalog_items WHERE kind='site_settings' AND id='contact'");
        const contactData = contact ? parse(contact.data) : {};
        const email = contactData?.value?.email || process.env.ADMIN_EMAIL;
        if (!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email || '')) return null;
        return { id: accounts[0].user_id, email };
      },
      read: async id => { const [row] = await query(conn, "SELECT data FROM catalog_items WHERE kind='private_settings' AND id=? FOR UPDATE", [id]); return row ? parse(row.data) : null; },
      save: (id, data) => query(conn, "INSERT INTO catalog_items(kind,id,data,updated_at) VALUES ('private_settings',?,?,?) ON DUPLICATE KEY UPDATE data=VALUES(data),updated_at=VALUES(updated_at)", [id, JSON.stringify(data), nowDb()]),
      remove: id => query(conn, "DELETE FROM catalog_items WHERE kind='private_settings' AND id=?", [id]),
      audit: (id, action) => insertRow(conn, 'admin_activity', { actor: id, action: `Admin access: ${action}`, target: 'Primary administrator recovery', details: {} }),
      afterCommit: task => afterCommit(conn, task),
      update: async (id, kind, value) => {
        if (kind === 'username') {
          const taken = await query(conn, 'SELECT user_id FROM admin_login_names WHERE username=? AND user_id<>?', [value, id]);
          if (taken.length) throw new Error('That username is already in use.');
          await query(conn, 'UPDATE admin_login_names SET username=? WHERE user_id=?', [value, id]);
        } else {
          await query(conn, 'UPDATE auth_users SET encrypted_password=?,updated_at=? WHERE id=?', [await bcrypt.hash(value, 10), nowDb(), id]);
          await query(conn, 'UPDATE auth_refresh_tokens SET revoked=1 WHERE user_id=?', [id]);
        }
      },
    })),
  })(body);
}
