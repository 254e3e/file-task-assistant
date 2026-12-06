import { describe, expect, it } from 'vitest';
import { maskNotificationSettings, mergeNotificationSave, normalizeNotificationSettings, resolveTelegramTarget } from './notification-settings';

const base = normalizeNotificationSettings({});
const withTg = (t: object) => normalizeNotificationSettings({ telegram: t });

describe('notification settings', () => {
  it('uses the admin bot token and chat ID when saved', () => {
    expect(resolveTelegramTarget(withTg({ bot_token: '123:abc', chat_id: '-100' }), { TELEGRAM_CHAT_ID: 'old' })).toEqual({ mode: 'bot', token: '123:abc', chatId: '-100' });
  });
  it('keeps the existing connection working when admin fields are blank', () => {
    expect(resolveTelegramTarget(base, { LOVABLE_API_KEY: 'k', TELEGRAM_API_KEY: 'c', TELEGRAM_CHAT_ID: '55' })).toEqual({ mode: 'gateway', chatId: '55' });
  });
  it('sends nothing when Telegram or order alerts are off', () => {
    expect(resolveTelegramTarget(withTg({ enabled: false, bot_token: 'x', chat_id: '1' }), {}).mode).toBe('off');
    expect(resolveTelegramTarget(withTg({ order_alerts: false, bot_token: 'x', chat_id: '1' }), {}).mode).toBe('off');
    expect(resolveTelegramTarget(withTg({ order_alerts: false, bot_token: 'x', chat_id: '1' }), {}, 'test').mode).toBe('bot');
  });
  it('never sends secrets to the browser', () => {
    const m = maskNotificationSettings(normalizeNotificationSettings({ telegram: { bot_token: '123:secretABCD' }, email: { smtp_password: 'pw' } }));
    expect(JSON.stringify(m)).not.toContain('secret');
    expect(JSON.stringify(m)).not.toContain('"pw"');
    expect(m.telegram.bot_token_saved).toBe(true);
    expect(m.email.smtp_password_saved).toBe(true);
  });
  it('keeps a saved secret when the field is left blank, and clears it on request', () => {
    const stored = normalizeNotificationSettings({ telegram: { bot_token: 'old' }, email: { smtp_password: 'pw' } });
    expect(mergeNotificationSave(stored, base).telegram.bot_token).toBe('old');
    expect(mergeNotificationSave(stored, base, { smtp_password: true }).email.smtp_password).toBe('');
  });
});
