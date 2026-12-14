import { z } from 'zod';

/** Monochrome tones only; the owner never wants the colourful logo on product photos. */
export const WATERMARK_TONES = ['light', 'medium', 'dark', 'white', 'black'] as const;
export type WatermarkTone = typeof WATERMARK_TONES[number];
export const TONE_COLORS: Record<WatermarkTone, string> = { light: '#9ca3af', medium: '#6b7280', dark: '#374151', white: '#ffffff', black: '#000000' };

/** Owner-tuned watermark look; saved as the `watermark` site setting. */
export const watermarkSchema = z.object({
  enabled: z.boolean(),
  opacity: z.number().min(0.05).max(1),
  size: z.number().min(8).max(60),
  spacing: z.number().min(10).max(300),
  rotation: z.number().min(-90).max(90),
  /** Always monochrome. Older saved values ('color', 'gray' or missing) read as medium grey. */
  tone: z.preprocess(v => (WATERMARK_TONES as readonly unknown[]).includes(v) ? v : 'medium', z.enum(['light', 'medium', 'dark', 'white', 'black'])),
});
export type WatermarkSettings = z.infer<typeof watermarkSchema>;
export const watermarkDefaults: WatermarkSettings = { enabled: true, opacity: 0.6, size: 11, spacing: 160, rotation: 0, tone: 'medium' };
export const WATERMARK_LOGO = '/watermark-logo.png';
/** Bump when the drawing code changes so every image is redrawn once. */
export const WATERMARK_RENDER_REV = 2;
export const UPLOAD_PATH = /^[\w-]+\/[\w-]+\.(jpe?g|png|webp|gif)$/;
export const WATERMARK_PREFIX = 'wm/';
export const WATERMARK_KIND = 'watermark_files';
/** Listing sizes the storefront asks for with ?w=. Hosts that cannot resize on the fly (cPanel without the
 *  image add-on) get these drawn once in the admin's browser and stored under `sz/<width>/<key>`. */
export const LISTING_WIDTHS = [200, 400, 700] as const;
export const sizedKey = (width: number, key: string) => `sz/${width}/${key}`;
/** Progress marker for pictures that only needed listing sizes (no watermark). */
export const SIZE_ONLY_VERSION = 'sz1';

export function readWatermarkSettings(value: unknown): WatermarkSettings {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const parsed = watermarkSchema.safeParse({ ...watermarkDefaults, ...raw });
  return parsed.success ? parsed.data : watermarkDefaults;
}

/** Identifies the look an image was drawn with; the global switch is not part of it. */
export function watermarkVersion(s: WatermarkSettings, sizes = false): string {
  return `r${WATERMARK_RENDER_REV}-${s.opacity}-${s.size}-${s.spacing}-${s.rotation}-${s.tone}${sizes ? '-' + SIZE_ONLY_VERSION : ''}`;
}

/** Products without the field were created before the switch existed and count as ON. */
export const productWatermarkOn = (product: Record<string, unknown>) => product['watermark'] !== false;

export function productImagePaths(product: unknown): string[] {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === 'string') {
      if (!v.startsWith('/uploads/')) return;
      const path = v.slice(9).split(/[?#]/)[0] ?? '';
      if (UPLOAD_PATH.test(path)) out.add(path);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(product);
  return [...out];
}

export type WatermarkFileState = 'done' | 'pending' | 'remove' | 'skip';
export type WatermarkFile = { path: string; state: WatermarkFileState; sizeOnly?: boolean };

/**
 * Every public file of each product (originals plus their smaller listing copies) with what it still needs.
 * A file shared with any product that has the watermark ON is watermarked. Animated GIFs are left unchanged.
 */
export function watermarkPlan(
  products: Record<string, unknown>[],
  variants: Record<string, unknown>,
  done: Record<string, string>,
  version: string,
  /** anyLook: the host draws the current look on request (cPanel live watermark), so any earlier copy counts as done. */
  opts: { sizes?: boolean; otherImages?: string[]; anyLook?: boolean } = {},
): WatermarkFile[] {
  const wanted = new Map<string, boolean>();
  for (const p of products) {
    const on = productWatermarkOn(p);
    for (const path of productImagePaths(p)) {
      const list = variants[`/uploads/${path}`];
      const all = [path, ...(Array.isArray(list) ? productImagePaths(list) : [])];
      for (const f of all) wanted.set(f, (wanted.get(f) ?? false) || on);
    }
  }
  // Pictures outside products (collection slides, banners, logos) only get listing sizes, and only where needed.
  if (opts.sizes) for (const f of opts.otherImages ?? []) if (!wanted.has(f)) wanted.set(f, false);
  const sizeOnly = (path: string): WatermarkFile => opts.sizes
    ? (done[path] === SIZE_ONLY_VERSION ? { path, state: 'done', sizeOnly: true } : { path, state: 'pending', sizeOnly: true })
    : { path, state: 'skip' };
  return [...wanted].map(([path, on]): WatermarkFile => {
    if (/\.gif$/.test(path)) return { path, state: 'skip' };
    // A copy that also carries listing sizes is a superset, so it counts as done where the host resizes by itself.
    if (on) return { path, state: done[path] === version || done[path] === `${version}-${SIZE_ONLY_VERSION}` || (opts.anyLook && !!done[path] && done[path] !== SIZE_ONLY_VERSION) ? 'done' : 'pending' };
    return done[path] && done[path] !== SIZE_ONLY_VERSION ? { path, state: 'remove' } : sizeOnly(path);
  }).sort((a, b) => a.path.localeCompare(b.path));
}

export type Tile = { x: number; y: number };
/** Staggered rows put the logos on diagonals (like the owner's reference) even at 0° rotation. Logo centres in the rotated frame (origin at image centre), staggered rows covering the whole image. */
export function watermarkTiles(width: number, height: number, logoRatio: number, s: WatermarkSettings) {
  const logoW = Math.max(24, (Math.min(width, height) * s.size) / 100);
  const logoH = logoW * logoRatio;
  const stepX = logoW * (1 + s.spacing / 100);
  const stepY = logoH * (1 + s.spacing / 100) * 1.6;
  const reach = Math.hypot(width, height) / 2 + logoW;
  const tiles: Tile[] = [];
  for (let row = 0, y = -reach; y <= reach; row++, y += stepY)
    for (let x = -reach + (row % 2 ? stepX / 2 : 0); x <= reach; x += stepX) tiles.push({ x, y });
  return { logoW, logoH, tiles };
}
