import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { authorize } from './access';
import { maskNotificationSettings, mergeNotificationSave, normalizeNotificationSettings, resolveTelegramTarget, NOTIFICATION_SETTINGS_ID, PRIVATE_SETTINGS_KIND } from '@/lib/notification-settings';

type Ctx = { supabase: any; userId: string; claims: any };
const email = z.string().trim().max(200).refine(v => !v || /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(v), 'Enter a valid email address.');
const schema = z.object({
  telegram: z.object({ enabled: z.boolean(), order_alerts: z.boolean(), bot_token: z.string().trim().max(200).refine(v => !v || /^\d+:[\w-]{20,}$/.test(v), 'Bot token looks wrong. It should look like 123456789:ABC…'), chat_id: z.string().trim().max(64).refine(v => !v || /^(-?\d+|@[\w]{4,})$/.test(v), 'Chat ID should be a number (for example -1001234567890) or @channelname.') }),
  email: z.object({ enabled: z.boolean(), order_alerts: z.boolean(), contact_alerts: z.boolean(), business_email: email, smtp_host: z.string().trim().max(200), smtp_port: z.number().int().min(1).max(65535), smtp_user: z.string().trim().max(200), smtp_password: z.string().max(300), encryption: z.enum(['ssl', 'tls', 'none']), from_email: email }),
  clear: z.object({ bot_token: z.boolean().optional(), smtp_password: z.boolean().optional() }).default({}),
});

async function db(context: Ctx) {
  await authorize(context, 'settings');
  return (await import('@/integrations/supabase/client.server')).supabaseAdmin;
}
async function stored(admin: any) { return (await import('@/lib/notification-settings.server')).loadNotificationSettings(admin); }

export const getNotificationSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const admin = await db(context as Ctx); const s = await stored(admin);
  const env = process.env;
  return { settings: maskNotificationSettings(s), fallback: { telegram: Boolean(env['TELEGRAM_CHAT_ID'] && (env['TELEGRAM_BOT_TOKEN'] || env['TELEGRAM_API_KEY'])), smtp: Boolean(env['SMTP_HOST'] && env['SMTP_USER']) } };
});

export const saveNotificationSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => schema.parse(v)).handler(async ({ data, context }) => {
  const admin = await db(context as Ctx);
  const next = mergeNotificationSave(await stored(admin), normalizeNotificationSettings(data), data.clear);
  const r = await admin.from('catalog_items').upsert({ kind: PRIVATE_SETTINGS_KIND, id: NOTIFICATION_SETTINGS_ID, data: next, updated_at: new Date().toISOString() });
  if (r.error) throw new Error('Could not save notification settings.');
  await admin.from('admin_activity').insert({ actor: context.userId, actor_email: String((context as Ctx).claims?.email ?? ''), action: 'Notification settings changed', target: 'notifications', details: { telegram_enabled: next.telegram.enabled, email_enabled: next.email.enabled } });
  return { ok: true, settings: maskNotificationSettings(next) };
});

export const testTelegramNotification = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const s = await stored(await db(context as Ctx));
  const target = resolveTelegramTarget(s, process.env, 'test');
  if (target.mode === 'off') return { ok: false, message: target.reason };
  const { sendTelegramText } = await import('@/lib/telegram-notify');
  try {
    const r = await sendTelegramText(target, '✅ <b>Captain Marine</b> — test notification. Telegram alerts are working.');
    return { ok: r.ok, message: r.ok ? 'Test message sent. Check your Telegram chat.' : r.reason ?? 'Telegram did not accept the message.' };
  } catch { return { ok: false, message: 'Could not reach Telegram. Try again.' }; }
});

export const testEmailNotification = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const admin = await db(context as Ctx);
  // SMTP runs on the self-hosted server; hosting without it answers "not available".
  const res = await admin.functions.invoke('test-notification-email', { body: {} });
  if (res.error) return { ok: false, message: 'Email sending runs on your cPanel website. This preview cannot send SMTP email, so test it there after updating.' };
  return { ok: Boolean(res.data?.ok), message: String(res.data?.message ?? 'No answer from the mail server.') };
});
