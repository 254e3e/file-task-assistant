// Browser batch runner: draws watermarks (and, where the host cannot resize, listing sizes) a few images at a time
// so neither the browser nor the server is overloaded.
import { canWatermark, drawWatermark, resizeImage } from '@/lib/watermark-render';
import { LISTING_WIDTHS, SIZE_ONLY_VERSION, type WatermarkFile, type WatermarkSettings } from '@/lib/watermark';

type Size = { w: 200 | 400 | 700; wm: boolean; base64: string };
type Fns = {
  source: (a: { data: { path: string } }) => Promise<{ type: string; base64: string }>;
  save: (a: { data: { path: string; type?: 'image/jpeg' | 'image/png' | 'image/webp'; base64?: string; version: string; sizes?: Size[] } }) => Promise<unknown>;
  remove: (a: { data: { paths: string[] } }) => Promise<unknown>;
};
export type RunResult = { processed: number; failed: string[]; removed: number };
type Opts = { onStep?: (r: RunResult) => void; shouldStop?: () => boolean; concurrency?: number; sizes?: boolean };

const toBase64 = (blob: Blob) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = bad; r.readAsDataURL(blob); });
const fromBase64 = (b64: string, type: string) => new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type });

async function sizesOf(blob: Blob, wm: boolean): Promise<Size[]> {
  const out: Size[] = [];
  for (const w of LISTING_WIDTHS) {
    const small = await resizeImage(blob, w).catch(() => null);
    if (small) out.push({ w, wm, base64: await toBase64(small) });
  }
  return out;
}

export async function watermarkOne(file: WatermarkFile, settings: WatermarkSettings, version: string, fns: Fns, sizes = false) {
  const src = await fns.source({ data: { path: file.path } });
  const original = fromBase64(src.base64, src.type);
  if (file.sizeOnly) {
    await fns.save({ data: { path: file.path, version: SIZE_ONLY_VERSION, sizes: await sizesOf(original, false) } });
    return;
  }
  const type = canWatermark(src.type) ? src.type : 'image/webp';
  const out = await drawWatermark(original, settings, type);
  const extra = sizes ? [...await sizesOf(out, true), ...await sizesOf(original, false)] : undefined;
  await fns.save({ data: { path: file.path, type, base64: await toBase64(out), version, ...(extra ? { sizes: extra } : {}) } });
}

export async function runWatermarkJobs(files: WatermarkFile[], settings: WatermarkSettings, version: string, fns: Fns, opts: Opts = {}): Promise<RunResult> {
  const result: RunResult = { processed: 0, failed: [], removed: 0 };
  const removals = files.filter(f => f.state === 'remove').map(f => f.path);
  for (let i = 0; i < removals.length && !opts.shouldStop?.(); i += 200) {
    const chunk = removals.slice(i, i + 200);
    try { await fns.remove({ data: { paths: chunk } }); result.removed += chunk.length; } catch { result.failed.push(...chunk); }
    opts.onStep?.({ ...result });
  }
  const queue = files.filter(f => f.state === 'pending');
  const worker = async () => {
    for (let file = queue.shift(); file !== undefined && !opts.shouldStop?.(); file = queue.shift()) {
      try { await watermarkOne(file, settings, version, fns, opts.sizes); result.processed++; } catch { result.failed.push(file.path); }
      opts.onStep?.({ ...result, failed: [...result.failed] });
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency ?? 3 }, worker));
  return result;
}
