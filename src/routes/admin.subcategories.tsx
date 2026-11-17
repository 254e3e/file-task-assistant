import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ExternalLink, FolderTree, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getCatalog, type CatCategory } from '@/lib/admin/admin.functions';
import { deleteCatalogItem } from '@/lib/admin/store-admin.functions';
import { categoryProductCounts } from '@/lib/category-counts';
import { CategoryDialog } from './admin.categories';
import { PageHeader, StatCard, TableSkeleton } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export const Route = createFileRoute('/admin/subcategories')({
  head: () => ({ meta: [
    { title: 'Subcategories | Captain Marine Admin' },
    { name: 'description', content: 'Manage Captain Marine subcategory images, main categories and product counts.' },
    { property: 'og:title', content: 'Subcategories | Captain Marine Admin' },
    { property: 'og:description', content: 'Manage Captain Marine subcategory images, main categories and product counts.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Subcategories,
});

function Subcategories() {
  const fn = useServerFn(getCatalog);
  const remove = useServerFn(deleteCatalogItem);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'catalog'], queryFn: () => fn(), staleTime: 10000 });
  const [term, setTerm] = useState('');
  const [parent, setParent] = useState('all');
  const [edit, setEdit] = useState<Partial<CatCategory> | null>(null);
  const [deleting, setDeleting] = useState<CatCategory | null>(null);
  const [busy, setBusy] = useState(false);
  const cats = q.data?.categories ?? [];
  const roots = cats.filter((c) => !c.parent_id);
  const names = new Map(cats.map((c) => [c.id, c.name]));
  const counts = useMemo(() => categoryProductCounts(q.data?.categories ?? [], q.data?.products ?? []), [q.data]);
  const subs = cats.filter((c) => c.parent_id).sort((a, b) => a.sort_order - b.sort_order);
  const visible = subs.filter((c) => (parent === 'all' || c.parent_id === parent) && (!term || `${c.name} ${c.slug} ${names.get(c.parent_id ?? '') ?? ''}`.toLowerCase().includes(term.toLowerCase())));
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'catalog'] });
  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try { await remove({ data: { kind: 'categories', id: deleting.id } }); toast.success('Subcategory deleted'); setDeleting(null); await refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Unable to delete'); }
    finally { setBusy(false); }
  }
  return <div>
    <PageHeader title="Subcategories" crumbs={[{ label: 'Subcategories' }]} actions={<Button onClick={() => setEdit({ parent_id: parent === 'all' ? null : parent, sort_order: 0, show_on_home: false })}><Plus className="h-4 w-4" />Add subcategory</Button>} />
    <div className="mb-6 grid gap-4 sm:grid-cols-3">
      <StatCard label="Main categories" value={roots.length} tone="orange" icon={<FolderTree className="h-5 w-5" />} />
      <StatCard label="Subcategories" value={subs.length} tone="green" icon={<FolderTree className="h-5 w-5" />} />
      <StatCard label="Products" value={q.data?.products.length ?? 0} tone="blue" icon={<Package className="h-5 w-5" />} />
    </div>
    <div className="mb-5 flex flex-col gap-3 sm:flex-row">
      <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search subcategories" placeholder="Search subcategories" value={term} onChange={(e) => setTerm(e.target.value)} className="pl-9" /></div>
      <Select value={parent} onValueChange={setParent}><SelectTrigger className="sm:w-64" aria-label="Filter by main category"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All main categories</SelectItem>{roots.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
    </div>
    {q.isLoading ? <TableSkeleton /> : q.error ? <p role="alert" className="text-destructive">Unable to load subcategories.</p> : visible.length === 0 ? <p className="py-12 text-center text-muted-foreground">No subcategories found.</p> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {visible.map((c) => <article key={c.id} className="overflow-hidden rounded-lg border bg-card">
        <div className="flex aspect-[4/3] items-center justify-center border-b bg-secondary/40">{c.image_url ? <img src={c.image_url} alt={c.name} loading="lazy" className="h-full w-full object-contain" /> : <FolderTree className="h-12 w-12 text-muted-foreground" />}</div>
        <div className="space-y-2 p-4"><p className="text-xs text-muted-foreground">{names.get(c.parent_id ?? '') ?? 'Unknown main category'}</p><h2 className="break-words font-semibold">{c.name}</h2><p className="text-sm font-semibold text-primary">{counts.get(c.id) ?? 0} products</p>{c.description && <p className="line-clamp-2 text-sm text-muted-foreground">{c.description}</p>}<p className="break-all text-xs text-muted-foreground">/{c.slug} · Order {c.sort_order}</p>
          <p className="text-xs text-muted-foreground">Top Categories: {(c['top_enabled'] ?? Boolean(c.parent_id)) ? `Enabled · Order ${c['top_order'] ?? c.sort_order}` : 'Disabled'}</p><div className="flex justify-end gap-1 border-t pt-2"><Button size="icon" variant="ghost" title="Open in store" asChild><a href={`/category/${c.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a></Button><Button size="icon" variant="ghost" title={`Edit ${c.name}`} onClick={() => setEdit(c)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title={`Delete ${c.name}`} onClick={() => setDeleting(c)}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>
        </div>
      </article>)}
    </div>}
    {edit && <CategoryDialog subcategory value={edit} cats={cats} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void refresh(); }} />}
    <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}><DialogContent className="admin-theme"><DialogHeader><DialogTitle>Delete subcategory?</DialogTitle></DialogHeader><p className="break-words text-sm">{deleting?.name}</p><DialogFooter><Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={confirmDelete}>Delete subcategory</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}