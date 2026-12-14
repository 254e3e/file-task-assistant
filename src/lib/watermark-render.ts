// Browser-only: draws the repeated official logo into the image pixels (never a CSS overlay).
import { TONE_COLORS, WATERMARK_LOGO, watermarkTiles, type WatermarkSettings, type WatermarkTone } from './watermark';

let logo: Promise<ImageBitmap> | null = null;
export function loadWatermarkLogo(): Promise<ImageBitmap> {
  logo ??= fetch(WATERMARK_LOGO).then(r => { if (!r.ok) throw new Error('Watermark logo missing'); return r.blob(); }).then(b => createImageBitmap(b))
    .catch(e => { logo = null; throw e; });
  return logo;
}

/**
 * Monochrome logo at the exact drawing size. Shrinking in halving steps with high-quality smoothing keeps the
 * lettering sharp (one big jump from 900px aliases thin strokes), and the tint keeps inner detail by mapping
 * the logo's own brightness to coverage instead of flattening it into one blob. No blur is used anywhere.
 */
function monochromeLogo(img: ImageBitmap, width: number, tone: WatermarkTone): HTMLCanvasElement {
  const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round((img.height * w) / img.width));
  let src: CanvasImageSource = img, sw = img.width, sh = img.height;
  while (sw / 2 >= w * 1.5) {
    const c = document.createElement('canvas'); c.width = Math.round(sw / 2); c.height = Math.round(sh / 2);
    const x = c.getContext('2d'); if (!x) break;
    x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
    src = c; sw = c.width; sh = c.height;
  }
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true }); if (!ctx) throw new Error('Image processing is unavailable.');
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h), d = data.data;
  const hex = TONE_COLORS[tone], R = parseInt(hex.slice(1, 3), 16), G = parseInt(hex.slice(3, 5), 16), B = parseInt(hex.slice(5, 7), 16);
  for (let i = 0; i < d.length; i += 4) {
    const lum = (0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!) / 255;
    d[i + 3] = Math.round(d[i + 3]! * (0.45 + 0.55 * (1 - lum)));
    d[i] = R; d[i + 1] = G; d[i + 2] = B;
  }
  ctx.putImageData(data, 0, 0);
  return out;
}

const ENCODABLE = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type EncodableType = typeof ENCODABLE[number];
export const canWatermark = (type: string): type is EncodableType => (ENCODABLE as readonly string[]).includes(type);

export async function drawWatermark(source: Blob, s: WatermarkSettings, type: EncodableType): Promise<Blob> {
  const [img, bmp] = await Promise.all([loadWatermarkLogo(), createImageBitmap(source)]);
  try {
    const W = bmp.width, H = bmp.height;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Image processing is unavailable.');
    if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }
    ctx.drawImage(bmp, 0, 0);
    const { logoW, logoH, tiles } = watermarkTiles(W, H, img.height / img.width, s);
    const mark = monochromeLogo(img, logoW, s.tone);
    const rad = (s.rotation * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(rad);
    ctx.globalAlpha = s.opacity;
    for (const t of tiles) {
      const ix = W / 2 + t.x * cos - t.y * sin, iy = H / 2 + t.x * sin + t.y * cos;
      if (ix < -logoW || iy < -logoW || ix > W + logoW || iy > H + logoW) continue;
      // Whole-pixel positions when unrotated so edges are not smeared across two pixels.
      const x = t.x - logoW / 2, y = t.y - logoH / 2;
      ctx.drawImage(mark, s.rotation ? x : Math.round(x + W / 2) - W / 2, s.rotation ? y : Math.round(y + H / 2) - H / 2);
    }
    ctx.restore();
    const out = await new Promise<Blob | null>(r => canvas.toBlob(r, type, 0.92));
    if (!out) throw new Error('Could not encode the watermarked image.');
    return out;
  } finally { bmp.close(); }
}

/** Smaller WebP copy for listings, or null when the picture is already small (or the browser cannot make WebP). */
export async function resizeImage(source: Blob, width: number): Promise<Blob | null> {
  const bmp = await createImageBitmap(source);
  try {
    if (bmp.width <= width) return null;
    const c = document.createElement('canvas'); c.width = width; c.height = Math.max(1, Math.round((bmp.height * width) / bmp.width));
    const ctx = c.getContext('2d'); if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>(r => c.toBlob(r, 'image/webp', 0.78));
    return out && out.type === 'image/webp' ? out : null;
  } finally { bmp.close(); }
}
