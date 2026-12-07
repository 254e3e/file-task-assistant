import type { Identity } from './self-dealing';

/** Account, email and phone of one signed-in staff member. */
export async function actorIdentity(db: any, userId: string, email: string): Promise<Identity> {
  const p = await db.from('profiles').select('phone').eq('id', userId).maybeSingle();
  return { ids: [userId], emails: [email].filter(Boolean), phones: [p.data?.phone].filter(Boolean) };
}

/** Accounts, emails and phones of every active staff member. */
export async function staffIdentity(db: any): Promise<Identity> {
  const a = await db.from('admin_access').select('user_id').eq('active', true);
  if (a.error) throw a.error;
  const ids: string[] = (a.data ?? []).map((r: any) => r.user_id);
  if (!ids.length) return { ids, emails: [], phones: [] };
  const [users, profiles] = await Promise.all([
    Promise.all(ids.map((id) => db.auth.admin.getUserById(id))),
    db.from('profiles').select('phone').in('id', ids),
  ]);
  return { ids, emails: users.map((u: any) => u.data?.user?.email).filter(Boolean), phones: (profiles.data ?? []).map((p: any) => p.phone).filter(Boolean) };
}
