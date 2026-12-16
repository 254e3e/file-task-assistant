import { readWatermarkSettings } from './watermark';

let cached: { at: number; enabled: boolean } | null = null;
/** Clears the short delivery cache immediately after an admin change. */
export function invalidateWatermarkCache() { cached = null; }
/** Global switch for image delivery; a short cache keeps image requests to one storage read. */
export async function watermarkDeliveryEnabled(db: { from: (t: string) => any }): Promise<boolean> {
  if (cached && Date.now() - cached.at < 5_000) return cached.enabled;
  const r = await db.from('catalog_items').select('data').eq('kind', 'site_settings').eq('id', 'watermark').maybeSingle();
  const enabled = r.error ? (cached?.enabled ?? true) : readWatermarkSettings(r.data?.data?.value).enabled;
  cached = { at: Date.now(), enabled };
  return enabled;
}
