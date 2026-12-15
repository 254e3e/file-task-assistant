// Signup-only rules; login, recovery and session refresh remain in auth.js.
export async function registerAccount(body, { findUser, createUser, queueEmail }) {
  const fail = (code, message) => { throw Object.assign(new Error(message), { code, status: 422 }); };
  const email = String(body.email || '').trim().toLowerCase();
  const name = String(body.data?.full_name || '').trim();
  const phone = String(body.data?.phone || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) fail('validation_failed', 'Enter a valid email address.');
  if (name.length < 2 || name.length > 120 || phone.length < 6 || phone.length > 30) fail('validation_failed', 'Please check your name and phone number.');
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 72) fail('weak_password', 'Password must contain 8 to 72 characters.');
  if (await findUser(email)) fail('user_already_exists', 'An account with this email already exists. Please log in.');
  let user;
  try {
    user = await createUser({ email, password: body.password, meta: { full_name: name, phone }, appMeta: { registration_without_verification: true }, confirmed: true });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') fail('user_already_exists', 'An account with this email already exists. Please log in.');
    throw e;
  }
  queueEmail(user);
  return user;
}

export function canClaimHistoricalOrders(user) {
  const appMeta = typeof user.raw_app_meta_data === 'string' ? JSON.parse(user.raw_app_meta_data) : (user.raw_app_meta_data || {});
  return appMeta.registration_without_verification !== true;
}