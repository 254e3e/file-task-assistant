import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { authorize } from './access';

const actor = (context: { userId: string; claims: any }) => ({ id: context.userId, email: String(context.claims?.email ?? '') });
export const updateDeviceProtection = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ enabled: z.boolean() }).strict().parse(v))
  .handler(async ({ data, context }) => {
    await authorize(context, 'accounts');
    await (await import('./device-access.server')).setDeviceProtection(data.enabled, actor(context));
    return { ok: true };
  });

export const listAdminDevices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await authorize(context, 'accounts');
  return (await import('./device-access.server')).listDevices();
});

export const updateAdminDevice = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ id: z.string().regex(/^[a-f0-9]{32}$/), action: z.enum(['approve', 'reject', 'block', 'revoke', 'unblock']), blockIp: z.boolean().default(false) }).parse(v))
  .handler(async ({ data, context }) => {
    await authorize(context, 'accounts');
    await (await import('./device-access.server')).applyDeviceAction(data.id, data.action, actor(context), { blockIp: data.action === 'block' && data.blockIp });
    return { ok: true };
  });

export const unblockAdminIp = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ ip: z.string().min(1).max(100) }).parse(v))
  .handler(async ({ data, context }) => {
    await authorize(context, 'accounts');
    await (await import('./device-access.server')).unblockIp(data.ip, actor(context));
    return { ok: true };
  });

async function claimsFor(token: string) {
  const { verifyApprovalToken } = await import('./device-access');
  const claims = await verifyApprovalToken(process.env['SUPABASE_SERVICE_ROLE_KEY'] ?? '', token);
  if (!claims) throw new Error('This link is invalid or has expired.');
  const record = await (await import('./device-access.server')).readApprovalDevice(claims.d, claims.n);
  if (!record) throw new Error('This link has already been used, or the device was already reviewed in the admin panel.');
  return { claims, record };
}

/** Email link from the official company email: shows the requesting device so the owner can approve it even when locked out. */
export const readDeviceApproval = createServerFn({ method: 'POST' }).inputValidator((v: unknown) => z.object({ token: z.string().min(10).max(600) }).parse(v)).handler(async ({ data }) => {
  const { record } = await claimsFor(data.token);
  return { status: record.status, device_type: record.device_type, browser: record.browser, os: record.os, ip: record.ip, location: record.location, requested_at: record.requested_at, attempts: record.attempts };
});

export const decideDeviceApproval = createServerFn({ method: 'POST' })
  .inputValidator((v: unknown) => z.object({ token: z.string().min(10).max(600), action: z.enum(['approve', 'reject', 'block']) }).parse(v))
  .handler(async ({ data }) => {
    const { claims } = await claimsFor(data.token);
    await (await import('./device-access.server')).applyDeviceAction(claims.d, data.action, { email: 'official email link' }, { blockIp: data.action === 'block', via: 'email' });
    return { ok: true, action: data.action };
  });
