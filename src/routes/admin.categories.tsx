import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { upsertInCatalog, refreshLater } from '@/lib/admin/catalog-cache';
import { ChevronDown, ChevronRight, ExternalLink, FolderTree, Search, Plus, Pencil, Trash2, Loader2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { DeleteCatalogDialog, type DeleteTarget } from '@/components/admin/delete-catalog-dialog';
import { Field } from '@/components/admin/kit';
import { ImageUpload } from '@/components/admin/image-upload';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { CatCategory } from '@/lib/admin/admin.functions';
import { getCatalog } from '@/lib/admin/admin.functions';
import { PageHeader, Panel, TableSkeleton, Tone, StatCard } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CatalogBulk } from '@/components/admin/catalog-bulk';
import { Checkbox } from '@/components/ui/checkbox';
import { categoryProductCounts } from '@/lib/category-counts';

export const Route = createFileRoute('/admin/categories')({
  head: () => ({ meta: [{ title: 'Categories | Captain Marine Admin' }, { name: 'description', content: 'Main categories and subcategories of the store.' }, { property: 'og:title', content: 'Categories | Captain Marine Admin' }, { property: 'og:description', content: 'Main categories and subcategories of the store.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Categories,
});

function Categories() {
  const [selected,setSelected]=useState<Set<string>>(new Set());
  const fn = useServerFn(getCatalog);
  const q = useQuery({ queryKey: ['admin', 'catalog'], queryFn: () => fn(), staleTime: 10000 });
  const [open, setOpen] = useState<Record<string, boolean>>({}); const [term, setTerm] = useState('');
  const { roots, kids, counts } = useMemo(() => {
    const cats = [...(q.data?.categories ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const kids = new Map<string, typeof cats>();
    for (const c of cats) if (c.parent_id) kids.set(c.parent_id, [...(kids.get(c.parent_id) ?? []), c]);
    const counts = categoryProductCounts(cats, q.data?.products ?? []);
    return { roots: cats.filter((c) => !c.parent_id), kids, counts };
  }, [q.data]);
  const total = (id: string): number => counts.get(id) ?? 0;
  const subCount = [...kids.values()].reduce((a, k) => a + k.length, 0);
  const t = term.toLowerCase();
  const [edit, setEdit] = useState<Partial<CatCategory> | null>(null);
  const qc = useQueryClient(); const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const remove = (c: CatCategory) => setDeleting({ kind: 'categories', id: c.id, name: c.name, label: c.parent_id ? 'Subcategory' : 'Category', products: total(c.id), children: (q.data?.categories ?? []).filter((x) => x.parent_id === c.id).length });
  const tools = (c: CatCategory) => <><Checkbox aria-label={`Select ${c.name}`} checked={selected.has(c.id)} onCheckedChange={v=>{const next=new Set(selected);if(v===true)next.add(c.id);else next.delete(c.id);setSelected(next);}}/><Button size="icon" variant="ghost" title={`Edit ${c.name}`} aria-label={`Edit ${c.name}`} onClick={() => setEdit(c)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title={`Delete ${c.name}`} aria-label={`Delete ${c.name}`} onClick={() => remove(c)}><Trash2 className="h-4 w-4 text-destructive" /></Button></>;
  return (
    <div>
      <PageHeader title="Categories & Subcategories" subtitle="Click a main category to see its subcategories. Deleting a category never deletes products." crumbs={[{ label: 'Categories' }]} actions={<Button onClick={() => setEdit({ parent_id: null, sort_order: 0, show_on_home: false })}><Plus className="h-4 w-4" />Add category</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Main categories" value={roots.length} tone="orange" icon={<FolderTree className="h-5 w-5" />} />
        <StatCard label="Subcategories" value={subCount} tone="green" icon={<FolderTree className="h-5 w-5" />} />
        <StatCard label="Products" value={q.data?.products.length ?? 0} tone="blue" icon={<FolderTree className="h-5 w-5" />} />
      </div>
      <Panel>
        <div className="relative mb-4"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search categories" className="pl-9" /></div>
        <CatalogBulk kind="categories" items={(q.data?.categories ?? []).filter(c=>!t||c.name.toLowerCase().includes(t))} selected={selected} setSelected={setSelected}/>
        {q.isLoading ? <TableSkeleton /> : (
          <ul className="space-y-2">{roots.filter((r) => !t || r.name.toLowerCase().includes(t) || (kids.get(r.id) ?? []).some((k) => k.name.toLowerCase().includes(t))).map((r) => {
            const sub = (kids.get(r.id) ?? []).filter((k) => !t || r.name.toLowerCase().includes(t) || k.name.toLowerCase().includes(t)); const isOpen = open[r.id] || !!t;
            return (
              <li key={r.id} className="rounded-xl border">
                <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto_auto] items-center gap-1 pr-2 hover:bg-secondary/60"><Button type="button" variant="ghost" className="col-span-5 h-auto min-w-0 justify-start whitespace-normal p-3 text-left sm:col-span-1" onClick={() => setOpen((o) => ({ ...o, [r.id]: !o[r.id] }))}>
                  {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <img src={r.image_url} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg border object-cover" />
                  <div className="min-w-0 flex-1 break-words"><p className="font-semibold">{r.name}</p><p className="text-xs text-muted-foreground">/{r.slug} · {sub.length} subcategories · {total(r.id)} products</p><p className="text-xs text-muted-foreground">Top Categories: {r['top_enabled'] ? `Enabled · Order ${r['top_order'] ?? r.sort_order}` : 'Disabled'}</p></div>
                  <Tone tone="orange" className="rounded-full px-2 py-0.5 text-xs font-semibold">Main</Tone>
                </Button><Button size="icon" variant="ghost" className="col-start-2" title="Add subcategory" onClick={() => setEdit({ parent_id: r.id, sort_order: 0 })}><Plus className="h-4 w-4" /></Button>{tools(r)}</div>
                {isOpen && sub.length > 0 && (
                  <div className="grid gap-2 border-t bg-secondary/50 p-3 sm:grid-cols-2 xl:grid-cols-3">{sub.map((k) => (
                    <div key={k.id} className="flex items-center gap-3 rounded-lg border bg-card p-2">
                      <img src={k.image_url} alt="" loading="lazy" className="h-12 w-14 rounded-md object-cover" />
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{k.name}</p><p className="text-xs text-muted-foreground">{total(k.id)} products{(kids.get(k.id) ?? []).length ? ` · ${(kids.get(k.id) ?? []).length} child` : ''}</p><p className="text-xs text-muted-foreground">Top Categories: {(k['top_enabled'] ?? Boolean(k.parent_id)) ? `Enabled · Order ${k['top_order'] ?? k.sort_order}` : 'Disabled'}</p></div>
                      <Button size="icon" variant="ghost" asChild><a href={`/category/${k.slug}`} target="_blank" rel="noreferrer" title="Open in store"><ExternalLink className="h-4 w-4" /></a></Button>{tools(k)}
                    </div>))}</div>
                )}
              </li>);
          })}</ul>
        )}
      </Panel>
      <DeleteCatalogDialog target={deleting} onClose={() => setDeleting(null)} />
      {edit && <CategoryDialog value={edit} cats={q.data?.categories ?? []} onClose={() => setEdit(null)} onSaved={(item) => { upsertInCatalog(qc, 'categories', item); setEdit(null); refreshLater(qc, ['admin', 'catalog']); }} />}
    </div>
  );
}

export function CategoryDialog({ value, cats, onClose, onSaved, subcategory = false }: { value: Partial<CatCategory>; cats: CatCategory[]; onClose: () => void; onSaved: (item?: Record<string, any>) => void; subcategory?: boolean }) {
  const [f, setF] = useState<Record<string, any>>({ ...value, top_enabled: value['top_enabled'] ?? Boolean(value.parent_id) });
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveCatalogItem);
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subcategory && (!f['parent_id'] || f['parent_id'] === 'none')) { toast.error('Choose a main category.'); return; }
    setBusy(true);
    try { const res = await save({ data: { kind: 'categories', data: { ...f, parent_id: f['parent_id'] === 'none' ? null : f['parent_id'] } } }); toast.success('Category saved — the website shows it now'); onSaved(res.item); }
    catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-theme max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader><DialogTitle>{value.id ? (subcategory ? 'Edit subcategory' : 'Edit category') : (subcategory ? 'Add subcategory' : 'Add category')}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" className="sm:col-span-2"><Input required value={f['name'] ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Main category" className="sm:col-span-2"><Select value={f['parent_id'] ?? (subcategory ? '' : 'none')} onValueChange={(v) => set('parent_id', v)}><SelectTrigger><SelectValue placeholder="Choose main category" /></SelectTrigger><SelectContent>{!subcategory && <SelectItem value="none">— Main category —</SelectItem>}{cats.filter((c) => c.id !== value.id && !c.parent_id).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></Field>
          <Field label="Image" className="sm:col-span-2"><ImageUpload value={f['image_url'] ?? ''} onChange={(v) => set('image_url', v)} /></Field>
          <Field label="Page heading" className="sm:col-span-2"><Input aria-label="Page heading" placeholder={f['name'] || 'Category name'} value={f['page_heading'] ?? ''} onChange={(e) => set('page_heading', e.target.value)} /></Field>
          <Field label="Page description" className="sm:col-span-2"><Textarea aria-label="Page description" rows={3} value={f['description'] ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
          <Field label="Order" hint="Smaller numbers show first"><Input type="number" value={f['sort_order'] ?? 0} onChange={(e) => set('sort_order', e.target.value)} /></Field>
          <Field label="Link name" hint="Leave empty to make it from the name"><Input value={f['slug'] ?? ''} onChange={(e) => set('slug', e.target.value)} /></Field>
          {!subcategory && <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2"><Switch checked={!!f['show_on_home']} onCheckedChange={(v) => set('show_on_home', v)} />Show on home page</label>}
          <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2"><Switch aria-label="Show in Top Categories" checked={!!f['top_enabled']} onCheckedChange={(v) => set('top_enabled', v)} />Show in Top Categories</label>
          <Field label="Top Categories order"><Input aria-label="Top Categories order" type="number" step="1" value={f['top_order'] ?? f['sort_order'] ?? 0} onChange={(e) => set('top_order', e.target.value)} /></Field>
          <DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{subcategory ? 'Save subcategory' : 'Save category'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
