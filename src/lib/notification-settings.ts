// Notification settings shared by the admin page, checkout and both hosting versions.
// Stored privately in catalog_items(kind='private_settings', id='notifications'); never sent to the browser unmasked.
export type NotificationSettings = {
  telegram: { enabled: boolean; order_alerts: boolean; bot_token: string; chat_id: string };
  email: { enabled: boolean; order_alerts: boolean; contact_alerts: boolean; business_email: string; smtp_host: string; smtp_port: number; smtp_user: string; smtp_password: string; encryption: 'ssl' | 'tls' | 'none'; from_email: string };
};
export const SECRET_FIELDS = { telegram: ['bot_token'], email: ['smtp_password'] } as const;
export const NOTIFICATION_SETTINGS_ID = 'notifications';
export const PRIVATE_SETTINGS_KIND = 'private_settings';

export function normalizeNotificationSettings(raw: unknown): NotificationSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as any;
  const t = r.telegram ?? {}, e = r.email ?? {};
  const s = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const port = Number(e.smtp_port);
  return {
    telegram: { enabled: t.enabled !== false, order_alerts: t.order_alerts !== false, bot_token: s(t.bot_token), chat_id: s(t.chat_id, 64) },
    email: { enabled: e.enabled !== false, order_alerts: e.order_alerts !== false, contact_alerts: e.contact_alerts !== false, business_email: s(e.business_email, 200), smtp_host: s(e.smtp_host, 200), smtp_port: Number.isInteger(port) && port > 0 && port < 65536 ? port : 465, smtp_user: s(e.smtp_user, 200), smtp_password: typeof e.smtp_password === 'string' ? e.smtp_password.slice(0, 300) : '', encryption: ['ssl', 'tls', 'none'].includes(e.encryption) ? e.encryption : 'ssl', from_email: s(e.from_email, 200) },
  };
}

/** Browser view: secrets become "is it saved" flags plus the last 4 characters. */
export function maskNotificationSettings(s: NotificationSettings) {
  const hint = (v: string) => (v ? `••••${v.slice(-4)}` : '');
  return {
    telegram: { ...s.telegram, bot_token: '', bot_token_saved: Boolean(s.telegram.bot_token), bot_token_hint: hint(s.telegram.bot_token) },
    email: { ...s.email, smtp_password: '', smtp_password_saved: Boolean(s.email.smtp_password) },
  };
}

/** Merge an admin save: a blank secret keeps the stored one unless clear is requested. */
export function mergeNotificationSave(stored: NotificationSettings, incoming: NotificationSettings, clear: { bot_token?: boolean | undefined; smtp_password?: boolean | undefined } = {}): NotificationSettings {
  return {
    telegram: { ...incoming.telegram, bot_token: clear.bot_token ? '' : incoming.telegram.bot_token || stored.telegram.bot_token },
    email: { ...incoming.email, smtp_password: clear.smtp_password ? '' : incoming.email.smtp_password || stored.email.smtp_password },
  };
}

export type TelegramTarget = { mode: 'bot'; token: string; chatId: string } | { mode: 'gateway'; chatId: string } | { mode: 'off'; reason: string };

/** Admin values win; blank values fall back to the existing server configuration so current alerts keep working. */
export function resolveTelegramTarget(s: NotificationSettings, env: Record<string, string | undefined>, purpose: 'order' | 'test' = 'order'): TelegramTarget {
  if (!s.telegram.enabled) return { mode: 'off', reason: 'Telegram notifications are turned off' };
  if (purpose === 'order' && !s.telegram.order_alerts) return { mode: 'off', reason: 'New order alerts are turned off' };
  const chatId = s.telegram.chat_id || env['TELEGRAM_CHAT_ID'] || '';
  if (!chatId) return { mode: 'off', reason: 'Telegram Chat ID is not set' };
  const token = s.telegram.bot_token || env['TELEGRAM_BOT_TOKEN'] || '';
  if (token) return { mode: 'bot', token, chatId };
  if (env['LOVABLE_API_KEY'] && env['TELEGRAM_API_KEY']) return { mode: 'gateway', chatId };
  return { mode: 'off', reason: 'Telegram Bot Token is not set' };
}
