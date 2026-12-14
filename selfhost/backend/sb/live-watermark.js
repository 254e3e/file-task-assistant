// cPanel only: draws the product-photo watermark on the server (sharp) with the owner's CURRENT settings, so a
// change saved in Admin > Product Image Watermark shows on the live website at once, without re-processing
// every photo in the admin's browser. A photo is watermarked only while it has a watermark_files row — the admin
// tools keep that row in step with each product's watermark switch. Results are cached on disk per look.
import { mkdir, readFile, writeFile, readdir, rm, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TONES = { light: '#9ca3af', medium: '#6b7280', dark: '#374151', white: '#ffffff', black: '#000000' };
export const DEFAULTS = { enabled: true, opacity: 0.6, size: 11, spacing: 160, rotation: 0, tone: 'medium' };
const RENDER_REV = 2; // keep equal to WATERMARK_RENDER_REV in src/lib/watermark.ts

const num = (v, min, max, d) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : d);
/** Same rules as readWatermarkSettings in the app: bad or missing values fall back to defaults; tone is monochrome. */
export function readSettings(value) {
  const r = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULTS.enabled,
    opacity: num(r.opacity, 0.05, 1, DEFAULTS.opacity),
    size: num(r.size, 8, 60, DEFAULTS.size),
    spacing: num(r.spacing, 10, 300, DEFAULTS.spacing),
    rotation: num(r.rotation, -90, 90, DEFAULTS.rotation),
    tone: Object.hasOwn(TONES, r.tone) ? r.tone : 'medium',
  };
}
export const lookKey = (s) => `r${RENDER_REV}-${s.opacity}-${s.size}-${s.spacing}-${s.rotation}-${s.tone}`.replace(/[^\w.-]/g, '');

/** Logo centres (rotated frame, origin at image centre) in staggered rows — identical to watermarkTiles in the app. */
export function tiles(width, height, logoRatio, s) {
  const logoW = Math.max(24, (Math.min(width, height) * s.size) / 100);
  const logoH = logoW * logoRatio;
  const stepX = logoW * (1 + s.spacing / 100);
  const stepY = logoH * (1 + s.spacing / 100) * 1.6;
  const reach = Math.hypot(width, height) / 2 + logoW;
  const out = [];
  for (let row = 0, y = -reach; y <= reach; row++, y += stepY)
    for (let x = -reach + (row % 2 ? stepX / 2 : 0); x <= reach; x += stepX) out.push({ x, y });
  return { logoW, logoH, tiles: out };
}

const LOGO_FILE = () => process.env.WATERMARK_LOGO_FILE || resolve(dirname(fileURLToPath(import.meta.url)), '../public/watermark-logo.png');
export const logoAvailable = () => existsSync(LOGO_FILE());

const markCache = new Map();
/** Monochrome logo at the drawing size: the logo's brightness becomes coverage (keeps lettering), tinted one tone. */
async function mark(sharp, logo, width, s) {
  const key = `${Math.round(width)}|${s.tone}|${s.opacity}|${s.rotation}`;
  if (markCache.has(key)) return markCache.get(key);
  const w = Math.max(1, Math.round(width));
  const { data, info } = await sharp(logo).ensureAlpha().resize({ width: w, kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
  const hex = TONES[s.tone], R = parseInt(hex.slice(1, 3), 16), G = parseInt(hex.slice(3, 5), 16), B = parseInt(hex.slice(5, 7), 16);
  for (let i = 0; i < data.length; i += 4) {
    const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    data[i + 3] = Math.round(data[i + 3] * (0.45 + 0.55 * (1 - lum)) * s.opacity);
    data[i] = R; data[i + 1] = G; data[i + 2] = B;
  }
  let img = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png();
  if (s.rotation) img = sharp(await img.toBuffer()).rotate(s.rotation, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png();
  const buf = await img.toBuffer({ resolveWithObject: true });
  const out = { buf: buf.data, w: buf.info.width, h: buf.info.height };
  if (markCache.size > 64) markCache.clear();
  markCache.set(key, out);
  return out;
}

/**
 * Watermarks one original. width=0 keeps the full picture in its own format; a listing width gives WebP.
 * Returns { data, mime }.
 */
export async function renderWatermark(sharp, original, mime, s, width = 0, logoBuf) {
  const logo = logoBuf ?? await readFile(LOGO_FILE());
  let base = sharp(original, { limitInputPixels: 60e6 }).rotate();
  if (width) base = base.resize({ width, withoutEnlargement: true, fit: 'inside' });
  const flat = mime === 'image/jpeg' && !width;
  const pre = await base.png().toBuffer({ resolveWithObject: true });
  const W = pre.info.width, H = pre.info.height;
  const meta = await sharp(logo).metadata();
  const t = tiles(W, H, meta.height / meta.width, s);
  const m = await mark(sharp, logo, t.logoW, s);
  const rad = (s.rotation * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
  // Overlay on a padded transparent canvas so logos cut by the edge still show their visible part.
  const padX = m.w, padY = m.h, list = [];
  for (const p of t.tiles) {
    const cx = W / 2 + p.x * cos - p.y * sin, cy = H / 2 + p.x * sin + p.y * cos;
    const left = Math.round(cx - m.w / 2) + padX, top = Math.round(cy - m.h / 2) + padY;
    if (left < 0 || top < 0 || left + m.w > W + 2 * padX || top + m.h > H + 2 * padY) continue;
    list.push({ input: m.buf, left, top });
  }
  const overlay = await sharp({ create: { width: W + 2 * padX, height: H + 2 * padY, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(list).png().toBuffer();
  const cropped = await sharp(overlay).extract({ left: padX, top: padY, width: W, height: H }).png().toBuffer();
  let out = sharp(pre.data);
  if (flat) out = out.flatten({ background: '#ffffff' });
  out = out.composite([{ input: cropped, left: 0, top: 0 }]);
  if (width) return { data: await out.webp({ quality: 75 }).toBuffer(), mime: 'image/webp' };
  if (mime === 'image/png') return { data: await out.png({ compressionLevel: 8 }).toBuffer(), mime };
  if (mime === 'image/webp') return { data: await out.webp({ quality: 90 }).toBuffer(), mime };
  return { data: await out.jpeg({ quality: 90, mozjpeg: true }).toBuffer(), mime: 'image/jpeg' };
}

/** Disk cache: <cacheRoot>/<look>/<name>[.w<width>]. Older looks are removed once a new one is in use. */
export function liveCache(cacheRoot) {
  const file = (look, name, width) => join(cacheRoot, look, width ? `${name}.w${width}` : name);
  let current = '';
  return {
    file,
    async read(look, name, width) { try { return await readFile(file(look, name, width)); } catch { return null; } },
    async write(look, name, width, data) {
      const f = file(look, name, width);
      await mkdir(dirname(f), { recursive: true });
      await writeFile(f, data, { mode: 0o644 });
      if (current !== look) {
        current = look;
        for (const d of await readdir(cacheRoot).catch(() => [])) if (d !== look) await rm(join(cacheRoot, d), { recursive: true, force: true }).catch(() => {});
      }
    },
    /** A replaced or deleted original must never keep serving its old watermarked copy. */
    async drop(name, widths) {
      for (const d of await readdir(cacheRoot).catch(() => [])) for (const w of [0, ...widths]) await unlink(file(d, name, w)).catch(() => {});
    },
  };
}
