import { afterEach, expect, it, vi } from 'vitest';
const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { functions: { invoke } } }));
import { registerCustomer } from './customer-registration.server';
const input = { full_name: 'Customer', phone: '+971501234567', email: 'customer@example.test', password: 'Marine-Safe-123', confirm: 'Marine-Safe-123', consent: true };
const request = (body: unknown, origin = 'https://store.test') => new Request('https://store.test/api/customer-registration', { method: 'POST', headers: { origin }, body: JSON.stringify(body) });
afterEach(() => { vi.unstubAllEnvs(); invoke.mockReset(); });
it('requires matching passwords and privacy consent before calling the account service', async () => {
  expect((await registerCustomer(request({ ...input, confirm: 'wrong' }))).status).toBe(400);
  expect((await registerCustomer(request({ ...input, consent: false }))).status).toBe(400);
  expect(invoke).not.toHaveBeenCalled();
});
it('refuses cross-origin registration', async () => {
  expect((await registerCustomer(request(input, 'https://attacker.test'))).status).toBe(403);
  expect(invoke).not.toHaveBeenCalled();
});
it('unsupported Cloud keeps its original registration without unsafe activation', async () => {
  vi.stubEnv('CM_REGISTRATION_FLOW', '');
  expect(await (await registerCustomer(request(input))).json()).toEqual({ supported: false });
  expect(invoke).not.toHaveBeenCalled();
});
it('successful registration returns no account data or session and works without a mail sender', async () => {
  vi.stubEnv('CM_REGISTRATION_FLOW', '1');
  invoke.mockResolvedValue({ data: { created: true, otp_required: true, email_status: 'not_configured', user: { id: 'private' }, access_token: 'must-not-return' }, error: null });
  expect(await (await registerCustomer(request(input))).json()).toEqual({ created: true, otp_required: true, email_status: 'not_configured' });
  expect(invoke).toHaveBeenCalledWith('register-customer', { body: { email: input.email, password: input.password, data: { full_name: input.full_name, phone: input.phone } } });
});
it('duplicate rejection remains an error, not a success screen', async () => {
  vi.stubEnv('CM_REGISTRATION_FLOW', '1');
  invoke.mockResolvedValue({ error: { context: Response.json({ message: 'An account with this email already exists. Please log in.' }, { status: 422 }) } });
  const result = await registerCustomer(request(input));
  expect(result.status).toBe(422);
  expect(await result.json()).toEqual({ message: 'An account with this email already exists. Please log in.' });
});