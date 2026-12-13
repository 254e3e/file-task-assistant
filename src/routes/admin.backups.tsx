import { createFileRoute } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getWatermarkSource } from '@/lib/admin/watermark.functions';
import { toast } from 'sonner';
import { Archive, CheckCircle2, Download, FolderTree, ImageIcon, Layers, Loader2, Package, RotateCcw, ShieldAlert, Upload, XCircle } from 'lucide-react';
import { PageHeader, Panel, StatCard, Empty, fmtDate } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { assertRestoreReady, collectImages, formatBytes, planRestore, ZIP_REF, type ConflictChoice, type Mode } from '@/lib/catalog-backup';
import { finishRestore, getBackupSource, listBackupHistory, logBackupEvent, restoreBackupImage, restoreBackupRows } from '@/lib/admin/backup.functions';
import type { OpenedBackup } from '@/lib/catalog-backup-zip';

export const Route = createFileRoute('/admin/backups')({
  head: () => ({ meta: [{ title: 'Product Backup & Restore | Captain Marine Admin' }, { name: 'description', content: 'Download the full product catalog with images as one ZIP and restore it later.' }, { property: 'og:title', content: 'Product Backup & Restore | Captain Marine Admin' }, { property: 'og:description', content: 'Export and restore the Captain Marine product catalog.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: BackupPage,
});

function BackupPage() {
  return <div>
    <PageHeader title="Product Backup & Restore" subtitle="One ZIP with every category, product, stock level and image." crumbs={[{ label: 'Product Backup & Restore' }]} />
    <Tabs defaultValue="export"><TabsList className="mb-5 flex h-auto flex-wrap"><TabsTrigger value="export">Export Products</TabsTrigger><TabsTrigger value="import">Import Products</TabsTrigger><TabsTrigger value="history">Backup History</TabsTrigger></TabsList>
      <TabsContent value="export"><ExportTab /></TabsContent>
      <TabsContent value="import"><ImportTab /></TabsContent>
      <TabsContent value="history"><HistoryTab /></TabsContent>
    </Tabs>
  </div>;
}

function useHistory() { const fn = useServerFn(listBackupHistory); return useQuery({ queryKey: ['admin', 'backup-history'], queryFn: () => fn() }); }

function ExportTab() {
  const src = useServerFn(getBackupSource), log = useServerFn(logBackupEvent), original = useServerFn(getWatermarkSource), qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'backup-source'], queryFn: () => src() });
  const history = useHistory();
  const last = history.data?.find(h => h.action === 'backup.export');
  const [busy, setBusy] = useState(false), [prog, setProg] = useState({ done: 0, total: 0, label: '' });
  const [scope, setScope] = useState<'products' | 'full'>('products');
  const [result, setResult] = useState<null | { filename: string; size: number; images: number; products: number; missing: { url: string; reason: string }[] }>(null);
  const d = q.data, main = d?.categories.filter(c => !c['parent_id']).length ?? 0;
  const run = async () => {
    setBusy(true); setResult(null);
    try {
      const fresh = await src();
      const { exportBackup } = await import('@/lib/catalog-backup-zip');
      const r = await exportBackup(fresh, (done, total, label) => setProg({ done, total, label }), scope, async (path) => { const o = await original({ data: { path } }); return new Blob([Uint8Array.from(atob(o.base64), c => c.charCodeAt(0))], { type: o.type }); });
      if (!r) return;
      setResult(r);
      await log({ data: { action: 'backup.export', target: r.filename, details: { status: r.missing.length ? 'completed with warnings' : 'completed', size: r.size, products: r.products, images: r.images, missing_images: r.missing.length, backup_id: r.backupId, scope } } });
      qc.invalidateQueries({ queryKey: ['admin', 'backup-history'] });
      toast.success('Backup downloaded');
    } catch (e) {
      toast.error((e as Error).message || 'Backup failed');
      await log({ data: { action: 'backup.export', target: 'product backup', details: { status: 'failed', error: (e as Error).message } } }).catch(() => {});
    } finally { setBusy(false); }
  };
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Main categories" value={q.isLoading ? '…' : main} icon={<FolderTree className="h-5 w-5" />} tone="green" />
      <StatCard label="Subcategories" value={q.isLoading ? '…' : (d?.categories.length ?? 0) - main} icon={<Layers className="h-5 w-5" />} tone="yellow" />
      <StatCard label="Products" value={q.isLoading ? '…' : d?.products.length ?? 0} icon={<Package className="h-5 w-5" />} tone="orange" />
      <StatCard label="Variations" value={0} hint="Products here have no variations" icon={<Layers className="h-5 w-5" />} tone="slate" />
      <StatCard label="Product & catalog images" value={q.isLoading ? '…' : d ? collectImages(d).length : 0} icon={<ImageIcon className="h-5 w-5" />} tone="blue" />
      <StatCard label="Brands" value={q.isLoading ? '…' : d?.brands.length ?? 0} icon={<Archive className="h-5 w-5" />} tone="green" />
      <StatCard label="Last backup size" value={last?.details?.['size'] ? formatBytes(Number(last.details['size'])) : '—'} hint="Exact size is measured while exporting" icon={<Archive className="h-5 w-5" />} tone="yellow" />
      <StatCard label="Last backup" value={last ? fmtDate(last.created_at) : 'Never'} icon={<RotateCcw className="h-5 w-5" />} tone="slate" />
    </div>
    <Panel title="Download all products" icon={<Download className="h-4 w-4 text-primary" />}>
      <RadioGroup value={scope} onValueChange={v => setScope(v as 'products' | 'full')} className="mb-4 grid max-w-3xl gap-2 sm:grid-cols-2">
        <label className="flex cursor-pointer gap-3 rounded-xl border p-3"><RadioGroupItem value="products" className="mt-1" /><span><span className="font-semibold">Products only (recommended)</span><span className="block text-xs text-muted-foreground">Products, prices, SKU, descriptions, specifications, stock, brands and product images. Category and subcategory images are not included — only their names, so products return to the same categories.</span></span></label>
        <label className="flex cursor-pointer gap-3 rounded-xl border p-3"><RadioGroupItem value="full" className="mt-1" /><span><span className="font-semibold">Products + category images</span><span className="block text-xs text-muted-foreground">Same as above plus category and subcategory images, for keeping a copy only. Restore never changes categories.</span></span></label>
      </RadioGroup>
      <Button size="lg" onClick={run} disabled={busy || q.isLoading}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{scope === 'products' ? 'DOWNLOAD PRODUCTS ONLY' : 'DOWNLOAD ALL PRODUCTS'}</Button>
      {busy && <div className="mt-4 space-y-2"><Progress value={prog.total ? (prog.done / prog.total) * 100 : 5} /><p className="text-sm text-muted-foreground">{prog.label || 'Preparing…'} — keep this page open.</p></div>}
      {result && <div className="mt-4 rounded-xl border bg-secondary/50 p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-success" />{result.filename} · {formatBytes(result.size)}</p>
        <p className="mt-1 text-muted-foreground">{result.products} products and {result.images} images saved.</p>
        {result.missing.length > 0 && <div className="mt-3"><p className="font-semibold text-destructive">{result.missing.length} image(s) could not be saved — the record keeps the original link:</p><ul className="mt-1 max-h-40 list-disc overflow-auto pl-5 text-xs">{result.missing.map(m => <li key={m.url} className="break-all">{m.url} ({m.reason})</li>)}</ul></div>}
      </div>}
    </Panel>
  </div>;
}

type Checkpoint = { images: Record<string, string>; failed: Record<string, string>; batches: number; finished?: boolean };
const ckKey = (id: string, mode: string, choice: string) => `cm-product-restore:${id}:${mode}:${choice}`;
const readCk = (k: string): Checkpoint | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };

function ImportTab() {
  const src = useServerFn(getBackupSource), upImg = useServerFn(restoreBackupImage), upRows = useServerFn(restoreBackupRows), finish = useServerFn(finishRestore), log = useServerFn(logBackupEvent), qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [opening, setOpening] = useState(false), [drag, setDrag] = useState(false);
  const [b, setB] = useState<OpenedBackup | null>(null), [current, setCurrent] = useState<Awaited<ReturnType<typeof getBackupSource>> | null>(null);
  const [mode, setMode] = useState<Mode>('add'), [choice, setChoice] = useState<ConflictChoice>('skip');
  const [confirm, setConfirm] = useState(false), [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false), [prog, setProg] = useState({ done: 0, total: 0, label: '' });
  const [report, setReport] = useState<null | { verified: Record<string, number>; failed: Record<string, string>; skipped: string[]; written: Record<string, number>; hidden: number }>(null);
  const open = async (f?: File) => {
    if (!f) return; setOpening(true); setB(null); setReport(null);
    try { const { openBackup } = await import('@/lib/catalog-backup-zip'); const [opened, cur] = await Promise.all([openBackup(f), src()]); setB(opened); setCurrent(cur); }
    catch (e) { toast.error((e as Error).message); } finally { setOpening(false); if (input.current) input.current.value = ''; }
  };
  const plan = b && current ? planRestore(b.data, current, mode, choice, b.manifest.backup_id) : null;
  const ck = b ? readCk(ckKey(b.manifest.backup_id, mode, choice)) : null;
  const start = async () => {
    if (!b || !plan) return; setConfirm(false); setTyped(''); setBusy(true); setReport(null);
    const key = ckKey(b.manifest.backup_id, mode, choice);
    const state: Checkpoint = readCk(key) ?? { images: {}, failed: {}, batches: 0 };
    const save = () => localStorage.setItem(key, JSON.stringify(state));
    try {
      assertRestoreReady(mode, plan.noCategory, []);
      if (mode === 'replace' && !plan.products.length) throw new Error('An empty backup cannot replace the product catalog.');
      const { readBackupImage } = await import('@/lib/catalog-backup-zip');
      // 1. Images used by the records being written.
      const needed = new Set(collectImages(plan).filter(x => x.url.startsWith(ZIP_REF)).map(x => x.url.slice(ZIP_REF.length)));
      const todo = b.images.filter(i => needed.has(i.path) && !state.images[i.path]);
      let done = needed.size - todo.length;
      for (let i = 0; i < todo.length; i += 3) {
        await Promise.all(todo.slice(i, i + 3).map(async img => {
          try { const data = await readBackupImage(b, img); state.images[img.path] = (await upImg({ data })).url; delete state.failed[img.path]; }
          catch (e) { state.failed[img.path] = (e as Error).message; }
          done++; setProg({ done, total: needed.size, label: `Restoring image ${done} of ${needed.size}` });
        }));
        save();
      }
      assertRestoreReady(mode, plan.noCategory, Object.keys(state.failed));
      // 2. Records in order: categories, brands, products — batched, skipping batches already written.
      const mapped = { categories: plan.categories, brands: plan.brands, products: plan.products };
      const swap = (u: string) => u.startsWith(ZIP_REF) ? state.images[u.slice(ZIP_REF.length)] ?? '' : u;
      const { rewriteImages } = await import('@/lib/catalog-backup');
      const rows = rewriteImages({ ...mapped, inventory: [] }, swap);
      const batches = (['brands', 'products'] as const).flatMap(kind => { const list = rows[kind], out: { kind: typeof kind; rows: Record<string, any>[] }[] = []; for (let i = 0; i < list.length; i += 200) out.push({ kind, rows: list.slice(i, i + 200) }); return out; });
      for (let i = state.batches; i < batches.length; i++) {
        const batch = batches[i];
        if (!batch) throw new Error('Restore batch is missing.');
        setProg({ done: i, total: batches.length, label: `Saving ${batch.kind} (batch ${i + 1} of ${batches.length})` });
        await upRows({ data: batch as any }); state.batches = i + 1; save();
      }
      // 3. Stock, old-record clean-up (Replace only), verification and history.
      setProg({ done: 1, total: 1, label: 'Checking the restored catalog' });
      const summary = { filename: b.name, size: b.size, backup_id: b.manifest.backup_id, status: Object.keys(state.failed).length ? 'completed with warnings' : 'completed', categories: rows.categories.length, brands: rows.brands.length, products: rows.products.length, images: Object.keys(state.images).length, failed_images: Object.keys(state.failed).length, skipped: plan.skipped.length, conflict_choice: mode === 'add' ? choice : null };
      const r = await finish({ data: { mode, hide: plan.hide, productIds: rows.products.map(p => String(p['id'])), inventory: plan.inventory, summary } });
      state.finished = true; localStorage.removeItem(key);
      setReport({ verified: r.verified, failed: state.failed, skipped: plan.skipped, written: { categories: rows.categories.length, brands: rows.brands.length, products: rows.products.length }, hidden: r.hidden });
      qc.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Product catalog restored');
    } catch (e) {
      save();
      toast.error(`Restore stopped: ${(e as Error).message}. Choose the same ZIP again to continue from where it stopped.`);
      await log({ data: { action: 'backup.import', target: b.name, details: { status: 'interrupted', error: (e as Error).message, mode } } }).catch(() => {});
    } finally { setBusy(false); qc.invalidateQueries({ queryKey: ['admin', 'backup-history'] }); }
  };
  const bad = !!b?.errors.length;
  return <div className="space-y-5">
    <Panel title="Upload a product backup" icon={<Upload className="h-4 w-4 text-primary" />}>
      <button type="button" onClick={() => input.current?.click()} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); open(e.dataTransfer.files[0]); }} disabled={busy || opening}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${drag ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/60'}`}>
        {opening ? <Loader2 className="h-8 w-8 animate-spin text-primary" /> : <Archive className="h-8 w-8 text-primary" />}
        <span className="font-semibold">{opening ? 'Checking backup…' : 'Drop the backup ZIP here or click to choose'}</span>
        <span className="text-xs text-muted-foreground">The file is checked in your browser first — nothing changes until you confirm.</span>
      </button>
      <input ref={input} type="file" accept=".zip,application/zip" hidden onChange={e => open(e.target.files?.[0])} />
    </Panel>
    {b && plan && <Panel title={`Preview: ${b.name}`} icon={<Archive className="h-4 w-4 text-primary" />}>
      <div className="grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
        {[['Main categories', b.data.categories.filter(c => !c['parent_id']).length], ['Subcategories', b.data.categories.filter(c => c['parent_id']).length], ['Products', b.data.products.length], ['Variations', 0], ['Images', b.images.length], ['Backup size', formatBytes(b.size)]].map(([l, v]) => <div key={l} className="rounded-xl border bg-secondary/40 p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="text-lg font-bold">{v}</p></div>)}
      </div>
      <p className="mt-3 rounded-xl border bg-secondary/40 p-3 text-sm">Existing categories and subcategories stay untouched. {plan.noCategory.length ? <span className="font-semibold text-destructive">{plan.noCategory.length} product(s) will be skipped because their category no longer exists on the website: {plan.noCategory.slice(0, 5).join(', ')}{plan.noCategory.length > 5 ? '…' : ''}</span> : 'Every product matched its existing category and subcategory.'}</p>
      <p className="mt-2 text-xs text-muted-foreground">Created {fmtDate(b.manifest.created_at)} · format version {b.manifest.version}</p>
      {bad && <div className="mt-4 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"><p className="flex items-center gap-2 font-semibold text-destructive"><XCircle className="h-4 w-4" />This backup cannot be restored</p><ul className="mt-2 list-disc pl-5">{b.errors.map(e => <li key={e}>{e}</li>)}</ul></div>}
      {b.warnings.length > 0 && <ul className="mt-4 list-disc rounded-xl border bg-warning/10 p-4 pl-8 text-sm">{b.warnings.map(w => <li key={w}>{w}</li>)}</ul>}
      {!bad && <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div><Label className="mb-2 block font-semibold">How should it be restored?</Label>
          <RadioGroup value={mode} onValueChange={v => setMode(v as Mode)} className="space-y-2">
            <label className="flex cursor-pointer gap-3 rounded-xl border p-3"><RadioGroupItem value="add" className="mt-1" /><span><span className="font-semibold">Add products</span><span className="block text-xs text-muted-foreground">Keeps every current product. Matching categories are reused; clashes follow your choice below.</span></span></label>
            <label className="flex cursor-pointer gap-3 rounded-xl border p-3"><RadioGroupItem value="replace" className="mt-1" /><span><span className="font-semibold">Replace product catalog</span><span className="block text-xs text-muted-foreground">Restores backup products into their existing categories and removes products and brands absent from the backup. Categories, orders, customers, admins and settings stay unchanged.</span></span></label>
          </RadioGroup></div>
        <div>{mode === 'add' ? <>
          <Label className="mb-2 block font-semibold">Conflicts: {plan.conflicts.length} product(s) match an existing SKU, web address or ID</Label>
          <RadioGroup value={choice} onValueChange={v => setChoice(v as ConflictChoice)} className="mb-3 space-y-1 text-sm">
            <label className="flex items-center gap-2"><RadioGroupItem value="skip" />Skip them (keep current products)</label>
            <label className="flex items-center gap-2"><RadioGroupItem value="update" />Update current products with backup data</label>
            <label className="flex items-center gap-2"><RadioGroupItem value="copy" />Import as new copies</label>
          </RadioGroup>
          {plan.conflicts.length > 0 && <div className="max-h-48 overflow-auto rounded-xl border text-xs"><table className="w-full"><tbody>{plan.conflicts.slice(0, 300).map(c => <tr key={c.id} className="border-b"><td className="p-2 font-medium">{c.name}</td><td className="p-2 text-muted-foreground">{c.reason} as “{c.existing}”</td></tr>)}</tbody></table></div>}
          <p className="mt-2 text-xs text-muted-foreground">Will add {plan.brands.length} brands and write {plan.products.length} products.</p>
        </> : <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"><p className="flex items-center gap-2 font-semibold text-destructive"><ShieldAlert className="h-4 w-4" />Replace removes {plan.hide.products.length} products and {plan.hide.brands.length} brands that are not in this backup.</p></div>}</div>
      </div>}
      {!bad && <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button size="lg" disabled={busy} onClick={() => mode === 'replace' ? setConfirm(true) : start()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}{ck ? 'Continue restore' : 'Start restore'}</Button>
        {ck && !busy && <span className="text-sm text-muted-foreground">An earlier attempt stopped after {Object.keys(ck.images).length} images and {ck.batches} record batches — it will continue from there.</span>}
      </div>}
      {busy && <div className="mt-4 space-y-2"><Progress value={prog.total ? (prog.done / prog.total) * 100 : 5} /><p className="text-sm text-muted-foreground">{prog.label || 'Starting…'} — keep this page open.</p></div>}
      {report && <div className="mt-5 rounded-xl border bg-secondary/50 p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-success" />Restore finished</p>
        <p className="mt-1">Written: {report.written['brands']} brands, {report.written['products']} products{report.hidden ? ` · removed ${report.hidden} old records` : ''}.</p>
        <p className="text-muted-foreground">Catalog now holds {report.verified['categories']} categories, {report.verified['brands']} brands and {report.verified['products']} products.</p>
        {report.skipped.length > 0 && <p className="mt-2">Skipped (already existed): {report.skipped.slice(0, 20).join(', ')}{report.skipped.length > 20 ? ` and ${report.skipped.length - 20} more` : ''}</p>}
        {Object.keys(report.failed).length > 0 && <div className="mt-2"><p className="font-semibold text-destructive">{Object.keys(report.failed).length} image(s) could not be restored and were left empty:</p><ul className="max-h-40 list-disc overflow-auto pl-5 text-xs">{Object.entries(report.failed).map(([p, r]) => <li key={p} className="break-all">{p} — {r}</li>)}</ul></div>}
      </div>}
    </Panel>}
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent>
      <DialogHeader><DialogTitle>Replace the whole product catalog?</DialogTitle><DialogDescription>Products and brands that are not in this backup will be removed from the store. Categories and subcategories are never changed. Orders, customers, admin accounts and settings stay as they are. Type REPLACE to continue.</DialogDescription></DialogHeader>
      <Input value={typed} onChange={e => setTyped(e.target.value)} placeholder="REPLACE" aria-label="Type REPLACE to confirm" />
      <DialogFooter><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="destructive" disabled={typed !== 'REPLACE'} onClick={start}>Replace catalog</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>;
}

function HistoryTab() {
  const q = useHistory();
  if (q.isLoading) return <Panel><Loader2 className="h-5 w-5 animate-spin" /></Panel>;
  if (!q.data?.length) return <Panel><Empty title="No backups yet" /></Panel>;
  return <Panel title="Backup history" icon={<RotateCcw className="h-4 w-4 text-primary" />}>
    <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
      <thead><tr className="border-b bg-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3">Date</th><th className="p-3">Type</th><th className="p-3">File</th><th className="p-3">Size</th><th className="p-3">Status</th><th className="p-3">Result</th></tr></thead>
      <tbody>{q.data.map(h => { const d = h.details ?? {}; const ok = String(d['status'] ?? '').startsWith('completed'); return <tr key={h.id} className="border-b">
        <td className="p-3 whitespace-nowrap">{fmtDate(h.created_at)}</td>
        <td className="p-3">{h.action === 'backup.export' ? 'Export' : `Import${d['mode'] ? ` (${d['mode']})` : ''}`}</td>
        <td className="p-3 break-all">{h.target}</td>
        <td className="p-3 whitespace-nowrap">{d['size'] ? formatBytes(Number(d['size'])) : '—'}</td>
        <td className={`p-3 font-semibold ${ok ? 'text-success' : 'text-destructive'}`}>{String(d['status'] ?? '—')}</td>
        <td className="p-3 text-xs text-muted-foreground">{d['error'] ? String(d['error']) : `${d['products'] ?? 0} products · ${d['images'] ?? 0} images${d['missing_images'] || d['failed_images'] ? ` · ${d['missing_images'] ?? d['failed_images']} image problems` : ''}${d['verified'] ? ` · catalog now ${d['verified'].products} products` : ''}`}</td>
      </tr>; })}</tbody>
    </table></div>
  </Panel>;
}
