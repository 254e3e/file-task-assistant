// Browser-only: crops empty (transparent or white) margins from a logo and centres it on a
// fixed 600x300 transparent canvas, so every uploaded brand logo has the same size and spacing.
export const LOGO_CANVAS = { width: 600, height: 300, padding: 24 };

export function contentBox(data: Uint8ClampedArray, width: number, height: number) {
  let top = height, left = width, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const empty = data[i + 3]! < 16 || (data[i]! > 245 && data[i + 1]! > 245 && data[i + 2]! > 245);
    if (empty) continue;
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
  }
  return right < 0 ? { x: 0, y: 0, w: width, h: height } : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

export async function normalizeLogo(file: File): Promise<File> {
  if (file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file);
  const src = document.createElement('canvas');
  src.width = bitmap.width; src.height = bitmap.height;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  if (!sctx) return file;
  sctx.drawImage(bitmap, 0, 0);
  const box = contentBox(sctx.getImageData(0, 0, src.width, src.height).data, src.width, src.height);
  const { width, height, padding } = LOGO_CANVAS;
  const scale = Math.min((width - padding * 2) / box.w, (height - padding * 2) / box.h);
  const w = Math.round(box.w * scale), h = Math.round(box.h * scale);
  const out = document.createElement('canvas');
  out.width = width; out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) return file;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, box.x, box.y, box.w, box.h, Math.round((width - w) / 2), Math.round((height - h) / 2), w, h);
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.png', { type: 'image/png' });
}

// Product, gallery and variation photos: trim empty margins and centre on one square white
// canvas so every product picture has the same professional size, whatever was uploaded.
export const PRODUCT_CANVAS = { size: 1200, padding: 60 };

export function productFit(box: { w: number; h: number }) {
  const { size, padding } = PRODUCT_CANVAS;
  const scale = Math.min((size - padding * 2) / box.w, (size - padding * 2) / box.h);
  const w = Math.round(box.w * scale), h = Math.round(box.h * scale);
  return { w, h, x: Math.round((size - w) / 2), y: Math.round((size - h) / 2) };
}

export async function normalizeProductImage(file: File): Promise<File> {
  if (file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file);
  const src = document.createElement('canvas');
  src.width = bitmap.width; src.height = bitmap.height;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  if (!sctx) return file;
  sctx.drawImage(bitmap, 0, 0);
  const box = contentBox(sctx.getImageData(0, 0, src.width, src.height).data, src.width, src.height);
  const { size } = PRODUCT_CANVAS;
  const fit = productFit(box);
  const out = document.createElement('canvas');
  out.width = size; out.height = size;
  const ctx = out.getContext('2d');
  if (!ctx) return file;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, box.x, box.y, box.w, box.h, fit.x, fit.y, fit.w, fit.h);
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.9));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}
