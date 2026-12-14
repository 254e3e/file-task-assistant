import { createFileRoute } from '@tanstack/react-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { upsertInCatalog, refreshLater, removeFromCatalog } from '@/lib/admin/catalog-cache';
import { z } from 'zod';
import { defaultSetupCategoryIds, defaultRelatedCategoryIds } from '@/lib/catalog-selections';
import { Search, Download, Eye, Star, Plus, Pencil, Trash2, RotateCcw, Loader2, Package, ImageIcon, FileText, Settings2, Tag, Anchor, Save, Layers, ArrowLeft, Copy, ExternalLink } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { adjustStock, stopStockTracking } from '@/lib/admin/management.functions';
import { Field } from '@/components/admin/kit';
import { ImageUpload } from '@/components/admin/image-upload';
import { getWatermarkPlan, getWatermarkSource, removeWatermarkedImages, saveWatermarkedImage } from '@/lib/admin/watermark.functions';
import { runWatermarkJobs } from '@/lib/admin/watermark-runner';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import type { CatProduct, CatCategory } from '@/lib/admin/admin.functions';
import { getCatalog } from '@/lib/admin/admin.functions';
import { PageHeader, Panel, Empty, TableSkeleton, Tone, aed, downloadCsv } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ProductGallery, ProductSelections } from '@/components/admin/product-selections';
import { productCategories } from '@/lib/product-options';
import { ProductSeo } from '@/components/admin/product-seo';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { changeProductTrash, listProductTrash } from '@/lib/admin/product-trash.functions';
import { ProductVariations, attributesFromVariations, type VariableForm } from '@/components/admin/product-variations';
import { storedVariations, productType } from '@/lib/product-variations';
import { requiresPriceRequest } from '@/lib/price-request';
import { RichTextEditor } from '@/components/admin/rich-text-editor';
import { ProductSpecsEditor } from '@/components/admin/product-specs-editor';
import { productSpecRows } from '@/lib/product-specs';
import { ATTRIBUTES_SETTING, globalAttributes, withProductAttributes, type GlobalAttribute } from '@/lib/product-attributes';

export const Route = createFileRoute('/admin/products')({
  validateSearch: z.object({ stock: z.string().optional(), edit: z.string().optional() }),
  head: () => ({ meta: [{ title: 'Products | Captain Marine Admin' }, { name: 'description', content: 'Store product catalog.' }, { property: 'og:title', content: 'Products | Captain Marine Admin' }, { property: 'og:description', content: 'Store product catalog.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Products,
});

const PAGE = 24;
const stockLabel: Record<string, [string, string]> = { in: ['In stock', 'green'], low: ['Low stock', 'yellow'], out: ['Out of stock', 'red'] };

function Products() {
  const s = Route.useSearch();
  const fn = useServerFn(getCatalog);
  const q = useQuery({ queryKey: ['admin', 'catalog'], queryFn: () => fn(), staleTime: 10000 });
  const [term, setTerm] = useState(''); const [cat, setCat] = useState('all'); const [brand,setBrand]=useState('all'); const [stock, setStock] = useState(s.stock ?? 'all'); const [page, setPage] = useState(1);
  const trashFn = useServerFn(listProductTrash); const change = useServerFn(changeProductTrash);
  const trashQuery = useQuery({ queryKey: ['admin', 'product-trash'], queryFn: () => trashFn() });
  const [view, setView] = useState('active'); const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ action: 'trash' | 'restore' | 'permanent'; ids: string[] } | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const inTrash = view === 'trash';
  const source = inTrash ? (trashQuery.data ?? []) as CatProduct[] : q.data?.products ?? [];
  const cats = q.data?.categories ?? [];
  const byId = useMemo(() => new Map(cats.map((c) => [c.id, c] as const)), [cats]);
  const path = (id: string) => { const out: string[] = []; let c = byId.get(id); while (c) { out.unshift(c.name); c = c.parent_id ? byId.get(c.parent_id) : undefined; } return out.join(' › '); };
  const under = (id: string, root: string): boolean => { let c = byId.get(id); while (c) { if (c.id === root) return true; c = c.parent_id ? byId.get(c.parent_id) : undefined; } return false; };
  const searchTerm = useDeferredValue(term.trim().toLowerCase());
  const list = useMemo(() => source.filter((p) => (!searchTerm || `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(searchTerm)) && (brand === 'all' || p.brand === brand) && (cat === 'all' || productCategories(p).some(id=>under(id, cat))) && (stock === 'all' || (stock === 'low' ? p.stock !== 'in' : p.stock === stock))), [source, searchTerm, brand, cat, stock, byId]);
  const navigate = Route.useNavigate();
  const setEdit = (p: Partial<CatProduct> | null) => { void navigate({ to: '.', search: prev => ({ ...prev, edit: p ? (p.id ?? 'new') : undefined }) }); window.scrollTo({ top: 0 }); };
  const edit: Partial<CatProduct> | null = !s.edit ? null : s.edit === 'new' ? { stock: 'in', featured: false, price: 0 } : (q.data?.products.find(p => p.id === s.edit) ?? null);
  const qc = useQueryClient();
  const toggle = (id: string, checked: boolean) => setSelected(previous => { const next = new Set(previous); if (checked) next.add(id); else next.delete(id); return next; });
  const request = (action: 'trash' | 'restore' | 'permanent', ids: string[]) => { setPending({ action, ids }); setConfirmation(''); };
  const execute = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      let done = 0;
      for (let i = 0; i < pending.ids.length; i += 100) {
        const chunk = pending.ids.slice(i, i + 100);
        const result = await change({ data: { action: pending.action, ids: chunk } }); done += result.count;
        if (pending.action === 'trash') removeFromCatalog(qc, 'products', chunk);
        else qc.setQueryData<{ id: string }[]>(['admin', 'product-trash'], (old) => old?.filter((x) => !chunk.includes(x.id)));
      }
      toast.success(`${done} products ${pending.action === 'trash' ? 'moved to Trash' : pending.action === 'restore' ? 'restored' : 'permanently deleted'}`);
      setPending(null); setSelected(new Set()); setPage(1);
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); refreshLater(qc, ['admin', 'catalog'], ['admin', 'product-trash']); }
  };
  const rows = list.slice((page - 1) * PAGE, page * PAGE); const pages = Math.max(1, Math.ceil(list.length / PAGE));
  if (s.edit) {
    if (q.isLoading) return <TableSkeleton />;
    if (!edit) return <Panel><Empty title="Product not found" /><div className="mt-4 text-center"><Button variant="outline" onClick={() => setEdit(null)}><ArrowLeft className="h-4 w-4" />Back to products</Button></div></Panel>;
    return <ProductEditor key={s.edit} value={edit} globals={withProductAttributes(globalAttributes(q.data?.settings?.[ATTRIBUTES_SETTING]), (q.data?.products ?? []) as Record<string, any>[])} products={q.data?.products??[]} cats={cats} path={path} brands={(q.data?.brands ?? []).map((b: any) => b.name)} onClose={() => setEdit(null)} onSaved={(item) => { upsertInCatalog(qc, 'products', item); refreshLater(qc, ['admin', 'catalog']); if (s.edit === 'new' && item?.['id']) void navigate({ to: '.', search: prev => ({ ...prev, edit: String(item['id']) }), replace: true }); }} />;
  }
  return (
    <div>
      <PageHeader title="Product Catalog" subtitle={`${q.data?.products.length ?? 0} products in your store`} crumbs={[{ label: 'Products' }]} actions={<><Button onClick={() => setEdit({ stock: 'in', featured: false, price: 0 })}><Plus className="h-4 w-4" />Add product</Button><Button variant="outline" onClick={() => downloadCsv('products.csv', list.map((p) => ({ name: p.name, sku: p.sku, category_id: p.category_id, image_url: p.image_url, brand: p.brand, category: path(p.category_id), price: p.price, old_price: p.old_price ?? '', stock: p.stock, featured: p.featured })))}><Download className="h-4 w-4" />Export CSV</Button></>} />
      <Tabs value={view} onValueChange={v => { setView(v); setSelected(new Set()); setPage(1); }} className="mb-4"><TabsList><TabsTrigger value="active">Products ({q.data?.products.length ?? 0})</TabsTrigger><TabsTrigger value="trash"><Trash2 className="mr-1.5 h-4 w-4" />Trash ({trashQuery.data?.length ?? 0})</TabsTrigger></TabsList></Tabs>
      <Panel>
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} placeholder="Search name, SKU or brand" className="pl-9" /></div>
          <Select value={cat} onValueChange={(v) => { setCat(v); setPage(1); }}><SelectTrigger className="w-56"><SelectValue placeholder="All categories" /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem>{cats.map((c) => <SelectItem key={c.id} value={c.id}>{path(c.id)}</SelectItem>)}</SelectContent></Select>
          <Select value={brand} onValueChange={v=>{setBrand(v);setPage(1);}}><SelectTrigger className="w-48" aria-label="Filter products by brand"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All brands</SelectItem>{[...new Set(source.map(p=>p.brand).filter(Boolean))].sort().map(b=><SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent></Select>
          <Select value={stock} onValueChange={(v) => { setStock(v); setPage(1); }}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All stock</SelectItem><SelectItem value="in">In stock</SelectItem><SelectItem value="low">Low / out</SelectItem><SelectItem value="out">Out of stock</SelectItem></SelectContent></Select>
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{selected.size} selected</span>
          <Button size="sm" variant="outline" disabled={!list.length || busy} onClick={() => setSelected(new Set(list.map(p => p.id)))}>Select all matching ({list.length})</Button>
          <Button size="sm" variant="ghost" disabled={!selected.size || busy} onClick={() => setSelected(new Set())}>Clear selection</Button>
          {inTrash ? <><Button size="sm" variant="outline" disabled={!selected.size || busy} onClick={() => request('restore', [...selected])}><RotateCcw className="h-4 w-4" />Restore selected</Button><Button size="sm" variant="destructive" disabled={!selected.size || busy} onClick={() => request('permanent', [...selected])}><Trash2 className="h-4 w-4" />Delete permanently</Button></> : <Button size="sm" variant="destructive" disabled={!selected.size || busy} onClick={() => request('trash', [...selected])}><Trash2 className="h-4 w-4" />Move to Trash</Button>}
        </div>
        {(inTrash ? trashQuery.isLoading : q.isLoading) ? <TableSkeleton /> : !rows.length ? <Empty title="No products match" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-sm">
            <thead><tr className="border-b bg-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3"><Checkbox aria-label="Select current page" checked={rows.length > 0 && rows.every(p => selected.has(p.id)) ? true : rows.some(p => selected.has(p.id)) ? "indeterminate" : false} onCheckedChange={checked => setSelected(previous => { const next = new Set(previous); rows.forEach(p => { if (checked === true) next.add(p.id); else next.delete(p.id); }); return next; })} /></th><th className="p-3">Image</th><th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3 text-right">Actions</th></tr></thead>
            <tbody>{rows.map((p) => { const [l, t] = stockLabel[p.stock] ?? [p.stock, 'slate']; return (
              <tr key={p.id} className="border-b hover:bg-secondary/60">
                <td className="p-3"><Checkbox aria-label={`Select ${p.name}`} checked={selected.has(p.id)} onCheckedChange={checked => toggle(p.id, checked === true)} /></td>
                <td className="p-3"><img src={p.image_url} alt="" loading="lazy" className="h-12 w-12 rounded-lg border bg-card object-contain" /></td>
                <td className="p-3"><p className="flex items-center gap-1 font-semibold">{p.name}{p.featured && <Star className="h-3.5 w-3.5 fill-primary text-primary" />}</p><p className="text-xs text-muted-foreground">SKU {p.sku} · {p.brand}</p></td>
                <td className="p-3 text-muted-foreground">{path(p.category_id)}</td>
                <td className="p-3 font-semibold">{requiresPriceRequest(p) ? 'Price on Request' : aed(p.price)}{p.old_price && !requiresPriceRequest(p) ? <p className="text-xs font-normal text-muted-foreground line-through">{aed(p.old_price)}</p> : null}</td>
                <td className="p-3"><Tone tone={t} className="rounded-full px-2 py-0.5 text-xs font-semibold">{l}</Tone></td>
                <td className="p-3 text-right"><div className="flex justify-end gap-1">{inTrash ? <><Button size="icon" variant="outline" title="Restore" aria-label={`Restore ${p.name}`} onClick={() => request('restore', [p.id])}><RotateCcw className="h-4 w-4" /></Button><Button size="icon" variant="outline" title="Delete permanently" aria-label={`Delete ${p.name} permanently`} onClick={() => request('permanent', [p.id])}><Trash2 className="h-4 w-4 text-destructive" /></Button></> : <><Button size="icon" variant="outline" title="Edit" onClick={() => setEdit(p)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="outline" title="Move to Trash" aria-label={`Move ${p.name} to Trash`} onClick={() => request('trash', [p.id])}><Trash2 className="h-4 w-4 text-destructive" /></Button><Button size="icon" variant="outline" asChild><a href={`/product/${p.slug}`} target="_blank" rel="noreferrer" title="Preview"><Eye className="h-4 w-4" /></a></Button></>}</div></td>
              </tr>); })}</tbody></table></div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground"><span>Showing {rows.length} of {list.length}</span><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button></div></div>
      </Panel>
      <Dialog open={!!pending} onOpenChange={open => { if (!open && !busy) setPending(null); }}><DialogContent><DialogHeader><DialogTitle>{pending?.action === 'permanent' ? 'Permanently delete' : pending?.action === 'restore' ? 'Restore' : 'Move to Trash'} {pending?.ids.length ?? 0} products?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">{pending?.action === 'permanent' ? 'This cannot be undone. Type DELETE to confirm. Orders and stock history stay unchanged.' : pending?.action === 'restore' ? 'Products return to their original brand, category and subcategory.' : 'Products will be hidden from the store and can be restored from Trash.'}</p>{pending?.action === 'permanent' && <Input aria-label="Type DELETE to confirm" value={confirmation} onChange={e => setConfirmation(e.target.value)} />}<DialogFooter><Button variant="outline" disabled={busy} onClick={() => setPending(null)}>Cancel</Button><Button variant={pending?.action === 'restore' ? 'default' : 'destructive'} disabled={busy || (pending?.action === 'permanent' && confirmation !== 'DELETE')} onClick={execute}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Confirm</Button></DialogFooter></DialogContent></Dialog>
    </div>
  );
}

function ProductEditor({ value, globals, products, cats, path, brands, onClose, onSaved }: { value: Partial<CatProduct>; globals: GlobalAttribute[]; products:CatProduct[]; cats: CatCategory[]; path: (id: string) => string; brands: string[]; onClose: () => void; onSaved: (item?: Record<string, any>) => void }) {
  const [f, setF] = useState<Record<string, any>>({ ...value, category_ids:productCategories(value),gallery_urls:value['gallery_urls']??[],setup_category_ids:(value['setup_category_ids']?.length||value['setup_product_ids']?.length)?(value['setup_category_ids']??[]):defaultSetupCategoryIds({ id: String(value.id ?? ''), category_ids: productCategories(value) }, cats as any),setup_product_ids:value['setup_product_ids']??[],related_category_ids:value['related_configured']?value['related_category_ids']??[]:value['related_category_ids']?.length?value['related_category_ids']:defaultRelatedCategoryIds({id:String(value.id??''),category_ids:productCategories(value)}),related_product_ids:value['related_product_ids']??[],manual_review_count:value['manual_review_count']??0,manual_rating:value['manual_rating']??0,...initialVariable(value,globals),spec_rows:productSpecRows(value) });
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveCatalogItem);
  const setStock = useServerFn(adjustStock), untrack = useServerFn(stopStockTracking);
  const savedQty = value['stock_quantity'] as number | null | undefined;
  const [track, setTrack] = useState(savedQty != null); const [qty, setQty] = useState(String(savedQty ?? 0)); const [threshold, setThreshold] = useState('5');
  // Only a slug the server confirmed is linked, so an unsaved or failed save never shows a guessed address.
  const [savedSlug, setSavedSlug] = useState<string>(value.id ? String(value['slug'] ?? '') : '');
  const set = useCallback((k: string, v: unknown) => setF((x) => ({ ...x, [k]: v })), []);
  const setCategories = useCallback((v: string[]) => setF(x => ({ ...x, category_ids: v, category_id: v[0] ?? '', ...(!x['setup_configured'] ? {setup_category_ids:defaultSetupCategoryIds({id:String(x['id']??''),category_ids:v},cats as any)}:{}), ...(!x['related_configured']?{related_category_ids:v}:{}) })), [cats]);
  const setSetupCategories = useCallback((v: string[]) => set('setup_category_ids', v), [set]);
  const setSetupProducts = useCallback((v: string[]) => set('setup_product_ids', v), [set]);
  const wmPlan = useServerFn(getWatermarkPlan), wmSource = useServerFn(getWatermarkSource), wmSave = useServerFn(saveWatermarkedImage), wmRemove = useServerFn(removeWatermarkedImages);
  const syncWatermark = async (id: string) => {
    try {
      const plan = await wmPlan({ data: { productId: id } });
      const todo = plan.files.filter(x => x.state === 'pending' || x.state === 'remove');
      if (!todo.length) return;
      const r = await runWatermarkJobs(todo, plan.settings, plan.version, { source: wmSource, save: wmSave, remove: wmRemove }, { sizes: plan.sizes });
      if (r.failed.length) toast.error(`${r.failed.length} product images could not be watermarked. Retry from Product Image Watermark.`);
      else toast.success(r.processed ? `Watermark applied to ${r.processed} images` : 'Watermark removed from this product');
    } catch { toast.error('Watermark was not updated. Retry from Product Image Watermark.'); }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    const variable = f['product_type'] === 'variable';
    if (variable && !(f['variations'] as unknown[]).length) { setBusy(false); toast.error('Generate at least one variation, or switch the product type to Simple product.'); goTo('variations'); return; }
    const n = Number(qty);
    if (track && (!Number.isInteger(n) || n < 0)) { setBusy(false); toast.error('Stock quantity must be a whole number of 0 or more.'); goTo('pricing'); return; }
    try {
      const res = await save({ data: { kind: 'products', data: { ...f,category_id:f['category_ids'][0],gallery_urls:f['gallery_urls'].filter(Boolean) } } });
      const item = res.item as Record<string, any> | undefined; const id = String(item?.['id'] ?? '');
      if (item?.['slug']) setSavedSlug(String(item['slug']));
      try {
        if (id && track && (savedQty == null || n !== savedQty || !value.id)) { await setStock({ data: { product_id: id, mode: 'set', quantity: n, threshold: Math.max(0, Math.floor(Number(threshold) || 0)), reason: 'Set in product editor' } }); if (item) item['stock_quantity'] = n; }
        if (id && !track && savedQty != null) { await untrack({ data: { product_id: id } }); if (item) delete item['stock_quantity']; }
      } catch (err) { toast.error(`Product saved, but stock was not updated: ${(err as Error).message}`); }
      toast.success('Product saved — the website shows it now'); onSaved(item);
      if (id) void syncWatermark(id);
    }
    catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  };
  const [activeSection, setActiveSection] = useState('basics');
  const sections = [{id:'basics',title:'Product basics',icon:Package},{id:'pricing',title:'Pricing & stock',icon:Tag},{id:'variations',title:'Product type & variations',icon:Layers},{id:'images',title:'Product images',icon:ImageIcon},{id:'setup',title:'Related Products & Anchor Setup',icon:Anchor},{id:'details',title:'Descriptions, specifications & reviews',icon:FileText},{id:'seo',title:'Search & visibility',icon:Settings2}];
  const goTo = (id:string) => { setActiveSection(id); const section=document.getElementById('product-editor-'+id); if(!section)return; window.scrollTo({ top: window.scrollY+section.getBoundingClientRect().top-90, behavior:'smooth' }); };
  useEffect(() => { const onScroll = () => { const near = sections.filter(sec => { const el = document.getElementById('product-editor-'+sec.id); return el && el.getBoundingClientRect().top <= 140; }).at(-1); if (near) setActiveSection(near.id); }; window.addEventListener('scroll', onScroll, { passive: true }); return () => window.removeEventListener('scroll', onScroll); }, []);
  const options = useMemo(() => [...cats].sort((a, b) => path(a.id).localeCompare(path(b.id))).map(c => ({ id: c.id, name: path(c.id) })), [cats, path]);
  const setupProducts = useMemo(() => products.filter(p => p.id !== value.id).map(p => ({ id: p.id, name: p.name, sku: p.sku, image: p.image_url })), [products, value.id]);
  return (
    <form onSubmit={submit} className="admin-theme mx-auto max-w-7xl pb-28">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="icon" aria-label="Back to products" onClick={onClose}><ArrowLeft className="h-4 w-4" /></Button>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Package className="h-6 w-6" /></span>
        <div className="min-w-0 flex-1"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Products › {value.id ? 'Edit' : 'New'}</p><h1 className="truncate text-2xl font-bold">{value.id ? (f['name'] || 'Edit product') : 'Add new product'}</h1>{savedSlug && <ProductLink slug={savedSlug} />}</div>
      </div>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Product form sections" className="flex min-w-0 gap-1 overflow-x-auto rounded-xl border bg-card p-2 lg:sticky lg:top-4 lg:flex-col lg:self-start lg:overflow-visible lg:p-3">{sections.map((sec,i)=><Button key={sec.id} type="button" variant={activeSection===sec.id?'secondary':'ghost'} className="h-auto min-h-10 shrink-0 justify-start gap-3 whitespace-nowrap px-3 py-2.5 lg:whitespace-normal lg:text-left" aria-current={activeSection===sec.id?'location':undefined} onClick={()=>goTo(sec.id)}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${activeSection===sec.id?'bg-primary text-primary-foreground':'bg-secondary text-muted-foreground'}`}>{i+1}</span><span>{sec.title}</span></Button>)}</nav>
        <div className="min-w-0 space-y-6">
          <EditorSection id="basics" title="Product basics" icon={Package}>
          <Field label="Product name" className="sm:col-span-2"><Input aria-label="Product name" className="h-12 text-base" required value={f['name'] ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
          <ProductSelections label="Main categories & subcategories" options={options} value={f['category_ids']} onChange={setCategories}/>
          <Field label="Brand"><Select value={f['brand'] || '__none'} onValueChange={(v) => set('brand', v === '__none' ? '' : v)}><SelectTrigger><SelectValue placeholder="Choose brand" /></SelectTrigger><SelectContent><SelectItem value="__none">No brand</SelectItem>{[...new Set([...brands, ...(f['brand'] ? [String(f['brand'])] : [])])].map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent></Select></Field>
          </EditorSection>
          <EditorSection id="pricing" title="Pricing & stock" icon={Tag}>
          <label className="flex items-center gap-3 sm:col-span-2"><Switch aria-label="Price on request" checked={f['price_on_request'] === true} onCheckedChange={v => set('price_on_request', v)} /><span className="text-sm font-medium">Price on Request</span></label>
          <Field label="Price (AED)" {...(f['product_type']==='variable' ? { hint: 'Shown on shop listings; customers pay the price of the variation they choose' } : {})}><Input aria-label="Price (AED)" required={f['price_on_request'] !== true} disabled={f['price_on_request'] === true} type="number" min="0" step="0.01" value={f['price'] ?? ''} onChange={(e) => set('price', e.target.value)} /></Field>
          <Field label="Old price (AED)" hint="Shown crossed out — leave empty for no sale"><Input type="number" min="0" step="0.01" value={f['old_price'] ?? ''} onChange={(e) => set('old_price', e.target.value)} /></Field>
          <Field label="SKU"><Input value={f['sku'] ?? ''} onChange={(e) => set('sku', e.target.value)} /></Field>
          <div className="sm:col-span-2 grid gap-3 rounded-lg border p-3 sm:grid-cols-3">
            <label className="flex items-center gap-3 sm:col-span-3"><Switch aria-label="Track stock quantity" checked={track} onCheckedChange={setTrack} /><span className="text-sm font-medium">Track stock quantity<span className="block text-xs font-normal text-muted-foreground">Customers can't order more than the available quantity; at 0 the product shows Out of stock.</span></span></label>
            {track && <><Field label="Available quantity"><Input aria-label="Available quantity" type="number" min="0" step="1" value={qty} onChange={e => setQty(e.target.value)} /></Field><Field label="Low stock alert at"><Input aria-label="Low stock alert at" type="number" min="0" step="1" value={threshold} onChange={e => setThreshold(e.target.value)} /></Field></>}
          </div>
          {!track && <Field label="Stock"><Select value={f['stock'] ?? 'in'} onValueChange={(v) => set('stock', v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="in">In stock</SelectItem><SelectItem value="low">Low stock</SelectItem><SelectItem value="out">Out of stock</SelectItem></SelectContent></Select></Field>}
          <Field label="Unit" hint="e.g. per meter, per piece"><Input value={f['unit'] ?? ''} onChange={(e) => set('unit', e.target.value)} /></Field>
          <Field label="Badge" hint="e.g. New, Hot, Sale"><Input value={f['badge'] ?? ''} onChange={(e) => set('badge', e.target.value)} /></Field>
          </EditorSection>
          <EditorSection id="variations" title="Product type & variations" icon={Layers}>
          <ProductVariations value={f as VariableForm} onChange={p=>setF(x=>({...x,...p}))} globals={globals} mainImage={String(f['image_url']??'')} basePrice={Number(f['price']) || 0} priceOnRequest={f['price_on_request'] === true} />
          </EditorSection>
          <EditorSection id="images" title="Product images" icon={ImageIcon}>
          <label className="flex items-center gap-3 rounded-lg border p-3 sm:col-span-2"><Switch aria-label="Product Image Watermark" checked={f['watermark'] !== false} onCheckedChange={(v) => set('watermark', v)} /><span className="text-sm font-medium">Product Image Watermark: {f['watermark'] !== false ? 'ON' : 'OFF'}<span className="block text-xs font-normal text-muted-foreground">ON adds the Captain Marine logo to the main, gallery and variation images when you save. OFF shows them without a watermark.</span></span></label>
          <Field label="Main image" className="sm:col-span-2"><ImageUpload product value={f['image_url'] ?? ''} onChange={(v) => set('image_url', v)} /></Field>
          <ProductGallery value={f['gallery_urls']} onChange={v=>set('gallery_urls',v)}/>
          </EditorSection>
          <EditorSection id="setup" title="Related Products & Anchor Setup" icon={Anchor}>
          <p className="text-sm text-muted-foreground sm:col-span-2">Filled in from the product's main category: every subcategory under it is shown in “Complete Your Anchoring Setup”. Add or remove categories or products to change it.</p>
          <ProductSelections enhanced label="Related Products categories" options={options} value={f['related_category_ids']} onChange={v=>setF(x=>({...x,related_category_ids:v,related_configured:true}))}/>
          <ProductSelections enhanced label="Related Products products" options={setupProducts} value={f['related_product_ids']} onChange={v=>setF(x=>({...x,related_product_ids:v,related_configured:true}))}/>
          <ProductSelections enhanced label="Anchor Setup categories" options={options} value={f['setup_category_ids']} onChange={setSetupCategories}/>
          <ProductSelections enhanced label="Anchor Setup products" options={setupProducts} value={f['setup_product_ids']} onChange={setSetupProducts}/>
          </EditorSection>
          <EditorSection id="details" title="Descriptions, specifications & reviews" icon={FileText}>
          <Field label="Existing review count"><Input aria-label="Existing review count" type="number" min="0" step="1" value={f['manual_review_count']} onChange={e=>set('manual_review_count',e.target.value)}/></Field>
          <Field label="Existing average rating (0–5)"><Input aria-label="Existing average rating" type="number" min="0" max="5" step="0.1" value={f['manual_rating']} onChange={e=>set('manual_rating',e.target.value)}/></Field>
          <div className="min-w-0 space-y-1.5 text-sm sm:col-span-2"><p className="font-medium">Short description</p><RichTextEditor label="Short description" minHeight={120} value={f['short_description'] ?? ''} onChange={(v) => set('short_description', v)} /></div>
          <div className="min-w-0 space-y-1.5 text-sm sm:col-span-2"><p className="font-medium">Full description</p><RichTextEditor label="Full description" minHeight={240} value={f['description'] ?? ''} onChange={(v) => set('description', v)} /></div>
          <ProductSpecsEditor value={f['spec_rows']} onChange={(v) => set('spec_rows', v)} />
          </EditorSection>
          <EditorSection id="seo" title="Search & visibility" icon={Settings2}>
          <Field label="SEO-Friendly URL / Slug" hint="Changing an existing link creates a redirect from its old address"><Input aria-label="SEO-Friendly URL / Slug" value={f['slug'] ?? ''} onChange={(e) => set('slug', e.target.value)} /></Field>
          <label className="flex items-center gap-3 self-end pb-2 text-sm font-medium"><Switch checked={!!f['featured']} onCheckedChange={(v) => set('featured', v)} />Featured on home page</label>
          <ProductSeo value={f} set={set} category={f['category_id'] ? path(f['category_id']) : ''} />
          </EditorSection>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 shadow-lg backdrop-blur"><div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3"><span className="hidden min-w-0 truncate text-sm text-muted-foreground sm:block">{f['name'] || 'New product'}</span><div className="flex w-full justify-end gap-2 sm:w-auto"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save product</Button></div></div></div>
    </form>
  );
}

function initialVariable(value: Partial<CatProduct>, globals: GlobalAttribute[]): VariableForm {
  const rows = storedVariations(value);
  const saved = Array.isArray(value['product_attributes']) ? value['product_attributes'] as VariableForm['product_attributes'] : null;
  return {
    product_type: productType(value),
    product_attributes: saved ?? attributesFromVariations(rows, globals),
    default_attributes: Array.isArray(value['default_attributes']) ? value['default_attributes'] : [],
    // An empty sale price means "sell at the regular price", as in WooCommerce.
    variations: rows.map(v => ({ ...v, price: v.price >= v.regular_price ? '' : v.price })),
  };
}

function EditorSection({id,title,icon:Icon,children}:{id:string;title:string;icon:typeof Package;children:ReactNode}){
 return <section id={'product-editor-'+id} className="min-w-0 scroll-mt-24 rounded-xl border bg-card p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-center gap-3 border-b pb-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10"><Icon className="h-5 w-5 text-primary"/></span><h2 className="text-lg font-semibold">{title}</h2></div><div className="grid min-w-0 gap-5 sm:grid-cols-2">{children}</div></section>;
}

function ProductLink({ slug }: { slug: string }) {
  const url = typeof window === 'undefined' ? `/product/${slug}` : `${window.location.origin}/product/${encodeURIComponent(slug)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast.success('Link copied'); } catch { toast.error('Could not copy the link'); } };
  return <div className="mt-1 flex min-w-0 items-center gap-2 text-sm"><a href={url} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 text-primary underline-offset-2 hover:underline"><ExternalLink className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{url}</span></a><Button type="button" size="sm" variant="outline" className="h-7 shrink-0 px-2" onClick={copy}><Copy className="h-3.5 w-3.5" />Copy link</Button></div>;
}
