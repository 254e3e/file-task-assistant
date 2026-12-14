// Finishes watermark (and listing-size) work in the background whenever a product admin has the panel open,
// so photos get the watermark without anyone having to find the Product Image Watermark page.
import { useEffect, useRef, useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Droplets, Pause } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getWatermarkPlan, getWatermarkSource, logWatermarkRun, removeWatermarkedImages, saveWatermarkedImage } from '@/lib/admin/watermark.functions';
import { runWatermarkJobs } from '@/lib/admin/watermark-runner';

type Progress = { done: number; total: number };

export function WatermarkAutoRunner({ enabled }: { enabled: boolean }) {
  // Both places that show the watermark panel run their own visible processing.
  const onPage = useRouterState({ select: r => r.location.pathname === '/admin/watermark' || (r.location.pathname.replace(/\/$/, '') === '/admin/settings' && (r.location.search as Record<string, unknown>)['tab'] === 'watermark') });
  const planFn = useServerFn(getWatermarkPlan), source = useServerFn(getWatermarkSource), save = useServerFn(saveWatermarkedImage), remove = useServerFn(removeWatermarkedImages), log = useServerFn(logWatermarkRun);
  const qc = useQueryClient();
  const [progress, setProgress] = useState<Progress | null>(null);
  const paused = useRef(false);
  const [pausedView, setPausedView] = useState(false);
  const [tick, setTick] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    // The watermark page runs its own visible processing; never both at once.
    if (!enabled || onPage || paused.current) return;
    let cancelled = false;
    const go = async () => {
      const plan = await planFn({ data: {} });
      const todo = plan.files.filter(f => f.state === 'pending' || f.state === 'remove');
      if (!todo.length || cancelled) return;
      setProgress({ done: 0, total: todo.length });
      const r = await runWatermarkJobs(todo, plan.settings, plan.version, { source, save, remove }, {
        sizes: plan.sizes, concurrency: 2,
        shouldStop: () => cancelled || paused.current,
        onStep: s => setProgress({ done: s.processed + s.removed + s.failed.length, total: todo.length }),
      });
      if (r.processed || r.removed || r.failed.length) await log({ data: { processed: r.processed, failed: r.failed.length, removed: r.removed } }).catch(() => {});
      await qc.invalidateQueries({ queryKey: ['admin', 'watermark-plan'] });
    };
    const timer = setTimeout(() => {
      const run = () => { busy.current = true; return go().catch(() => {}).finally(() => { busy.current = false; if (!cancelled) setProgress(null); }); };
      // One tab at a time when the admin has several open.
      const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
      if (locks) void locks.request('cm-watermark-auto', { ifAvailable: true }, async lock => { if (lock) await run(); });
      else void run();
    }, 3000);
    // New or replaced product photos get their watermark within about half a minute while the admin is open.
    const again = setInterval(() => { if (!cancelled && !busy.current && !paused.current && document.visibilityState === 'visible') setTick(t => t + 1); }, 30000);
    return () => { cancelled = true; clearTimeout(timer); clearInterval(again); };
  }, [tick, enabled, onPage, planFn, source, save, remove, log, qc]);

  if (!progress || onPage || pausedView) return null;
  return (
    <div role="status" className="fixed bottom-4 right-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-lg">
      <Droplets className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold">Adding watermark to product photos</p>
        <p className="text-muted-foreground">{progress.done} of {progress.total} done · keep the admin open · <Link to="/admin/watermark" className="underline">Details</Link></p>
      </div>
      <Button type="button" size="sm" variant="outline" onClick={() => { paused.current = true; setPausedView(true); }}><Pause className="h-4 w-4" />Pause</Button>
    </div>
  );
}
