// Self-hosted replacement for the sign-in service (subset of the GoTrue API used by @supabase/supabase-js).
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { ApiError, query, tx, uuid, nowDb, fromDbTime, insertRow } from './db.js';
import { afterUserCreated, claimOrders } from './hooks.js';
import { sendMail, mailConfigured } from './mail.js';
import { emailLayout, escapeMail } from './email-layout.js';

const ACCESS_TTL = 3600;
const REFRESH_REUSE_MS = 60e3;
const recentRefresh = new Map();
setInterval(() => { const old = Date.now() - REFRESH_REUSE_MS; for (const [k, v] of recentRefresh) if (v.at < old) recentRefresh.delete(k); }, 60e3).unref();
const b64u = (b) => Buffer.from(b).toString('base64url');
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const secret = () => { const s = process.env.JWT_SECRET; if (!s || s.length < 32) throw new Error('JWT_SECRET must be at least 32 characters'); return s; };

export function signJwt(payload) {
  const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64u(JSON.stringify(payload));
  const sig = createHmac('sha256', secret()).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}
export function verifyJwt(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const expect = createHmac('sha256', secret()).update(`${parts[0]}.${parts[1]}`).digest();
  const got = Buffer.from(parts[2], 'base64url');
  if (got.length !== expect.length || !timingSafeEqual(got, expect)) return null;
  try {
    const head = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    if (head.alg !== 'HS256') return null;
    const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    if (!p.exp || p.exp * 1000 < Date.now()) return null;
    return p;
  } catch { return null; }
}

// ---------- rate limiting (per IP + action, in memory) ----------
const hits = new Map();
function limit(ctx, action, max, windowMs) {
  const key = `${action}:${ctx.ip}`; const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + windowMs }); return; }
  if (++h.n > max) { console.warn(`[auth] too many ${action} attempts from ${ctx.ip}; blocked for a few minutes`); throw new ApiError(429, 'over_request_rate_limit', 'Too many requests. Please try again later.'); }
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, 60e3).unref();

// ---------- helpers ----------
const parseJson = (v) => (v == null ? {} : typeof v === 'string' ? JSON.parse(v) : v);
export function userJson(u) {
  return {
    id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, phone: '',
    email_confirmed_at: fromDbTime(u.email_confirmed_at), confirmed_at: fromDbTime(u.email_confirmed_at),
    last_sign_in_at: fromDbTime(u.last_sign_in_at),
    app_metadata: { provider: 'email', providers: ['email'], ...parseJson(u.raw_app_meta_data) },
    user_metadata: parseJson(u.raw_user_meta_data),
    identities: [{ id: u.id, user_id: u.id, identity_id: u.id, provider: 'email', identity_data: { sub: u.id, email: u.email, email_verified: !!u.email_confirmed_at }, created_at: fromDbTime(u.created_at), updated_at: fromDbTime(u.updated_at) }], created_at: fromDbTime(u.created_at), updated_at: fromDbTime(u.updated_at), is_anonymous: false,
  };
}
async function findUser(conn, where, val) {
  const [u] = await query(conn, `SELECT * FROM auth_users WHERE ${where}=? LIMIT 1`, [val]);
  return u || null;
}
const normEmail = (e) => String(e || '').trim().toLowerCase();
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 191;
function checkPassword(p) {
  if (typeof p !== 'string' || p.length < 6) throw new ApiError(422, 'weak_password', 'Password should be at least 6 characters.');
  if (p.length > 72) throw new ApiError(422, 'weak_password', 'Password is too long.');
}
function err400(code, msg, status = 400) { return new ApiError(status, code, msg); }

async function issueSession(conn, u, sessionId = uuid(), amr = 'password') {
  const now = Math.floor(Date.now() / 1000);
  const user = userJson(u);
  const access = signJwt({
    aud: 'authenticated', exp: now + ACCESS_TTL, iat: now, iss: `${siteUrl()}/sb/auth/v1`, sub: u.id, email: u.email, phone: '',
    app_metadata: user.app_metadata, user_metadata: user.user_metadata, role: 'authenticated', aal: 'aal1',
    amr: [{ method: amr, timestamp: now }], session_id: sessionId, is_anonymous: false,
  });
  const refresh = b64u(randomBytes(32));
  await query(conn, 'INSERT INTO auth_refresh_tokens (token_hash, user_id, session_id, revoked, created_at) VALUES (?,?,?,0,?)', [sha256(refresh), u.id, sessionId, nowDb()]);
  return { access_token: access, token_type: 'bearer', expires_in: ACCESS_TTL, expires_at: now + ACCESS_TTL, refresh_token: refresh, user };
}
export const siteUrl = () => String(process.env.SITE_URL || '').replace(/\/+$/, '');
function safeRedirect(target, fallback = '/') {
  const base = siteUrl();
  try { const u = new URL(target, base || 'http://localhost'); if (!base || u.origin === new URL(base).origin) return u.toString(); } catch { /* ignore */ }
  return (base || '') + fallback;
}

export async function createUser(conn, { email, password, meta = {}, confirmed }) {
  email = normEmail(email);
  if (!validEmail(email)) throw err400('validation_failed', 'Unable to validate email address: invalid format', 400);
  if (await findUser(conn, 'email', email)) throw err400('user_already_exists', 'User already registered', 422);
  const id = uuid(); const now = nowDb();
  await query(conn, 'INSERT INTO auth_users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
    [id, email, password ? await bcrypt.hash(password, 10) : null, confirmed ? now : null, JSON.stringify(meta || {}), JSON.stringify({ provider: 'email', providers: ['email'] }), now, now]);
  const u = await findUser(conn, 'id', id);
  await afterUserCreated(conn, { ...u, raw_user_meta_data: meta || {}, email_confirmed_at: u.email_confirmed_at });
  return u;
}

async function sendLink(conn, u, type, redirectTo) {
  const token = b64u(randomBytes(24));
  const col = type === 'signup' ? 'confirmation_token_hash' : 'recovery_token_hash';
  await query(conn, `UPDATE auth_users SET ${col}=?, recovery_sent_at=?, updated_at=? WHERE id=?`, [sha256(token), nowDb(), nowDb(), u.id]);
  const link = `${siteUrl()}/sb/auth/v1/verify?token=${token}&type=${type}&redirect_to=${encodeURIComponent(safeRedirect(redirectTo || siteUrl() + '/my-account'))}`;
  const subject = type === 'signup' ? 'Confirm your email — Captain Marine UAE' : type === 'invite' ? 'You have been invited — Captain Marine UAE' : 'Reset your password — Captain Marine UAE';
  const action = type === 'signup' ? 'Confirm your email' : type === 'invite' ? 'Accept invitation and set your password' : 'Reset your password';
  await sendMail({
    to: u.email, subject,
    text: `${action}:\n${link}\n\nIf you did not request this, you can ignore this email.`,
    html: emailLayout({ title: action, site: siteUrl(), content: `<p><a href="${escapeMail(link)}" style="font-weight:700">${escapeMail(action)}</a></p><p>If you did not request this, you can ignore this email.</p>`, footer: 'Captain Marine UAE · Account security' }),
  });
}

// ---------- request handler ----------
export async function handleAuth(req, path, ctx) {
  const url = new URL(req.url);
  const body = req.method === 'GET' || req.method === 'HEAD' ? {} : await req.text().then((t) => (t ? JSON.parse(t) : {}));
  const json = (status, data, headers = {}) => new Response(data === null ? null : JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } });
  const requireConfirm = mailConfigured() && process.env.AUTH_AUTOCONFIRM !== 'true';

  if (path === '/settings') return json(200, { external: { email: true, google: false }, disable_signup: false, mailer_autoconfirm: !requireConfirm, phone_autoconfirm: false, sms_provider: '' });
  if (path === '/health') return json(200, { name: 'selfhost-auth', version: '1' });

  if (path === '/signup' && req.method === 'POST') {
    limit(ctx, 'signup', 10, 3600e3);
    checkPassword(body.password);
    return tx(async (conn) => {
      const email = normEmail(body.email);
      const existing = await findUser(conn, 'email', email);
      if (existing && requireConfirm && !existing.email_confirmed_at) { await sendLink(conn, existing, 'signup', url.searchParams.get('redirect_to')); return json(200, userJson(existing)); }
      // Like the hosted service: an address that already has an account gets an empty identities list, so the website says "please log in".
      if (existing) return json(200, { ...userJson(existing), identities: [] });
      const u = await createUser(conn, { email, password: body.password, meta: body.data || {}, confirmed: !requireConfirm });
      if (requireConfirm) { await sendLink(conn, u, 'signup', url.searchParams.get('redirect_to')); return json(200, userJson(u)); }
      await query(conn, 'UPDATE auth_users SET last_sign_in_at=? WHERE id=?', [nowDb(), u.id]);
      return json(200, await issueSession(conn, await findUser(conn, 'id', u.id)));
    });
  }

  if (path === '/token' && req.method === 'POST') {
    const grant = url.searchParams.get('grant_type');
    if (grant === 'password') {
      limit(ctx, 'login', 20, 15 * 60e3);
      return tx(async (conn) => {
        const email = normEmail(body.email);
        const u = await findUser(conn, 'email', email);
        // The reason is written to the server log (cPanel > Setup Node.js App > log / stderr.log), never to the visitor.
        const why = (reason) => console.warn(`[auth] sign-in refused: ${reason}`);
        if (!u) { why('no account with this email'); return json(400, { code: 'invalid_credentials', error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' }); }
        const hash = String(u.encrypted_password || '').trim();
        const ok = /^\$2[abxy]\$\d\d\$/.test(hash) && await bcrypt.compare(String(body.password || ''), hash);
        if (!ok) { why(hash ? 'wrong password' : 'account has no password (run create-admin)'); return json(400, { code: 'invalid_credentials', error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' }); }
        if (!u.email_confirmed_at) { why('email not confirmed'); return json(400, { code: 'email_not_confirmed', error: 'invalid_grant', error_description: 'Email not confirmed', msg: 'Email not confirmed' }); }
        if (u.banned_until && new Date(String(u.banned_until).replace(' ', 'T') + 'Z') > new Date()) { why('account is blocked'); return json(400, { code: 'user_banned', msg: 'User is banned' }); }
        await query(conn, 'UPDATE auth_users SET last_sign_in_at=? WHERE id=?', [nowDb(), u.id]);
        return json(200, await issueSession(conn, await findUser(conn, 'id', u.id)));
      });
    }
    if (grant === 'refresh_token') {
      limit(ctx, 'refresh', 120, 15 * 60e3);
      return tx(async (conn) => {
        const presented = sha256(String(body.refresh_token || ''));
        const [t] = await query(conn, 'SELECT * FROM auth_refresh_tokens WHERE token_hash=? FOR UPDATE', [presented]);
        // Two tabs, or a reply lost on a weak connection, may send the same token twice: hand back the session just issued instead of signing the customer out.
        const recent = recentRefresh.get(presented);
        if (t && Number(t.revoked) && recent && recent.at > Date.now() - REFRESH_REUSE_MS) {
          const u = await findUser(conn, 'id', t.user_id);
          if (u) return json(200, await issueSession(conn, u, t.session_id));
        }
        if (!t || Number(t.revoked)) {
          if (t) await query(conn, 'UPDATE auth_refresh_tokens SET revoked=1 WHERE session_id=?', [t.session_id]); // reuse detected
          return json(400, { code: 'refresh_token_not_found', error: 'invalid_grant', error_description: 'Invalid Refresh Token: Refresh Token Not Found', msg: 'Invalid Refresh Token' });
        }
        await query(conn, 'UPDATE auth_refresh_tokens SET revoked=1 WHERE token_hash=?', [t.token_hash]);
        recentRefresh.set(presented, { at: Date.now() });
        const u = await findUser(conn, 'id', t.user_id);
        if (!u) return json(400, { code: 'user_not_found', error: 'invalid_grant', msg: 'User not found' });
        return json(200, await issueSession(conn, u, t.session_id));
      });
    }
    return json(400, { code: 'unsupported_grant_type', error: 'unsupported_grant_type', msg: 'Unsupported grant type' });
  }

  if (path === '/resend' && req.method === 'POST') {
    limit(ctx, 'resend', 5, 3600e3);
    if (body.type === 'signup' && mailConfigured()) {
      await tx(async (conn) => { const u = await findUser(conn, 'email', normEmail(body.email)); if (u && !u.email_confirmed_at) await sendLink(conn, u, 'signup', body.options?.email_redirect_to || url.searchParams.get('redirect_to')); });
    }
    return json(200, {});
  }

  if (path === '/recover' && req.method === 'POST') {
    limit(ctx, 'recover', 5, 3600e3);
    if (!mailConfigured()) return json(500, { code: 'unexpected_failure', msg: 'Password reset email is not configured on this server (SMTP settings missing).' });
    await tx(async (conn) => { const u = await findUser(conn, 'email', normEmail(body.email)); if (u) await sendLink(conn, u, 'recovery', url.searchParams.get('redirect_to')); });
    return json(200, {});
  }

  if (path === '/verify' && req.method === 'GET') {
    const type = url.searchParams.get('type'); const token = url.searchParams.get('token') || '';
    const redirect = safeRedirect(url.searchParams.get('redirect_to') || siteUrl() + '/my-account');
    return tx(async (conn) => {
      const col = type === 'signup' ? 'confirmation_token_hash' : 'recovery_token_hash';
      const u = token ? await findUser(conn, col, sha256(token)) : null;
      const fresh = u && u.recovery_sent_at && new Date(String(u.recovery_sent_at).replace(' ', 'T') + 'Z').getTime() > Date.now() - 24 * 3600e3;
      if (!u || !fresh) return new Response(null, { status: 303, headers: { location: `${redirect}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired` } });
      const confirmNow = !u.email_confirmed_at;
      await query(conn, `UPDATE auth_users SET ${col}=NULL, email_confirmed_at=COALESCE(email_confirmed_at, ?), last_sign_in_at=?, updated_at=? WHERE id=?`, [nowDb(), nowDb(), nowDb(), u.id]);
      const fresh2 = await findUser(conn, 'id', u.id);
      if (confirmNow) await claimOrders(conn, fresh2);
      const s = await issueSession(conn, fresh2, uuid(), 'otp');
      const frag = new URLSearchParams({ access_token: s.access_token, expires_at: String(s.expires_at), expires_in: String(s.expires_in), refresh_token: s.refresh_token, token_type: 'bearer', type: type === 'signup' ? 'signup' : type === 'invite' ? 'invite' : 'recovery' });
      return new Response(null, { status: 303, headers: { location: `${redirect.split('#')[0]}#${frag}` } });
    });
  }

  if (path === '/user') {
    if (!ctx.uid) return json(401, { code: 'no_authorization', msg: 'This endpoint requires a valid Bearer token' });
    if (req.method === 'GET') { const u = await findUser(null, 'id', ctx.uid); return u ? json(200, userJson(u)) : json(403, { code: 'user_not_found', msg: 'User from sub claim in JWT does not exist' }); }
    if (req.method === 'PUT') {
      return tx(async (conn) => {
        const u = await findUser(conn, 'id', ctx.uid); if (!u) return json(404, { code: 'user_not_found', msg: 'User not found' });
        if (body.password !== undefined) { checkPassword(body.password); await query(conn, 'UPDATE auth_users SET encrypted_password=?, updated_at=? WHERE id=?', [await bcrypt.hash(body.password, 10), nowDb(), u.id]); }
        if (body.data && typeof body.data === 'object') await query(conn, 'UPDATE auth_users SET raw_user_meta_data=?, updated_at=? WHERE id=?', [JSON.stringify({ ...parseJson(u.raw_user_meta_data), ...body.data }), nowDb(), u.id]);
        if (body.email && normEmail(body.email) !== u.email) {
          const e = normEmail(body.email); if (!validEmail(e)) throw err400('validation_failed', 'Invalid email');
          if (await findUser(conn, 'email', e)) throw err400('email_exists', 'A user with this email address has already been registered', 422);
          await query(conn, 'UPDATE auth_users SET email=?, updated_at=? WHERE id=?', [e, nowDb(), u.id]);
        }
        return json(200, userJson(await findUser(conn, 'id', u.id)));
      });
    }
  }

  if (path === '/logout' && req.method === 'POST') {
    if (ctx.uid) {
      const scope = url.searchParams.get('scope') || 'global';
      if (scope === 'global') await query(null, 'UPDATE auth_refresh_tokens SET revoked=1 WHERE user_id=?', [ctx.uid]);
      else if (scope === 'local') await query(null, 'UPDATE auth_refresh_tokens SET revoked=1 WHERE session_id=?', [ctx.sessionId || '']);
      else await query(null, 'UPDATE auth_refresh_tokens SET revoked=1 WHERE user_id=? AND session_id<>?', [ctx.uid, ctx.sessionId || '']);
    }
    return new Response(null, { status: 204 });
  }

  // ---------- admin API (trusted server code only) ----------
  if (path === '/invite' || path.startsWith('/admin/')) {
    if (ctx.role !== 'service') return json(403, { code: 'not_admin', msg: 'User not allowed' });
    if (path === '/invite' && req.method === 'POST') {
      return tx(async (conn) => {
        const u = await createUser(conn, { email: body.email, password: null, meta: body.data || {}, confirmed: false });
        if (mailConfigured()) await sendLink(conn, u, 'invite', url.searchParams.get('redirect_to'));
        return json(200, userJson(u));
      });
    }
    if (path === '/admin/users' && req.method === 'GET') {
      const page = Math.max(1, Number(url.searchParams.get('page') || 1)); const per = Math.min(1000, Math.max(1, Number(url.searchParams.get('per_page') || 50)));
      const rows = await query(null, 'SELECT * FROM auth_users ORDER BY created_at LIMIT ? OFFSET ?', [per, (page - 1) * per]);
      const [c] = await query(null, 'SELECT COUNT(*) n FROM auth_users');
      return json(200, { users: rows.map(userJson), aud: 'authenticated' }, { 'x-total-count': String(c.n) });
    }
    if (path === '/admin/users' && req.method === 'POST') {
      return tx(async (conn) => { if (body.password) checkPassword(body.password); const u = await createUser(conn, { email: body.email, password: body.password || null, meta: body.user_metadata || {}, confirmed: !!body.email_confirm }); return json(200, userJson(u)); });
    }
    const m = path.match(/^\/admin\/users\/([0-9a-f-]{36})$/);
    if (m) {
      if (req.method === 'GET') { const u = await findUser(null, 'id', m[1]); return u ? json(200, userJson(u)) : json(404, { code: 'user_not_found', msg: 'User not found' }); }
      if (req.method === 'PUT') {
        return tx(async (conn) => {
          const u = await findUser(conn, 'id', m[1]); if (!u) return json(404, { code: 'user_not_found', msg: 'User not found' });
          if (body.password) { checkPassword(body.password); await query(conn, 'UPDATE auth_users SET encrypted_password=? WHERE id=?', [await bcrypt.hash(body.password, 10), u.id]); }
          if (body.email) await query(conn, 'UPDATE auth_users SET email=? WHERE id=?', [normEmail(body.email), u.id]);
          if (body.email_confirm) { await query(conn, 'UPDATE auth_users SET email_confirmed_at=COALESCE(email_confirmed_at,?) WHERE id=?', [nowDb(), u.id]); await claimOrders(conn, await findUser(conn, 'id', u.id)); }
          if (body.user_metadata) await query(conn, 'UPDATE auth_users SET raw_user_meta_data=? WHERE id=?', [JSON.stringify({ ...parseJson(u.raw_user_meta_data), ...body.user_metadata }), u.id]);
          if (body.ban_duration !== undefined) await query(conn, 'UPDATE auth_users SET banned_until=? WHERE id=?', [body.ban_duration === 'none' ? null : '2999-01-01 00:00:00', u.id]);
          await query(conn, 'UPDATE auth_users SET updated_at=? WHERE id=?', [nowDb(), u.id]);
          return json(200, userJson(await findUser(conn, 'id', u.id)));
        });
      }
      if (req.method === 'DELETE') {
        await tx(async (conn) => {
          for (const t of ['auth_refresh_tokens:user_id', 'user_roles:user_id', 'profiles:id']) { const [tb, c] = t.split(':'); await query(conn, `DELETE FROM ${tb} WHERE ${c}=?`, [m[1]]); }
          await query(conn, 'DELETE FROM auth_users WHERE id=?', [m[1]]);
        });
        return json(200, {});
      }
    }
  }
  return json(404, { code: 'not_found', msg: 'Not found' });
}

export { insertRow };
