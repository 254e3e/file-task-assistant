// Re-read through sign-in before reporting a password change as successful.
export async function changeAndVerifyPassword(auth: {
  updateUser: (data: { password: string; current_password: string }) => Promise<{ error: { message: string } | null }>;
  signInWithPassword: (data: { email: string; password: string }) => Promise<{ error: { message: string } | null; data: { user: { id: string } | null } }>;
}, email: string, userId: string, current: string, next: string) {
  const updated = await auth.updateUser({ password: next, current_password: current });
  if (updated.error) throw new Error(updated.error.message);
  const verified = await auth.signInWithPassword({ email, password: next });
  if (verified.error || verified.data.user?.id !== userId) throw new Error('Password was updated but verification failed. Try signing in with your new password.');
}