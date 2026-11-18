// Creates a Super Admin, or safely repairs/resets an existing one (never duplicates, never touches customers).
// 1) Put ADMIN_USERNAME and ADMIN_PASSWORD in .env   2) run "create-admin"   3) remove both lines from .env.
import { dbConfig } from './env.mjs';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';

const username = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || '');
if (!/^[a-z0-9._-]{3,40}$/.test(username)) { console.error('ADMIN_USERNAME is missing or invalid in .env (3-40 letters, numbers, dot, dash or underscore).'); process.exit(1); }
if (password.length < 8 || password.length > 72) { console.error('ADMIN_PASSWORD in .env must be 8 to 72 characters.'); process.exit(1); }
if (/^\s|\s$/.test(password)) { console.error('ADMIN_PASSWORD starts or ends with a space. Remove the space (or wrap the whole password in "double quotes").'); process.exit(1); }

const c = await mysql.createConnection(dbConfig()).catch((e) => { console.error('Cannot connect to the database. Check DB_NAME, DB_USER, DB_PASSWORD in .env.\n', e.message); process.exit(1); });
await c.query("SET time_zone='+00:00'");
const now = new Date().toISOString().replace('T', ' ').replace('Z', '');
const hash = await bcrypt.hash(password, 10);
console.log(`Database: ${process.env.DB_NAME}`);

await c.beginTransaction();
try {
  // Find the admin: by username first, then by its sign-in address (repairs a missing username link).
  const [[link]] = await c.query('SELECT user_id FROM admin_login_names WHERE LOWER(username)=?', [username]);
  const loginEmail = `${username}@admin.captainmarine.local`;
  let userId = link?.user_id;
  let [[user]] = userId ? await c.query('SELECT id,email FROM auth_users WHERE id=?', [userId]) : [[]];
  if (!user) { [[user]] = await c.query('SELECT id,email FROM auth_users WHERE email=?', [loginEmail]); }
  if (user) userId = user.id;

  if (user) {
    // Existing admin: new password + confirmed + not blocked; sign out old sessions.
    await c.query('UPDATE auth_users SET encrypted_password=?, email_confirmed_at=COALESCE(email_confirmed_at, ?), banned_until=NULL, updated_at=? WHERE id=?', [hash, now, now, userId]);
    await c.query('UPDATE auth_refresh_tokens SET revoked=1 WHERE user_id=?', [userId]);
    console.log(`Existing admin "${username}" found (sign-in address ${user.email}). Password reset.`);
  } else {
    if (userId) console.log(`Username "${username}" pointed to a missing account; recreating that account with the same ID.`);
    userId = userId || randomUUID();
    await c.query('INSERT INTO auth_users (id,email,encrypted_password,email_confirmed_at,raw_user_meta_data,raw_app_meta_data,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', [userId, loginEmail, hash, now, JSON.stringify({ full_name: username }), JSON.stringify({ provider: 'email', providers: ['email'] }), now, now]);
    console.log(`New Super Admin "${username}" created.`);
  }
  await c.query("INSERT INTO profiles (id,full_name,phone,updated_at,created_at,is_blocked) VALUES (?,?,'',?,?,0) ON DUPLICATE KEY UPDATE is_blocked=0", [userId, username, now, now]);
  await c.query("INSERT INTO admin_access (user_id,role,active,permissions,updated_at) VALUES (?,'super_admin',1,'[]',?) ON DUPLICATE KEY UPDATE role='super_admin', active=1, updated_at=VALUES(updated_at)", [userId, now]);
  const [[mapped]] = await c.query('SELECT user_id FROM admin_login_names WHERE user_id=?', [userId]);
  if (mapped) await c.query('UPDATE admin_login_names SET username=? WHERE user_id=?', [username, userId]);
  else await c.query('INSERT INTO admin_login_names (user_id,username) VALUES (?,?)', [userId, username]);
  const [[role]] = await c.query("SELECT id FROM user_roles WHERE user_id=? AND role='admin'", [userId]);
  if (!role) await c.query("INSERT INTO user_roles (id,user_id,role,created_at) VALUES (?,?,'admin',?)", [randomUUID(), userId, now]);
  await c.commit();
} catch (e) { await c.rollback(); console.error('Nothing was changed. Error:', e.message); process.exit(1); }

// Verify exactly what the sign-in page will check.
const [[v]] = await c.query(`SELECT u.encrypted_password h, u.email_confirmed_at conf, u.banned_until ban, a.active, a.role
  FROM admin_login_names n JOIN auth_users u ON u.id=n.user_id LEFT JOIN admin_access a ON a.user_id=n.user_id WHERE n.username=?`, [username]);
const okPw = v && await bcrypt.compare(password, v.h);
console.log(`Check: username linked ${v ? 'YES' : 'NO'} | password matches ${okPw ? 'YES' : 'NO'} | confirmed ${v?.conf ? 'YES' : 'NO'} | not blocked ${v && !v.ban ? 'YES' : 'NO'} | access active ${v && Number(v.active) ? 'YES' : 'NO'} | role ${v?.role}`);
await c.end();
if (!okPw) process.exit(1);
console.log(`Done. Restart the app, then sign in at ${String(process.env.SITE_URL || '').replace(/\/+$/, '')}/admin with username "${username}". Now remove ADMIN_USERNAME and ADMIN_PASSWORD from .env.`);
