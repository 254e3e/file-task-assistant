import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { PageHeader, Panel, Field, TableSkeleton } from '@/components/admin/kit';
import { getCatalog } from '@/lib/admin/admin.functions';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { SLIDERS, resolveSlider, type SliderConfig, type SliderKey } from '@/lib/slider-settings';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/admin/slider-settings')({ head: () => ({ meta: [{ title: 'Slider Settings | Captain Marine Admin' }, { name: 'description', content: 'Auto-slide timing for every website slider.' }, { property: 'og:title', content: 'Slider Settings | Captain Marine Admin' }, { property: 'og:description', content: 'Auto-slide timing for every website slider.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }), component: SliderSettings });

function SliderSettings() {
  const get = useServerFn(getCatalog), save = useServerFn(saveCatalogItem), qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'catalog'], queryFn: () => get(), staleTime: 10000 });
  const [v, setV] = useState<Record<SliderKey, SliderConfig> | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data && !v) setV(Object.fromEntries(SLIDERS.map(s => [s.key, resolveSlider(q.data.settings as any, s.key)])) as Record<SliderKey, SliderConfig>); }, [q.data, v]);
  if (q.isLoading || !v) return <TableSkeleton />;
  const set = (k: SliderKey, patch: Partial<SliderConfig>) => setV({ ...v, [k]: { ...v[k], ...patch } });
  const submit = async () => {
    const value = Object.fromEntries(SLIDERS.map(s => [s.key, { enabled: v[s.key].enabled, seconds: Math.min(60, Math.max(1, Number(v[s.key].seconds) || s.seconds)), transition_ms: Math.min(5000, Math.max(0, Math.round(Number(v[s.key].transition_ms) || 0))), manual: v[s.key].manual, ...('limit' in s ? { show: v[s.key].show !== false, limit: Math.min(48, Math.max(1, Math.round(Number(v[s.key].limit) || s.limit))) } : {}) }]));
    setBusy(true);
    try { await save({ data: { kind: 'site_settings', data: { key: 'slider_settings', value } } }); toast.success('Saved — the website uses it now'); qc.invalidateQueries({ queryKey: ['admin', 'catalog'] }); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return <div className="space-y-5 pb-24">
    <PageHeader title="Slider Settings" subtitle="Control every slider on the website separately. Changes show on the next page load." crumbs={[{ label: 'Slider Settings' }]} />
    {SLIDERS.map(s => { const c = v[s.key]; return <Panel key={s.key} title={s.label}><p className="mb-4 text-sm text-muted-foreground">{s.where}</p><div className="grid gap-4 sm:grid-cols-2">
      <label className="flex items-start justify-between gap-4 rounded-lg border p-3"><span className="min-w-0"><span className="block text-sm font-medium">Auto-slide</span><span className="block text-xs text-muted-foreground">Move to the next slide automatically.</span></span><Switch aria-label={`${s.label} auto-slide`} checked={c.enabled} onCheckedChange={enabled => set(s.key, { enabled })} className="shrink-0" /></label>
      <label className="flex items-start justify-between gap-4 rounded-lg border p-3"><span className="min-w-0"><span className="block text-sm font-medium">Manual navigation</span><span className="block text-xs text-muted-foreground">Show arrows / dots so visitors can change slides themselves (works even when auto-slide is off). Swipe always works.</span></span><Switch aria-label={`${s.label} manual navigation`} checked={c.manual} onCheckedChange={manual => set(s.key, { manual })} className="shrink-0" /></label>
      <Field label="Slide duration (seconds)" hint="How long each slide stays on screen (1–60)."><Input aria-label={`${s.label} slide duration`} type="number" min={1} max={60} step={0.5} value={c.seconds} onChange={e => set(s.key, { seconds: e.target.value as any })} /></Field>
      {s.key === 'other_rails' || s.key === 'related_products' || s.key === 'anchor_setup' ? <Field label="Transition speed" hint="These sliders keep their built-in movement speed."><Input aria-label={`${s.label} transition speed`} disabled value="Built-in" /></Field>
        : <Field label="Transition speed (milliseconds)" hint={`Time to move between slides. 1000 = 1 second. Original: ${s.transition_ms}.`}><Input aria-label={`${s.label} transition speed`} type="number" min={0} max={5000} step={50} value={c.transition_ms} onChange={e => set(s.key, { transition_ms: e.target.value as any })} /></Field>}
      {'limit' in s && <><label className="flex items-start justify-between gap-4 rounded-lg border p-3"><span className="min-w-0"><span className="block text-sm font-medium">Show this slider</span><span className="block text-xs text-muted-foreground">Turn off to hide the whole row on product pages.</span></span><Switch aria-label={`${s.label} visible`} checked={c.show !== false} onCheckedChange={show => set(s.key, { show })} className="shrink-0" /></label>
      <Field label="Number of products" hint="Most products shown in this slider (1–48)."><Input aria-label={`${s.label} number of products`} type="number" min={1} max={48} step={1} value={c.limit ?? s.limit} onChange={e => set(s.key, { limit: e.target.value as any })} /></Field></>}
    </div></Panel>; })}
    <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 p-3 backdrop-blur"><div className="mx-auto flex max-w-5xl justify-end"><Button disabled={busy} onClick={submit}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save settings</Button></div></div>
  </div>;
}
