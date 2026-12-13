// Browser batch runner: draws watermarks a few images at a time so neither the browser nor the server is overloaded.
import { canWatermark, drawWatermark } from '@/lib/watermark-render';
import type { WatermarkFile, WatermarkSettings } from '@/lib/watermark';

type Fns = {
  source: (a: { data: { path: string } }) => Promise<{ type: string; base64: string }>;
  save: (a: { data: { path: string; type: 'image/jpeg' | 'image/png' | 'image/webp'; base64: string; version: string } }) => Promise<unknown>;
  remove: (a: { data: { paths: string[] } }) => Promise<unknown>;
};
export type RunResult = { processed: number; failed: string[]; removed: number };

const toBase64 = (blob: Blob) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = bad; r.readAsDataURL(blob); });
const fromBase64 = (b64: string, type: string) => new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type });

export async function watermarkOne(path: string, settings: WatermarkSettings, version: string, fns: Fns) {
  const src = await fns.source({ data: { path } });
  const type = canWatermark(src.type) ? src.type : 'image/webp';
  const out = await drawWatermark(fromBase64(src.base64, src.type), settings, type);
  await fns.save({ data: { path, type, base64: await toBase64(out), version } });
}

export async function runWatermarkJobs(files: WatermarkFile[], settings: WatermarkSettings, version: string, fns: Fns, opts: { onStep?: (r: RunResult) => void; shouldStop?: () => boolean; concurrency?: number } = {}): Promise<RunResult> {
  const result: RunResult = { processed: 0, failed: [], removed: 0 };
  const removals = files.filter(f => f.state === 'remove').map(f => f.path);
  for (let i = 0; i < removals.length && !opts.shouldStop?.(); i += 200) {
    const chunk = removals.slice(i, i + 200);
    try { await fns.remove({ data: { paths: chunk } }); result.removed += chunk.length; } catch { result.failed.push(...chunk); }
    opts.onStep?.({ ...result });
  }
  const queue = files.filter(f => f.state === 'pending').map(f => f.path);
  const worker = async () => {
    for (let path = queue.shift(); path !== undefined && !opts.shouldStop?.(); path = queue.shift()) {
      try { await watermarkOne(path, settings, version, fns); result.processed++; } catch { result.failed.push(path); }
      opts.onStep?.({ ...result, failed: [...result.failed] });
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency ?? 3 }, worker));
  return result;
}
