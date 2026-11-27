import { createServerOnlyFn } from '@tanstack/react-start';
export const ADMIN_SECTIONS = ['dashboard','orders','incomplete','products','categories','brands','customers','blocked','coupons','shipping','settings','pages','reports','activity','inventory','reviews','returns','messages','newsletter','media','tax','seo','notifications','accounts','backups'] as const;
export type AdminSection = typeof ADMIN_SECTIONS[number];
export type Access = { role: string; active: boolean; permissions: string[] };
export function permits(access: Access | null | undefined, section: string) {
  return Boolean(access?.active && (access.role === 'super_admin' || (!['accounts','backups'].includes(section) && access.permissions.includes(section))));
}
/** Server-only: every admin action must come from an approved device (see device-access.server). */
export const requireApprovedDevice = createServerOnlyFn(async () => {
  await (await import('./device-access.server')).assertApprovedDevice();
});
export async function authorize(context: { supabase: any; userId: string }, section: string) {
  await requireApprovedDevice();
  const result = await context.supabase.from('admin_access').select('role,active,permissions').eq('user_id',context.userId).maybeSingle();
  if (result.error || !permits(result.data,section)) throw new Error('You do not have permission for this section.');
  return result.data as Access;
}