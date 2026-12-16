import { randomInt } from 'node:crypto';

// Signup-only rules; OTP storage and HTTP handling remain in auth.js.
export async function registerAccount(body, { findUser, createUser, issueOtp }) {
  const fail = (code, message) => { throw Object.assign(new Error(message), { code, status: 422 }); };
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.data?.full_name || '').trim();
  const phone = String(body.data?.phone || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) fail('validation_failed', 'Enter a valid email address.');
  if (name.length < 2 || name.length > 120 || phone.length < 6 || phone.length > 30) fail('validation_failed', 'Please check your name and phone number.');
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 72) fail('weak_password', 'Password must contain 8 to 72 characters.');
  let user = await findUser(email);
  if (user && !requiresEmailVerification(user)) fail('user_already_exists', 'An account with this email already exists. Please log in.');
  if (user && !user.encrypted_password) fail('user_already_exists', 'This account needs an invitation. Please contact the store.');
  if (!user) {
    try {
      user = await createUser({ email, password: body.password, meta: { full_name: name, phone }, appMeta: { email_otp_pending: true }, confirmed: false });
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') fail('user_already_exists', 'An account with this email already exists. Please log in.');
      throw e;
    }
  }
  const otp = String(randomInt(0, 1000000)).padStart(6, '0');
  await issueOtp(user, otp);
  return { user };
}

export function canClaimHistoricalOrders(user) {
  const appMeta = typeof user.raw_app_meta_data === 'string' ? JSON.parse(user.raw_app_meta_data) : (user.raw_app_meta_data || {});
  return appMeta.registration_without_verification !== true;
}

export function requiresEmailVerification(user) {
  const appMeta = typeof user?.raw_app_meta_data === 'string' ? JSON.parse(user.raw_app_meta_data) : (user?.raw_app_meta_data || {});
  return !user?.email_confirmed_at || appMeta.registration_without_verification === true || appMeta.email_otp_pending === true;
}

export function isAlreadyVerified(user) {
  return Boolean(user?.email_confirmed_at) && !requiresEmailVerification(user);
}
// Verification-code lifetime. Kept here (no database needed) so the five-minute rule is tested directly.
export const OTP_TTL_MS = 5 * 60e3;
const dbTime = (d) => d.toISOString().replace('T', ' ').replace('Z', '');
// Both values are UTC database text, ready to save.
export function otpWindow(now = new Date()) {
  return { sentAt: dbTime(now), expiresAt: dbTime(new Date(now.getTime() + OTP_TTL_MS)) };
}
// `stored` is the UTC "YYYY-MM-DD HH:MM:SS[.ffffff]" text the database returns.
export function otpExpired(stored, nowMs = Date.now()) {
  const at = new Date(String(stored).replace(' ', 'T') + 'Z').getTime();
  return !Number.isFinite(at) || at <= nowMs;
}
