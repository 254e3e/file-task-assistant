import { z } from 'zod';

/** Owner-tuned watermark look; saved as the `watermark` site setting. */
export const watermarkSchema = z.object({
  enabled: z.boolean(),
  opacity: z.number().min(0.05).max(0.6),
  size: z.number().min(8).max(60),
  spacing: z.number().min(10).max(300),
  rotation: z.number().min(-90).max(90),
});
export type WatermarkSettings = z.infer<typeof watermarkSchema>;
export const watermarkDefaults: WatermarkSettings = { enabled: true, opacity: 0.22, size: 16, spacing: 120, rotation: 0 };
export const WATERMARK_LOGO = '/watermark-logo.png';
/** Bump when the drawing code changes so every image is redrawn once. */
export const WATERMARK_RENDER_REV = 1;
export const UPLOAD_PATH = /^[\w-]+\/[\w-]+\.(jpe?g|png|webp|gif)$/;
export const WATERMARK_PREFIX = 'wm/';
export const WATERMARK_KIND = 'watermark_files';

export function readWatermarkSettings(value: unknown): WatermarkSettings {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const parsed = watermarkSchema.safeParse({ ...watermarkDefaults, ...raw });
  return parsed.success ? parsed.data : watermarkDefaults;
}

/** Identifies the look an image was drawn with; the global switch is not part of it. */
export function watermarkVersion(s: WatermarkSettings): string {
  return `r${WATERMARK_RENDER_REV}-${s.opacity}-${s.size}-${s.spacing}-${s.rotation}`;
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
export type WatermarkFile = { path: string; state: WatermarkFileState };

/**
 * Every public file of each product (originals plus their smaller listing copies) with what it still needs.
 * A file shared with any product that has the watermark ON is watermarked. Animated GIFs are left unchanged.
 */
export function watermarkPlan(
  products: Record<string, unknown>[],
  variants: Record<string, unknown>,
  done: Record<string, string>,
  version: string,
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
  return [...wanted].map(([path, on]): WatermarkFile => ({
    path,
    state: /\.gif$/.test(path) ? 'skip' : on ? (done[path] === version ? 'done' : 'pending') : done[path] ? 'remove' : 'skip',
  })).sort((a, b) => a.path.localeCompare(b.path));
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
