import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { authorize } from './access';
import { INQUIRY_STATUSES, INQUIRY_TYPES, inquiryStatus, inquiryType } from '@/lib/inquiries';

const listInput = z.object({ q: z.string().max(100).default(''), type: z.enum(['all', ...INQUIRY_TYPES]).default('all'), status: z.enum(['all', ...INQUIRY_STATUSES]).default('all'), page: z.number().int().positive().default(1) });

export const listInquiries = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => listInput.parse(v)).handler(async ({ data, context }) => {
  await authorize(context, 'messages');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const [messages, statuses] = await Promise.all([
    db.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(2000),
    db.from('catalog_items').select('id,data').eq('kind', 'inquiries').limit(5000),
  ]);
  if (messages.error || statuses.error) throw new Error('Could not load inquiries.');
  const saved = new Map((statuses.data ?? []).map(r => [r.id, (r.data as Record<string, unknown>)['status']]));
  const term = data.q.trim().toLowerCase();
  const all = (messages.data ?? []).map(m => ({ ...m, type: inquiryType(m.subject), status: inquiryStatus(saved.get(m.id), m.is_read), attachment: /\nAttachment: form-attachments\/[a-f0-9-]+\.[a-z]+$/.test(m.message) }));
  const rows = all.filter(r => (data.type === 'all' || r.type === data.type) && (data.status === 'all' || r.status === data.status) && (!term || [r.name, r.email, r.phone, r.subject].some(v => v.toLowerCase().includes(term))));
  const counts = Object.fromEntries(INQUIRY_STATUSES.map(s => [s, all.filter(r => r.status === s).length]));
  return { rows: rows.slice((data.page - 1) * 20, data.page * 20), total: rows.length, counts };
});

export const updateInquiry = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => z.object({ id: z.string().guid(), action: z.enum(['status', 'delete']), status: z.enum(INQUIRY_STATUSES).default('new') }).parse(v)).handler(async ({ data, context }) => {
  await authorize(context, 'messages');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const row = await db.from('contact_messages').select('id,message').eq('id', data.id).maybeSingle();
  if (row.error || !row.data) throw new Error('Inquiry not found.');
  if (data.action === 'delete') {
    const r = await db.from('contact_messages').delete().eq('id', data.id);
    if (r.error) throw new Error('Could not delete inquiry.');
    await db.from('catalog_items').delete().eq('kind', 'inquiries').eq('id', data.id);
    const file = row.data.message.match(/\nAttachment: form-attachments\/([a-f0-9-]+\.[a-z]+)$/)?.[1];
    if (file) await db.storage.from('form-attachments').remove([file]);
  } else {
    const r = await db.from('catalog_items').upsert({ kind: 'inquiries', id: data.id, data: { status: data.status }, updated_at: new Date().toISOString() });
    if (r.error) throw new Error('Could not save status.');
    await db.from('contact_messages').update({ is_read: data.status !== 'new' }).eq('id', data.id);
  }
  await db.from('admin_activity').insert({ actor: context.userId, actor_email: String(context.claims.email ?? ''), action: `inquiries.${data.action}`, target: data.id, details: data.action === 'status' ? { status: data.status } : {} });
  return { ok: true };
});

/** Which delivery channels are configured on this server (never returns the secrets themselves). */
export const getCommunicationStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await authorize(context, 'settings');
  return {
    telegram: Boolean(process.env['TELEGRAM_CHAT_ID'] && (process.env['TELEGRAM_API_KEY'] || process.env['TELEGRAM_BOT_TOKEN'])),
    smtp: Boolean(process.env['SMTP_HOST'] && process.env['SMTP_USER']),
  };
});
