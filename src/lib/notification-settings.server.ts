import { normalizeNotificationSettings, NOTIFICATION_SETTINGS_ID, PRIVATE_SETTINGS_KIND, type NotificationSettings } from './notification-settings';

export async function loadNotificationSettings(db?: any): Promise<NotificationSettings> {
  const client = db ?? (await import('@/integrations/supabase/client.server')).supabaseAdmin;
  const r = await client.from('catalog_items').select('data').eq('kind', PRIVATE_SETTINGS_KIND).eq('id', NOTIFICATION_SETTINGS_ID).maybeSingle();
  if (r.error) console.error('Could not read notification settings');
  return normalizeNotificationSettings(r.data?.data);
}
