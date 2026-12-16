// Entry point of the self-hosted backend API, mounted at /sb (same protocol as the original cloud backend).
import { handleRest, restError } from './rest.js';
import { handleAuth, verifyJwt } from './auth.js';
import { handleStorage } from './storage.js';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, prefer, range, accept-profile, content-profile, x-upsert, x-supabase-api-version',
  'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE, HEAD, OPTIONS',
  'access-control-expose-headers': 'content-range, x-total-count',
};

// internal=true only for requests made by the app's own server code inside this process.
export function identify(req, internal, ip) {
  const service = process.env.SERVICE_ROLE_KEY;
  const bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const apikey = req.headers.get('apikey') || '';
  if (bearer && bearer !== apikey) {
    if (internal && service && bearer === service) return { role: 'service', ip };
    const claims = verifyJwt(bearer);
    if (claims && claims.role === 'authenticated') return { role: 'authenticated', uid: claims.sub, email: claims.email, sessionId: claims.session_id, ip };
    if (bearer.split('.').length === 3) return { role: 'invalid', ip };
  }
  if (internal && service && apikey === service) return { role: 'service', ip };
  return { role: 'anon', ip };
}

export async function handleSb(req, { internal = false, ip = 'unknown' } = {}) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/sb/, '');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  let res;
  try {
    const ctx = identify(req, internal, ip);
    if (ctx.role === 'invalid' && !path.startsWith('/auth/v1/token') && !path.startsWith('/auth/v1/logout')) {
      res = new Response(JSON.stringify({ code: 'bad_jwt', message: 'JWT expired', msg: 'invalid JWT: token is expired or invalid' }), { status: 401, headers: { 'content-type': 'application/json' } });
    } else {
      if (ctx.role === 'invalid') ctx.role = 'anon';
      if (ctx.role === 'authenticated') {
        // Admin access tokens must still have a live session after an OTP password reset.
        const { query } = await import('./db.js');
        const admins = await query(null, 'SELECT user_id FROM admin_access WHERE user_id=? AND active=1', [ctx.uid]);
        if (admins.length) {
          const sessions = await query(null, 'SELECT token_hash FROM auth_refresh_tokens WHERE user_id=? AND session_id=? AND revoked=0 LIMIT 1', [ctx.uid, ctx.sessionId || '']);
          if (!sessions.length) return Response.json({ message: 'Session expired. Please sign in again.' }, { status: 401, headers: { 'cache-control': 'no-store' } });
        }
      }
      if (path.startsWith('/rest/v1')) res = await handleRest(req, path.slice(8), ctx);
      else if (path.startsWith('/auth/v1')) res = await handleAuth(req, path.slice(8), ctx);
      else if (path.startsWith('/storage/v1')) res = await handleStorage(req, path.slice(11), ctx);
      else if (path === '/functions/v1/register-customer' && req.method === 'POST' && ctx.role === 'service') {
        const body = await req.json();
        try {
          const response = await handleAuth(new Request(new URL('/sb/auth/v1/signup', req.url), { method: 'POST', body: JSON.stringify(body) }), '/signup', ctx);
          const data = await response.json();
          res = Response.json({ created: true, otp_required: data.registration_pending === true, email_status: data.email_status });
        } catch (e) {
          res = Response.json({ message: e.status ? e.message : 'Registration unavailable. Please try again.' }, { status: e.status || 500 });
        }
      }
      else if (path === '/functions/v1/admin-otp-recovery' && req.method === 'POST' && ctx.role === 'service') {
        const { adminOtpRecovery } = await import('./admin-otp-store.js');
        try { res = Response.json(await adminOtpRecovery(await req.json())); }
        catch (error) { res = Response.json({ error: error.code ? 'Recovery is temporarily unavailable.' : error.message }, { status: 200 }); }
      }
      else if (path === '/functions/v1/send-invoice-email' && req.method === 'POST' && ctx.role === 'service') {
        const { sendInvoiceEmail } = await import('./invoice-mail.js');
        res = new Response(JSON.stringify(await sendInvoiceEmail(await req.json().catch(() => null))), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      else if (path === '/functions/v1/send-admin-recovery-email' && req.method === 'POST' && ctx.role === 'service') {
        const { sendAdminRecoveryEmail } = await import('./admin-recovery-mail.js');
        res = new Response(JSON.stringify(await sendAdminRecoveryEmail(await req.json().catch(() => null))), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      else if (path === '/functions/v1/test-notification-email' && req.method === 'POST' && ctx.role === 'service') {
        const { sendTestNotificationEmail } = await import('./mail.js');
        res = new Response(JSON.stringify(await sendTestNotificationEmail()), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      else res = new Response(JSON.stringify({ message: 'Not found' }), { status: 404, headers: { 'content-type': 'application/json' } });
    }
  } catch (e) {
    if (e && e.status && path.startsWith('/auth/v1')) res = new Response(JSON.stringify({ code: e.code, msg: e.message, message: e.message, error_code: e.code }), { status: e.status, headers: { 'content-type': 'application/json' } });
    else res = restError(e);
  }
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  headers.set('cache-control', 'no-store');
  return new Response(res.body, { status: res.status, headers });
}
