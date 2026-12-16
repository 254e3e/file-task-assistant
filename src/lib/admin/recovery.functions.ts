import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { authorize } from './access';

export const listAdminLoginBlocks = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await authorize(context, 'accounts');
  return (await import('./login-guard.server')).listLoginBlocks();
});

export const unblockAdminLogin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => z.object({ ip: z.string().min(1).max(100) }).parse(v)).handler(async ({ data, context }) => {
  await authorize(context, 'accounts');
  const guard = await import('./login-guard.server');
  await guard.clearLoginFailures(data.ip);
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  await db.from('admin_activity').insert({ actor: context.userId, action: 'Admin login device unblocked', target: data.ip });
  return { ok: true };
});
