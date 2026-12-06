// Where an admin recovery link may be delivered.
// A real address on the account itself is always preferred. Only Super Admins (the store owner)
// may fall back to the shared official inbox; staff without their own address get no link, so
// someone reading the shared inbox can never take over another person's admin account.
export type RecoveryAccount = { role: string; email?: string | null | undefined };

export function hasOwnEmail(email?: string | null): boolean {
  const e = String(email ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e) && !/\.(local|internal|invalid|test|example|localhost)$/.test(e);
}

export function recoveryRecipient(account: RecoveryAccount, officialEmail: string): string | null {
  if (hasOwnEmail(account.email)) return String(account.email).trim().toLowerCase();
  if (account.role === 'super_admin' && hasOwnEmail(officialEmail)) return officialEmail.trim().toLowerCase();
  return null;
}
