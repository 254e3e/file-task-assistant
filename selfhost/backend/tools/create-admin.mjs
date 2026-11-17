// Creates (or resets the password of) a Super Admin who signs in with a username.
// Set ADMIN_USERNAME and ADMIN_PASSWORD in .env, run this script once, then delete both lines from .env.
import './env.mjs';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
const username = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || '');
if (!/^[a-z0-9._-]{3,40}$/.test(username) || password.length < 8) { console.error('Set ADMIN_USERNAME (3-40 letters/numbers) and ADMIN_PASSWORD (8+ characters) in .env first.'); process.exit(1); }
const c = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, timezone: 'Z' });
await c.query("SET time_zone='+00:00'");
const now = new Date().toISOString().replace('T', ' ').replace('Z', '');
const hash = await bcrypt.hash(password, 10);
const [[existing]] = await c.query('SELECT user_id FROM admin_login_names WHERE username=?', [username]);
if (existing) {
  await c.query('UPDATE auth_users SET encrypted_password=?, updated_at=? WHERE id=?', [hash, now, existing.user_id]);
  await c.query("UPDATE admin_access SET active=1, role='super_admin', updated_at=? WHERE user_id=?", [now, existing.user_id]);
  console.log(`Password reset for admin "${username}".`);
} else {
  const id = randomUUID(); const email = `${username}@admin.captainmarine.local`;
  await c.beginTransaction();
  await c.query('INSERT INTO auth_users (id,email,encrypted_password,email_confirmed_at,raw_user_meta_data,raw_app_meta_data,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', [id, email, hash, now, JSON.stringify({ full_name: username }), JSON.stringify({ provider: 'email', providers: ['email'] }), now, now]);
  await c.query("INSERT INTO profiles (id,full_name,phone,updated_at,created_at,is_blocked) VALUES (?,?,'',?,?,0)", [id, username, now, now]);
  await c.query("INSERT INTO admin_access (user_id,role,active,permissions,updated_at) VALUES (?,'super_admin',1,'[]',?)", [id, now]);
  await c.query('INSERT INTO admin_login_names (user_id,username) VALUES (?,?)', [id, username]);
  await c.query("INSERT INTO user_roles (id,user_id,role,created_at) VALUES (?,?,'admin',?)", [randomUUID(), id, now]);
  await c.commit();
  console.log(`Super Admin "${username}" created. Sign in at /admin.`);
}
await c.end();
