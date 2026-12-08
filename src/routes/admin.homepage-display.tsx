import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowDown, ArrowUp, ExternalLink, FolderTree, LayoutGrid, Package, Pencil, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { getCatalog } from '@/lib/admin/admin.functions';
import { setHomeCategoryOrder, setHomepageDisplay } from '@/lib/admin/store-admin.functions';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CATALOG_KEY, refreshLater, upsertInCatalog } from '@/lib/admin/catalog-cache';
import { HOME_DISPLAY_FIELD, HOME_DISPLAY_KIND, homeDisplayLists, type HomeDisplayArea } from '@/lib/homepage-display';
import { Empty, PageHeader, Panel, StatCard, TableSkeleton } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

export const Route = createFileRoute('/admin/homepage-display')({
  head: () => ({ meta: [
    { title: 'Homepage Display | Captain Marine Admin' },
    { name: 'description', content: 'See and switch off the products and categories shown on the Captain Marine homepage.' },
    { property: 'og:title', content: 'Homepage Display | Captain Marine Admin' },
    { property: 'og:description', content: 'Products and categories shown on the homepage.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: HomepageDisplay,
});

type Item = { id: string; name: string; image_url?: string; slug?: string; sku?: string; brand?: string; parent_id?: string | null; [k: string]: any };

function HomepageDisplay() {
  const fn = useServerFn(getCatalog), save = useServerFn(setHomepageDisplay), qc = useQueryClient();
  const q = useQuery({ queryKey: [...CATALOG_KEY], queryFn: () => fn(), staleTime: 10000 });
  const lists = useMemo(() => homeDisplayLists(q.data?.categories ?? [], q.data?.products ?? []), [q.data]);
  const names = useMemo(() => new Map((q.data?.categories ?? []).map(c => [c.id, c.name])), [q.data]);
  const counts = useMemo(() => { const m = new Map<string, number>(); for (const p of q.data?.products ?? []) for (const id of new Set([p.category_id, ...((p['category_ids'] as string[] | undefined) ?? [])])) if (id) m.set(id, (m.get(id) ?? 0) + 1); return m; }, [q.data]);
  const toggle = useMutation({
    mutationFn: (v: { area: HomeDisplayArea; id: string; on: boolean }) => save({ data: v }),
    onMutate: (v) => upsertInCatalog(qc, HOME_DISPLAY_KIND[v.area], { id: v.id, [HOME_DISPLAY_FIELD[v.area]]: v.on }),
    onSuccess: (_r, v) => {
      refreshLater(qc);
      if (!v.on) toast.success('Removed from the homepage', { action: { label: 'Undo', onClick: () => toggle.mutate({ ...v, on: true }) } });
      else toast.success('Shown on the homepage again');
    },
    onError: (e, v) => { upsertInCatalog(qc, HOME_DISPLAY_KIND[v.area], { id: v.id, [HOME_DISPLAY_FIELD[v.area]]: !v.on }); toast.error(e instanceof Error ? e.message : 'Could not save the change.'); },
  });
  if (q.isLoading) return <TableSkeleton />;
  const off = (area: HomeDisplayArea, id: string) => toggle.mutate({ area, id, on: false });
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="Homepage Display" subtitle="Everything that is switched on for the homepage, in one place. Switch an item off to remove it from the homepage." crumbs={[{ label: 'Homepage Display' }]} actions={<Button asChild variant="outline"><a href="/" target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />View homepage</a></Button>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Top Categories" value={lists.top.length} icon={<LayoutGrid className="h-5 w-5" />} tone="orange" hint="Top Categories slider" />
        <StatCard label="Main Categories" value={lists.main.length} icon={<FolderTree className="h-5 w-5" />} tone="green" hint="Mother category slider under the header" />
        <StatCard label="Products" value={lists.products.length} icon={<Package className="h-5 w-5" />} tone="blue" hint="Featured product slider" />
      </div>
      <Section title="Top Categories" icon={<LayoutGrid className="h-4 w-4 text-primary" />} empty="No category is switched on for Top Categories. Turn on “Show in Top Categories” when editing a category." items={lists.top} manage={<Link to="/admin/categories" className="text-sm font-medium text-primary underline">Manage categories</Link>}
        info={(c) => `${c.parent_id ? `In ${names.get(c.parent_id) ?? 'another category'}` : 'Main category'} · ${counts.get(c.id) ?? 0} products · Order ${c['top_order'] ?? c['sort_order'] ?? 0}`}
        onOff={(id) => off('top', id)} busy={toggle.isPending ? toggle.variables?.id : undefined} label="Show in Top Categories" />
      <MainCategorySlider items={lists.main} all={q.data?.categories ?? []} counts={counts} busy={toggle.isPending ? toggle.variables?.id : undefined} onToggle={(id, on) => toggle.mutate({ area: 'main', id, on })} />
      <Section title="Products" icon={<Package className="h-4 w-4 text-primary" />} empty="No product is switched on for the homepage. Turn on “Featured on home page” when editing a product." items={lists.products} searchable manage={<Link to="/admin/products" className="text-sm font-medium text-primary underline">Manage products</Link>}
        info={(p) => `SKU ${p.sku || '—'} · ${p.brand || 'No brand'} · ${names.get(p['category_id']) ?? 'No category'}`}
        edit={(p) => <Button asChild size="icon" variant="ghost" title={`Edit ${p.name}`}><Link to="/admin/products" search={{ edit: p.id }}><Pencil className="h-4 w-4" /></Link></Button>}
        onOff={(id) => off('products', id)} busy={toggle.isPending ? toggle.variables?.id : undefined} label="Featured on home page" />
    </div>
  );
}

function Section({ title, icon, items, info, onOff, busy, label, empty, manage, edit, searchable }: { title: string; icon: React.ReactNode; items: Item[]; info: (i: Item) => string; onOff: (id: string) => void; busy: string | undefined; label: string; empty: string; manage: React.ReactNode; edit?: (i: Item) => React.ReactNode; searchable?: boolean }) {
  const [term, setTerm] = useState('');
  const t = term.trim().toLowerCase();
  const shown = t ? items.filter(i => `${i.name} ${i.sku ?? ''} ${i.brand ?? ''}`.toLowerCase().includes(t)) : items;
  return (
    <Panel title={`${title} (${items.length})`} icon={icon} action={manage}>
      {searchable && items.length > 6 && <div className="relative mb-3 max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label={`Search ${title}`} placeholder="Search by name, SKU or brand" value={term} onChange={e => setTerm(e.target.value)} className="pl-9" /></div>}
      {!items.length ? <Empty title={`No ${title.toLowerCase()} on the homepage`} text={empty} /> : (
        <ul className="grid gap-2 md:grid-cols-2" aria-label={title}>
          {shown.map(i => (
            <li key={i.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-background p-2.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">{i.image_url ? <img src={i.image_url} alt="" className="h-full w-full object-contain" loading="lazy" /> : <Package className="h-5 w-5 text-muted-foreground" />}</span>
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{i.name}</span><span className="block truncate text-xs text-muted-foreground">{info(i)}</span></span>
              <span className="flex shrink-0 items-center gap-1">{edit?.(i)}<Switch aria-label={`${label}: ${i.name}`} checked disabled={busy === i.id} onCheckedChange={(v) => { if (!v) onOff(i.id); }} /></span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Mother (main) category slider under the header: only top-level categories, in their own homepage order. */
function MainCategorySlider({ items, all, counts, busy, onToggle }: { items: Item[]; all: Item[]; counts: Map<string, number>; busy: string | undefined; onToggle: (id: string, on: boolean) => void }) {
  const order = useServerFn(setHomeCategoryOrder), qc = useQueryClient();
  const reorder = useMutation({
    mutationFn: (v: { ids: string[]; add?: string }) => order({ data: v }),
    onMutate: (v) => v.ids.forEach((id, i) => upsertInCatalog(qc, 'categories', { id, home_order: i, ...(id === v.add ? { show_on_home: true } : {}) })),
    onSuccess: (_r, v) => { refreshLater(qc); toast.success(v.add ? 'Added to the slider' : 'Slider order saved'); },
    onError: (e) => { refreshLater(qc); toast.error(e instanceof Error ? e.message : 'Could not save the order.'); },
  });
  const available = all.filter(c => !c.parent_id && c['show_on_home'] !== true && !c['_deleted']).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const move = (i: number, d: number) => { const ids = items.map(c => c.id), a = ids[i], b = ids[i + d]; if (!a || !b) return; ids[i] = b; ids[i + d] = a; reorder.mutate({ ids }); };
  const add = (id: string) => reorder.mutate({ ids: [...items.map(c => c.id), id], add: id });
  return (
    <Panel title={`Mother Category Slider (${items.length})`} icon={<FolderTree className="h-4 w-4 text-primary" />} action={<Link to="/admin/categories" className="text-sm font-medium text-primary underline">Change category images</Link>}>
      <p className="mb-3 text-sm text-muted-foreground">Round category slider under the header. Only main (parent) categories can be added; subcategories never appear here. Use the arrows to change the order. Its timing is in Slider Settings.</p>
      <div className="mb-4 grid max-w-md grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><Select value="" onValueChange={add} disabled={!available.length || reorder.isPending}><SelectTrigger aria-label="Add main category to slider"><SelectValue placeholder={available.length ? 'Add a main category…' : 'All main categories are in the slider'} /></SelectTrigger><SelectContent>{available.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select><Plus className="h-4 w-4 shrink-0 text-muted-foreground" /></div>
      {!items.length ? <Empty title="No main category in the slider" text="Add a main category above. The slider stays hidden until one is added." /> : (
        <ol className="grid gap-2 md:grid-cols-2" aria-label="Mother Category Slider">
          {items.map((c, i) => (
            <li key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-background p-2.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">{c.image_url ? <img src={c.image_url} alt="" className="h-full w-full object-contain" loading="lazy" /> : <FolderTree className="h-5 w-5 text-muted-foreground" />}</span>
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{i + 1}. {c.name}</span><span className="block truncate text-xs text-muted-foreground">/{c.slug ?? ''} · {counts.get(c.id) ?? 0} products{c.image_url ? '' : ' · no image'}</span></span>
              <span className="flex shrink-0 items-center gap-1">
                <Button size="icon" variant="ghost" title="Move up" aria-label={`Move ${c.name} up`} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" title="Move down" aria-label={`Move ${c.name} down`} disabled={i === items.length - 1 || reorder.isPending} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                <Switch aria-label={`Show on home page: ${c.name}`} checked disabled={busy === c.id} onCheckedChange={(v) => { if (!v) onToggle(c.id, false); }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
