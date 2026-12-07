import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ExternalLink, FolderTree, LayoutGrid, Package, Pencil, Search } from 'lucide-react';
import { toast } from 'sonner';
import { getCatalog } from '@/lib/admin/admin.functions';
import { setHomepageDisplay } from '@/lib/admin/store-admin.functions';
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
        <StatCard label="Main Categories" value={lists.main.length} icon={<FolderTree className="h-5 w-5" />} tone="green" hint="Category row under the header" />
        <StatCard label="Products" value={lists.products.length} icon={<Package className="h-5 w-5" />} tone="blue" hint="Featured product slider" />
      </div>
      <Section title="Top Categories" icon={<LayoutGrid className="h-4 w-4 text-primary" />} empty="No category is switched on for Top Categories. Turn on “Show in Top Categories” when editing a category." items={lists.top} manage={<Link to="/admin/categories" className="text-sm font-medium text-primary underline">Manage categories</Link>}
        info={(c) => `${c.parent_id ? `In ${names.get(c.parent_id) ?? 'another category'}` : 'Main category'} · ${counts.get(c.id) ?? 0} products · Order ${c['top_order'] ?? c['sort_order'] ?? 0}`}
        onOff={(id) => off('top', id)} busy={toggle.isPending ? toggle.variables?.id : undefined} label="Show in Top Categories" />
      <Section title="Main Categories" icon={<FolderTree className="h-4 w-4 text-primary" />} empty="No main category is switched on. Turn on “Show on home page” when editing a main category." items={lists.main} manage={<Link to="/admin/categories" className="text-sm font-medium text-primary underline">Manage categories</Link>}
        info={(c) => `/${c.slug ?? ''} · ${counts.get(c.id) ?? 0} products · Order ${c['sort_order'] ?? 0}`}
        onOff={(id) => off('main', id)} busy={toggle.isPending ? toggle.variables?.id : undefined} label="Show on home page" />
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
