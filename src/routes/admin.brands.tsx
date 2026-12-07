import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { upsertInCatalog, refreshLater } from '@/lib/admin/catalog-cache';
import { Plus, Pencil, Loader2, Search, Trash2 } from 'lucide-react';
import { DeleteCatalogDialog, type DeleteTarget } from '@/components/admin/delete-catalog-dialog';
import { toast } from 'sonner';
import { getCatalog } from '@/lib/admin/admin.functions';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { Field, PageHeader, TableSkeleton, Empty } from '@/components/admin/kit';
import { ImageUpload } from '@/components/admin/image-upload';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { CatalogBulk } from '@/components/admin/catalog-bulk';
import { Checkbox } from '@/components/ui/checkbox';
import { brandOnHome } from '../../public/storefront-selections.js';

export const Route = createFileRoute('/admin/brands')({
  head: () => ({ meta: [{ title: 'Brands | Captain Marine Admin' }, { name: 'description', content: 'Manage Captain Marine brand names and logos.' }, { property: 'og:title', content: 'Brands | Captain Marine Admin' }, { property: 'og:description', content: 'Manage Captain Marine brand names and logos.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Brands,
});

type Brand = { id?: string; name: string; logo_url: string; sort_order: number; show_on_home?: boolean };
function Brands() {
  const get = useServerFn(getCatalog);
  const q = useQuery({ queryKey: ['admin', 'catalog'], queryFn: () => get(), staleTime: 10000 });
  const qc = useQueryClient();
  const [term, setTerm] = useState('');
  const [edit, setEdit] = useState<Brand | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const [selected,setSelected]=useState<Set<string>>(new Set());
  const brands = (q.data?.brands ?? []) as Brand[];
  const homeConfig = q.data?.settings['home_brands'] ?? {};
  return <div>
    <PageHeader title="Brands" crumbs={[{ label: 'Brands' }]} actions={<Button onClick={() => setEdit({ name: '', logo_url: '', sort_order: brands.length + 1, show_on_home: false })}><Plus className="h-4 w-4" />Add brand</Button>} />
    <div className="relative mb-6 max-w-md"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search brands" value={term} onChange={(e) => setTerm(e.target.value)} /></div>
    <CatalogBulk kind="brands" items={brands.filter(b=>b.id && b.name.toLowerCase().includes(term.toLowerCase())).map(b=>({id:String(b.id)}))} selected={selected} setSelected={setSelected}/>
    {q.isLoading ? <TableSkeleton /> : !brands.length ? <Empty title="No brands yet" /> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{brands.filter(b => b.name.toLowerCase().includes(term.toLowerCase())).sort((a, b) => a.sort_order - b.sort_order).map(b => <article key={b.id} className="rounded-lg border bg-card p-4">
      <Checkbox aria-label={`Select ${b.name}`} checked={selected.has(String(b.id))} onCheckedChange={v=>{const next=new Set(selected);if(v===true)next.add(String(b.id));else next.delete(String(b.id));setSelected(next);}}/><div className="mb-4 flex h-28 items-center justify-center bg-background">{b.logo_url ? <img src={b.logo_url} alt={b.name} className="h-full max-w-full object-contain" loading="lazy" /> : <span className="text-xl font-bold text-muted-foreground">{b.name.slice(0, 1)}</span>}</div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="min-w-0"><h2 className="truncate font-semibold">{b.name}</h2><p className="text-sm text-muted-foreground">{q.data?.products.filter(p => p.brand === b.name).length ?? 0} products</p></div><div className="flex shrink-0 gap-1"><Button size="icon" variant="outline" aria-label={`Edit ${b.name}`} title={`Edit ${b.name}`} onClick={() => setEdit({ ...b, show_on_home: brandOnHome(b, homeConfig) })}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="outline" aria-label={`Delete ${b.name}`} title={`Delete ${b.name}`} onClick={() => b.id && setDeleting({ kind: 'brands', id: b.id, name: b.name, label: 'Brand', products: q.data?.products.filter(p => p.brand === b.name).length ?? 0 })}><Trash2 className="h-4 w-4 text-destructive" /></Button></div></div>
    </article>)}</div>}
    <DeleteCatalogDialog target={deleting} onClose={() => setDeleting(null)} />
    {edit && <BrandDialog value={edit} onClose={() => setEdit(null)} onSaved={(item) => { upsertInCatalog(qc, 'brands', item); setEdit(null); refreshLater(qc, ['admin', 'catalog']); }} />}
  </div>;
}

function BrandDialog({ value, onClose, onSaved }: { value: Brand; onClose: () => void; onSaved: (item?: Record<string, any>) => void }) {
  const [f, setF] = useState(value);
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveCatalogItem);
  return <Dialog open onOpenChange={o => !o && onClose()}><DialogContent className="admin-theme max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{value.id ? 'Edit brand' : 'Add brand'}</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={async e => { e.preventDefault(); setBusy(true); try { const res = await save({ data: { kind: 'brands', data: f } }); toast.success('Brand saved'); onSaved(res.item); } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); } }}>
      <Field label="Brand name"><Input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Brand logo"><ImageUpload logo value={f.logo_url} onChange={logo_url => setF({ ...f, logo_url })} /></Field>
      <Field label="Display order"><Input type="number" value={f.sort_order} onChange={e => setF({ ...f, sort_order: Number(e.target.value) })} /></Field>
      <label className="flex items-center gap-3 text-sm font-medium"><Switch aria-label="Show on home page" checked={f.show_on_home === true} onCheckedChange={show_on_home => setF({ ...f, show_on_home })} />Show on home page</label>
      <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save brand</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}