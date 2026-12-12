export type ImagePayload = { name: string; type: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'; base64: string };
export type PreparedImage = ImagePayload & { variants?: (ImagePayload & { width: number; height: number })[] };
const base64 = (blob: Blob): Promise<string> => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] || ''); r.onerror = reject; r.readAsDataURL(blob); });
/** Browser encoding avoids unsupported native server image libraries. GIF animation is preserved. */
export async function prepareImageUpload(file: File): Promise<PreparedImage> {
  if (file.size > 20 * 1024 * 1024) throw new Error('Image must be under 20 MB.');
  if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) throw new Error('Choose JPEG, PNG, WebP or GIF.');
  const original: ImagePayload = { name: file.name, type: file.type as ImagePayload['type'], base64: await base64(file) };
  if (file.type === 'image/gif') {
    if (file.size > 5 * 1024 * 1024) throw new Error('Animated GIF must be under 5 MB.');
    return original;
  }
  const bitmap = await createImageBitmap(file);
  try {
    const variants: NonNullable<PreparedImage['variants']> = [];
    for (const max of [320, 800, 1600]) {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale)), height = Math.max(1, Math.round(bitmap.height * scale));
      if (variants.some(v => v.width === width && v.height === height)) continue;
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d'); if (!ctx) return original;
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.86));
      if (!blob || blob.type !== 'image/webp') return original;
      variants.push({ name: file.name, type: 'image/webp', width, height, base64: await base64(blob) });
    }
    // Never send the multi-megabyte camera original when a smaller WebP preserves its detail.
    const scale = Math.min(1, 2700 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is unavailable.');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const optimized = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.88));
    const main = optimized?.type === 'image/webp' && optimized.size < file.size
      ? { name: file.name.replace(/\.[^.]+$/, '') + '.webp', type: 'image/webp' as const, base64: await base64(optimized) }
      : original;
    if (main.base64.length > 7_000_000) throw new Error('Please choose a smaller image; the optimized file is still too large.');
    return { ...main, variants };
  } finally { bitmap.close(); }
}