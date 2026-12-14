// Browser-only: draws the repeated official logo into the image pixels (never a CSS overlay).
import { WATERMARK_LOGO, watermarkTiles, type WatermarkSettings } from './watermark';

type Logo = { img: ImageBitmap; light: HTMLCanvasElement; dark: HTMLCanvasElement; gray: HTMLCanvasElement };
let logo: Promise<Logo> | null = null;

function silhouette(img: ImageBitmap, color: string) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d'); if (!ctx) throw new Error('Image processing is unavailable.');
  ctx.drawImage(img, 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = color; ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
export function loadWatermarkLogo(): Promise<Logo> {
  logo ??= fetch(WATERMARK_LOGO).then(r => { if (!r.ok) throw new Error('Watermark logo missing'); return r.blob(); }).then(b => createImageBitmap(b))
    .then(img => ({ img, light: silhouette(img, '#ffffff'), dark: silhouette(img, '#0b1f3a'), gray: silhouette(img, '#6b7280') }))
    .catch(e => { logo = null; throw e; });
  return logo;
}

const ENCODABLE = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type EncodableType = typeof ENCODABLE[number];
export const canWatermark = (type: string): type is EncodableType => (ENCODABLE as readonly string[]).includes(type);

export async function drawWatermark(source: Blob, s: WatermarkSettings, type: EncodableType): Promise<Blob> {
  const [{ img, light, dark, gray }, bmp] = await Promise.all([loadWatermarkLogo(), createImageBitmap(source)]);
  try {
    const W = bmp.width, H = bmp.height;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Image processing is unavailable.');
    if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }
    ctx.drawImage(bmp, 0, 0);
    // Coarse brightness map so each logo gets a light halo on dark areas and a soft dark one on light areas.
    const G = 24, probe = document.createElement('canvas'); probe.width = G; probe.height = G;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    pctx?.drawImage(canvas, 0, 0, G, G);
    const px = pctx?.getImageData(0, 0, G, G).data;
    const lum = (x: number, y: number) => {
      if (!px) return 1;
      const gx = Math.min(G - 1, Math.max(0, Math.floor((x / W) * G))), gy = Math.min(G - 1, Math.max(0, Math.floor((y / H) * G)));
      const i = (gy * G + gx) * 4;
      return (0.2126 * (px[i] ?? 255) + 0.7152 * (px[i + 1] ?? 255) + 0.0722 * (px[i + 2] ?? 255)) / 255;
    };
    const { logoW, logoH, tiles } = watermarkTiles(W, H, img.height / img.width, s);
    const rad = (s.rotation * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
    const halo = Math.max(1, logoW * 0.012);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(rad);
    for (const t of tiles) {
      const ix = W / 2 + t.x * cos - t.y * sin, iy = H / 2 + t.x * sin + t.y * cos;
      if (ix < -logoW || iy < -logoW || ix > W + logoW || iy > H + logoW) continue;
      const l = lum(ix, iy), x = t.x - logoW / 2, y = t.y - logoH / 2;
      ctx.filter = `blur(${halo}px)`;
      ctx.globalAlpha = l < 0.55 ? Math.min(1, s.opacity * 1.15) : s.opacity * 0.3;
      ctx.drawImage(l < 0.55 ? light : dark, x - halo, y - halo, logoW + halo * 2, logoH + halo * 2);
      ctx.filter = 'none';
      ctx.globalAlpha = s.opacity;
      ctx.drawImage(s.tone === 'gray' ? gray : img, x, y, logoW, logoH);
    }
    ctx.restore();
    const out = await new Promise<Blob | null>(r => canvas.toBlob(r, type, 0.9));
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
