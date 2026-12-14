// The full watermark control panel; shown on its own page and as the Watermark tab of Store Settings.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Droplets, ImageIcon, Loader2, Pause, Play, RefreshCw, RotateCcw } from 'lucide-react';
import { PageHeader, Panel } from '@/components/admin/kit';
import { SaveBar, TableSkeleton, useSetting } from '@/components/admin/settings-form';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Progress } from '@/components/ui/progress';
import { WATERMARK_LOGO, watermarkDefaults, watermarkSchema, watermarkVersion, type WatermarkFile, type WatermarkSettings } from '@/lib/watermark';
import { getWatermarkPlan, getWatermarkSource, logWatermarkRun, removeWatermarkedImages, saveWatermarkedImage } from '@/lib/admin/watermark.functions';
import { runWatermarkJobs, type RunResult } from '@/lib/admin/watermark-runner';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';

const SLIDERS: { key: 'opacity' | 'size' | 'spacing' | 'rotation'; label: string; min: number; max: number; step: number; show: (v: number) => string }[] = [
  { key: 'opacity', label: 'Watermark darkness (%)', min: 0.05, max: 1, step: 0.01, show: v => `${Math.round(v * 100)}%` },
  { key: 'size', label: 'Logo size', min: 8, max: 60, step: 1, show: v => `${v}% of image` },
  { key: 'spacing', label: 'Spacing', min: 10, max: 300, step: 5, show: v => `${v}%` },
  { key: 'rotation', label: 'Rotation', min: -90, max: 90, step: 1, show: v => `${v}°` },
];

export function WatermarkPanel({ showHeader = true }: { showHeader?: boolean }) {
  const s = useSetting<WatermarkSettings>('watermark', watermarkDefaults);
  const saveSettings = useServerFn(saveCatalogItem);
  const [applying, setApplying] = useState(false);
  const planFn = useServerFn(getWatermarkPlan), source = useServerFn(getWatermarkSource), save = useServerFn(saveWatermarkedImage), remove = useServerFn(removeWatermarkedImages), log = useServerFn(logWatermarkRun);
  const qc = useQueryClient();
  const plan = useQuery({ queryKey: ['admin', 'watermark-plan'], queryFn: () => planFn({ data: {} }) });
  const [run, setRun] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const stop = useRef(false);

  const files = plan.data?.files ?? [];
  const wanted = files.filter(f => f.state === 'done' || f.state === 'pending');
  const done = files.filter(f => f.state === 'done').length;
  const pending = files.filter(f => f.state === 'pending').length;
  const removals = files.filter(f => f.state === 'remove').length;
  const failed = run?.failed.length ?? 0;
  const processedNow = done + (running ? run?.processed ?? 0 : 0);
  const total = wanted.length;
  const percent = total ? Math.round((processedNow / total) * 100) : 100;
  const dirty = !!s.value && !!plan.data && watermarkVersion(s.value, plan.data.sizes) !== plan.data.version || (!!s.value && !!plan.data && s.value.enabled !== plan.data.settings.enabled);

  const start = async (list: WatermarkFile[], saved = plan.data) => {
    if (!saved) return;
    stop.current = false; setRunning(true); setRun({ processed: 0, failed: [], removed: 0 });
    try {
      const r = await runWatermarkJobs(list, saved.settings, saved.version, { source, save, remove }, { onStep: setRun, shouldStop: () => stop.current, sizes: saved.sizes });
      setRun(r);
      if (r.processed || r.failed.length || r.removed) await log({ data: { processed: r.processed, failed: r.failed.length, removed: r.removed } }).catch(() => {});
      if (stop.current) toast.info('Paused — press Resume to continue where it stopped.');
      else if (r.failed.length) toast.error(`${r.failed.length} images could not be processed. Use Retry failed.`);
      else if (!saved.live || r.processed || r.removed) toast.success('Watermark filter applied to all enabled product images.');
    } finally { setRunning(false); await qc.invalidateQueries({ queryKey: ['admin', 'watermark-plan'] }); }
  };
  const applyFilter = async () => {
    if (!s.value) return;
    setApplying(true);
    try {
      const settings = watermarkSchema.parse(s.value);
      await saveSettings({ data: { kind: 'site_settings', data: { key: 'watermark', value: settings } } });
      await qc.invalidateQueries({ queryKey: ['admin', 'catalog'] });
      const saved = await planFn({ data: {} });
      qc.setQueryData(['admin', 'watermark-plan'], saved);
      if (saved.live) toast.success('Saved. The website now shows the new watermark on every product photo.');
      await start(saved.files, saved);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not apply the watermark filter.');
    } finally { setApplying(false); }
  };
  // Retry uses the refreshed plan so a failed removal stays a removal.
  const retryList = useMemo(() => { const failedSet = new Set(run?.failed ?? []); return files.filter(f => failedSet.has(f.path)); }, [run, files]);

  if (s.loading || !s.value) return <TableSkeleton />;
  const value = s.value;
  return (
    <div className="space-y-6">
      {showHeader && <PageHeader title="Product Image Watermark" subtitle="The official Captain Marine logo is drawn into every public product picture. Originals stay private for later changes." crumbs={[{ label: 'Product Image Watermark' }]} />}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Watermark Filter" icon={<Droplets className="h-4 w-4" />}>
          <fieldset disabled={applying || running} className="space-y-5">
            {plan.data?.live
              ? <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Live: this server draws the watermark itself. Press Save changes and every product photo on the website shows the new look at once — nothing to process or wait for.</p>
              : <p className="text-sm text-muted-foreground">Choose a percentage: lower is lighter, higher is darker. Save changes automatically applies the filter to all watermark-enabled product images across the website. Keep this page open until processing finishes.</p>}
            <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
              <div><label htmlFor="wm-enabled" className="font-semibold">Global watermark</label><p className="mt-1 text-sm text-muted-foreground">OFF shows the original pictures on the website. Processed copies are kept, so turning it back ON is instant.</p></div>
              <Switch id="wm-enabled" disabled={applying || running} checked={value.enabled} onCheckedChange={v => s.set('enabled', v)} />
            </div>
            <div className="rounded-xl border bg-[repeating-conic-gradient(#e5e7eb_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] p-4"><img src={WATERMARK_LOGO} alt="Captain Marine watermark logo" className="mx-auto h-16 w-auto" /></div>
            <div className="space-y-2">
              <span className="text-sm font-medium">Quick darkness</span>
              <div className="flex flex-wrap gap-2">
                {([['Light', 0.3], ['Medium', 0.6], ['Dark', 0.85]] as const).map(([label, v]) => (
                  <Button key={label} type="button" size="sm" variant={Math.abs(value.opacity - v) < 0.005 ? 'default' : 'outline'} onClick={() => s.set('opacity', v)}>{label} ({Math.round(v * 100)}%)</Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium">Watermark tone (monochrome only)</span>
              <div className="flex flex-wrap gap-2">
                {([['light', 'Light grey'], ['medium', 'Medium grey'], ['dark', 'Dark grey'], ['white', 'White'], ['black', 'Black']] as const).map(([t, label]) => (
                  <Button key={t} type="button" size="sm" aria-pressed={(value.tone ?? 'medium') === t} variant={(value.tone ?? 'medium') === t ? 'default' : 'outline'} onClick={() => s.set('tone', t)}>{label}</Button>
                ))}
              </div>
            </div>
            {SLIDERS.map(c => (
              <div key={c.key} className="space-y-2">
                <div className="flex justify-between text-sm"><span className="font-medium">{c.label}</span><span className="text-muted-foreground">{c.show(value[c.key])}</span></div>
                <Slider aria-label={c.label} disabled={applying || running} min={c.min} max={c.max} step={c.step} value={[value[c.key]]} onValueChange={([v]) => { if (v !== undefined) s.set(c.key, v); }} />
              </div>
            ))}
            <SaveBar busy={applying || running || !watermarkSchema.safeParse(value).success} onSave={() => { void applyFilter(); }}>
              <Button type="button" variant="outline" onClick={() => s.setValue({ ...watermarkDefaults, enabled: value.enabled })}><RotateCcw className="h-4 w-4" />Default look</Button>
            </SaveBar>
          </fieldset>
        </Panel>
        <Preview settings={value} files={wanted} source={source} />
      </div>
      <Panel title="Existing product images" icon={<ImageIcon className="h-4 w-4" />} action={<Button size="sm" variant="ghost" disabled={running || plan.isFetching} onClick={() => plan.refetch()}><RefreshCw className="h-4 w-4" />Refresh</Button>}>
        {!plan.data ? <TableSkeleton /> : <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[['Total images', total], ['Processed', processedNow], ['Failed', failed], ['Remaining', Math.max(0, total - processedNow - failed)], ['Complete', `${percent}%`]].map(([k, v]) => <div key={k} className="rounded-xl border p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="text-xl font-bold">{v}</dd></div>)}
          </dl>
          <Progress value={percent} aria-label="Watermark progress" />
          {removals > 0 && <p className="text-sm text-muted-foreground">{removals} images belong only to products with the watermark switched OFF; the next run restores their originals.</p>}
          {dirty && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Save changes to apply this filter to all product images automatically.</p>}
          {!value.enabled && !dirty && <p className="text-sm text-muted-foreground">The global watermark is OFF: you can still process images, but visitors see originals until it is ON.</p>}
          <div className="flex flex-wrap gap-2">
            {running
              ? <Button type="button" variant="outline" onClick={() => { stop.current = true; }}><Pause className="h-4 w-4" />Pause</Button>
              : <Button type="button" disabled={applying || dirty || (!pending && !removals)} onClick={() => start(files)}><Play className="h-4 w-4" />{done && pending ? 'Resume processing' : 'Process images'} ({pending + removals})</Button>}
            <Button type="button" variant="outline" disabled={applying || running || dirty || !failed} onClick={() => start(retryList)}><RefreshCw className="h-4 w-4" />Retry failed</Button>
            <Button type="button" variant="outline" disabled={applying || running || dirty || !total} onClick={() => { if (confirm('Redraw every product image from its original? Nothing is drawn twice.')) void start(wanted.map(f => ({ ...f, state: 'pending' }))); }}><RotateCcw className="h-4 w-4" />Reprocess existing images</Button>
            {running && <span className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Keep this page open while it works.</span>}
          </div>
          {failed > 0 && !running && <details className="text-sm"><summary className="cursor-pointer">Failed images</summary><ul className="mt-2 max-h-40 overflow-auto font-mono text-xs">{run?.failed.map(p => <li key={p}>{p}</li>)}</ul></details>}
          <p className="text-xs text-muted-foreground">Each picture is always drawn from its untouched original, so a second run never stacks another watermark. Animated GIFs are left unchanged. Shop listings switch to the new look at once; a picture a visitor already opened may show the previous look for up to 10 minutes.</p>
        </div>}
      </Panel>
    </div>
  );
}

function Preview({ settings, files, source }: { settings: WatermarkSettings; files: WatermarkFile[]; source: (a: { data: { path: string } }) => Promise<{ type: string; base64: string }> }) {
  const [index, setIndex] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const path = files.length ? files[index % files.length]?.path : undefined;
  useEffect(() => {
    if (!path) return;
    let live = true;
    source({ data: { path } }).then(r => { if (live) setBlob(new Blob([Uint8Array.from(atob(r.base64), c => c.charCodeAt(0))], { type: r.type })); }).catch(() => {});
    return () => { live = false; };
  }, [path, source]);
  useEffect(() => {
    if (!blob) return;
    let live = true, made = '';
    const t = setTimeout(() => {
      void import('@/lib/watermark-render').then(m => m.drawWatermark(blob, settings, 'image/webp')).then(out => { if (!live) return; made = URL.createObjectURL(out); setUrl(made); });
    }, 250);
    return () => { live = false; clearTimeout(t); if (made) URL.revokeObjectURL(made); };
  }, [blob, settings]);
  return (
    <Panel title="Live preview" action={<Button size="sm" variant="outline" disabled={files.length < 2} onClick={() => { setIndex(i => i + 1); }}>Next product photo</Button>}>
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border bg-secondary">
        {url ? <img src={url} alt="Watermark preview on a product photo" className="h-full w-full object-contain" /> : <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Shows the unsaved settings on a real product photo. Try several photos — light, dark and colourful.</p>
    </Panel>
  );
}
