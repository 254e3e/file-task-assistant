import { expect, it, vi } from 'vitest';
import { changeAndVerifyPassword } from './password-change';
it('persists the new password with current password and verifies new sign-in', async () => {
  const auth = { updateUser: vi.fn().mockResolvedValue({ error: null }), signInWithPassword: vi.fn().mockResolvedValue({ error: null, data: { user: { id: 'admin' } } }) };
  await changeAndVerifyPassword(auth, 'test@example.com', 'admin', 'current-value', 'new-value');
  expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-value', current_password: 'current-value' });
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'test@example.com', password: 'new-value' });
});
it('never reports success after a failed update', async () => {
  const auth = { updateUser: vi.fn().mockResolvedValue({ error: { message: 'Denied' } }), signInWithPassword: vi.fn() };
  await expect(changeAndVerifyPassword(auth, 'test@example.com', 'admin', 'old', 'new')).rejects.toThrow('Denied');
  expect(auth.signInWithPassword).not.toHaveBeenCalled();
});
it('rejects verification for a different user', async () => {
  const auth = { updateUser: vi.fn().mockResolvedValue({ error: null }), signInWithPassword: vi.fn().mockResolvedValue({ error: null, data: { user: { id: 'other' } } }) };
  await expect(changeAndVerifyPassword(auth, 'test@example.com', 'admin', 'old', 'new')).rejects.toThrow('verification failed');
});