import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { upsertInCatalog, refreshLater } from '@/lib/admin/catalog-cache';
import { ArrowDown, ArrowUp, Check, ListChecks, Loader2, Package, Pencil, Plus, Search, SlidersHorizontal, Trash2, Wand2, X } from 'lucide-react';
import { toast } from 'sonner';
import { getCatalog } from '@/lib/admin/admin.functions';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { Empty, PageHeader, Panel, TableSkeleton } from '@/components/admin/kit';
import { SortableList } from '@/components/admin/sortable-list';
import { AttributeDialog, DisplayBadge, HelpTip, Swatch, ValueComposer, uid } from '@/components/admin/attribute-tools';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ATTRIBUTES_SETTING, attributeLabel, globalAttributes, type AttributeTerm, type GlobalAttribute } from '@/lib/product-attributes';
import { storedVariations } from '@/lib/product-variations';

export const Route = createFileRoute('/admin/attributes')({
  head: () => ({ meta: [{ title: 'Attributes & Variations | Captain Marine Admin' }, { name: 'description', content: 'Create reusable product attributes and values for variable products.' }, { property: 'og:title', content: 'Attributes & Variations | Captain Marine Admin' }, { property: 'og:description', content: 'Manage global product attributes.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: AttributesPage,
});

const STEPS = [
  { icon: SlidersHorizontal, title: 'Add Attribute', text: 'e.g. Color or Engine Power' },
  { icon: ListChecks, title: 'Add Values', text: 'e.g. Black, White or 50 HP, 100 HP' },
  { icon: Wand2, title: 'Use on a product', text: 'Variable product → select values → Generate Variations' },
];

function AttributesPage() {
  const get = useServerFn(getCatalog);
  const save = useServerFn(saveCatalogItem);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'catalog'], queryFn: () => get(), staleTime: 10000 });
  const saved = useMemo(() => globalAttributes(q.data?.settings?.[ATTRIBUTES_SETTING]), [q.data]);
  const [local, setLocal] = useState<GlobalAttribute[] | null>(null);
  const list = local ?? saved;
  const [busy, setBusy] = useState(false);
  const [term, setTerm] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<GlobalAttribute | null>(null);
  const [removing, setRemoving] = useState<GlobalAttribute | null>(null);
  const valuesRef = useRef<HTMLDivElement>(null);
  const selected = list.find(a => a.id === selectedId) ?? list[0] ?? null;

  const usage = useMemo(() => {
    const out = new Map<string, number>();
    for (const p of q.data?.products ?? []) {
      const names = new Set<string>([...(Array.isArray(p['product_attributes']) ? p['product_attributes'].map((a: any) => String(a?.name ?? '').toLowerCase()) : []), ...storedVariations(p).flatMap(v => v.attributes.map(a => a.name.toLowerCase()))]);
      for (const n of names) out.set(n, (out.get(n) ?? 0) + 1);
    }
    return out;
  }, [q.data]);

  const persist = async (next: GlobalAttribute[], message: string) => {
    const before = list; setLocal(next); setBusy(true);
    try {
      const res = await save({ data: { kind: 'site_settings', data: { key: ATTRIBUTES_SETTING, value: { attributes: next } } } });
      upsertInCatalog(qc, 'site_settings', res.item);
      setLocal(null); toast.success(message); refreshLater(qc, ['admin', 'catalog']); return true;
    } catch (e) { setLocal(before); toast.error(e instanceof Error ? e.message : 'Could not save attributes.', { description: 'Nothing was changed. Please try again.' }); return false; }
    finally { setBusy(false); }
  };
  const upsertAttribute = async (a: GlobalAttribute) => {
    const exists = list.some(x => x.id === a.id);
    const ok = await persist(exists ? list.map(x => (x.id === a.id ? a : x)) : [...list, a], exists ? `“${a.name}” updated` : `“${a.name}” created${a.terms.length ? ` with ${a.terms.length} value${a.terms.length === 1 ? '' : 's'}` : ' — now add its values'}`);
    if (ok) { setDialog(null); setSelectedId(a.id); }
  };
  const updateTerms = (a: GlobalAttribute, terms: AttributeTerm[], message: string) => persist(list.map(x => (x.id === a.id ? { ...x, terms } : x)), message);
  const needle = term.trim().toLowerCase();
  const shown = list.filter(a => !needle || a.name.toLowerCase().includes(needle) || attributeLabel(a).toLowerCase().includes(needle) || a.terms.some(t => t.name.toLowerCase().includes(needle)));
  const choose = (id: string) => { setSelectedId(id); if (window.matchMedia('(max-width: 1023px)').matches) requestAnimationFrame(() => valuesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
  const addNew = () => setDialog({ id: uid('attr'), name: '', label: '', description: '', display: 'buttons', terms: [] });

  return (
    <div className="min-w-0">
      <PageHeader title="Attributes & Variations" subtitle="Create attributes once (Color, Size, Engine Power…) and reuse them on any variable product." crumbs={[{ label: 'Products' }, { label: 'Attributes & Variations' }]}
        actions={<Button size="lg" className="h-11 px-5 text-[15px] font-semibold shadow-admin" onClick={addNew}><Plus className="h-5 w-5" />Add Attribute</Button>} />
      <ol className="mb-5 grid min-w-0 gap-2 sm:grid-cols-3" aria-label="How it works">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3 shadow-admin">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
            <span className="min-w-0"><span className="flex items-center gap-1.5 text-sm font-semibold"><s.icon className="h-4 w-4 text-primary" />{s.title}</span><span className="block text-xs text-muted-foreground">{s.text}</span></span>
          </li>
        ))}
      </ol>
      {q.isLoading ? <TableSkeleton /> : (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <Panel title={`Attributes (${list.length})`} icon={<SlidersHorizontal className="h-4 w-4 text-primary" />} action={<Button size="sm" variant="outline" onClick={addNew}><Plus className="h-4 w-4" />New</Button>} className="lg:sticky lg:top-20 lg:self-start">
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search attributes" className="h-11 pl-9 pr-9" placeholder="Search attributes or values" value={term} onChange={e => setTerm(e.target.value)} />
              {term && <button type="button" aria-label="Clear search" className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary" onClick={() => setTerm('')}><X className="h-4 w-4" /></button>}
            </div>
            {needle && <p className="mb-2 text-xs text-muted-foreground">{shown.length} of {list.length} attributes match “{term.trim()}”</p>}
            {!list.length ? (
              <div className="rounded-xl border border-dashed p-6 text-center"><p className="font-semibold">No attributes yet</p><p className="mt-1 text-sm text-muted-foreground">Start with something like Color or Engine Power.</p><Button className="mt-4" onClick={addNew}><Plus className="h-4 w-4" />Add your first attribute</Button></div>
            ) : !shown.length ? <Empty title="No attributes match" text="Try another word, or clear the search." /> : (
              <ul className="max-h-none space-y-2 lg:max-h-[calc(100svh-260px)] lg:overflow-y-auto lg:pr-1">{shown.map(a => { const on = selected?.id === a.id; const used = usage.get(a.name.toLowerCase()) ?? 0; return (
                <li key={a.id} className={`relative min-w-0 overflow-hidden rounded-xl border transition-colors ${on ? 'border-primary bg-primary/[0.06] shadow-admin' : 'bg-card hover:border-primary/40'}`}>
                  {on && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-primary" />}
                  <button type="button" className="block w-full min-w-0 p-3 pl-4 text-left" aria-current={on ? 'true' : undefined} onClick={() => choose(a.id)}>
                    <span className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><span className={`truncate font-semibold ${on ? 'text-primary' : ''}`}>{a.name}</span><DisplayBadge display={a.display} /></span>
                    {a.label && a.label !== a.name && <span className="block truncate text-xs text-muted-foreground">Customers see: {a.label}</span>}
                    <span className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{a.terms.length} value{a.terms.length === 1 ? '' : 's'}</span>
                      <span className="inline-flex items-center gap-1"><Package className="h-3 w-3" />{used} product{used === 1 ? '' : 's'}</span>
                      {a.display === 'swatch' && a.terms.length > 0 && <span className="inline-flex items-center -space-x-1">{a.terms.slice(0, 6).map(t => <Swatch key={t.id} color={t.color} className="h-4 w-4" />)}{a.terms.length > 6 && <span className="pl-2">+{a.terms.length - 6}</span>}</span>}
                    </span>
                  </button>
                  <div className="flex items-center justify-end gap-1 border-t bg-card/70 px-2 py-1.5">
                    <Button size="sm" variant="ghost" className="h-8" aria-label={`Edit ${a.name}`} title="Edit name, display name and how customers choose" onClick={() => setDialog(a)}><Pencil className="h-3.5 w-3.5" />Edit</Button>
                    <Button size="sm" variant="ghost" className="h-8 text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Delete ${a.name}`} title="Delete this attribute" onClick={() => setRemoving(a)}><Trash2 className="h-3.5 w-3.5" />Delete</Button>
                  </div>
                </li>); })}</ul>
            )}
          </Panel>
          <div ref={valuesRef} className="min-w-0 scroll-mt-24">
            {selected ? <TermsPanel key={selected.id} attribute={selected} busy={busy} used={usage.get(selected.name.toLowerCase()) ?? 0} onEdit={() => setDialog(selected)} onSave={(terms, msg) => updateTerms(selected, terms, msg)} /> : <Panel><Empty title="Choose or add an attribute" text="Its values appear here." /></Panel>}
          </div>
        </div>
      )}
      {dialog && <AttributeDialog value={dialog} existing={list} busy={busy} onClose={() => setDialog(null)} onSave={upsertAttribute} />}
      <Dialog open={!!removing} onOpenChange={o => { if (!o && !busy) setRemoving(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete “{removing?.name}”?</DialogTitle><DialogDescription>It and its {removing?.terms.length ?? 0} values are removed from the attribute list.</DialogDescription></DialogHeader>
          <p className="rounded-lg bg-secondary p-3 text-sm">{removing && (usage.get(removing.name.toLowerCase()) ?? 0) > 0 ? `${usage.get(removing.name.toLowerCase())} product(s) use it — their saved variations, prices and options stay exactly as they are.` : 'No products use it.'}</p>
          <DialogFooter className="gap-2"><Button variant="outline" disabled={busy} onClick={() => setRemoving(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={async () => { if (removing && await persist(list.filter(a => a.id !== removing.id), `“${removing.name}” deleted`)) setRemoving(null); }}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}<Trash2 className="h-4 w-4" />Delete attribute</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TermsPanel({ attribute, busy, used, onEdit, onSave }: { attribute: GlobalAttribute; busy: boolean; used: number; onEdit: () => void; onSave: (terms: AttributeTerm[], message: string) => Promise<boolean> }) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<AttributeTerm | null>(null);
  const [removing, setRemoving] = useState<AttributeTerm | null>(null);
  const terms = attribute.terms;
  const swatch = attribute.display === 'swatch';
  const saveEdit = async () => {
    if (!editing) return;
    const n = editing.name.trim();
    if (!n) { toast.error('Enter a value name.'); return; }
    if (terms.some(t => t.id !== editing.id && t.name.toLowerCase() === n.toLowerCase())) { toast.error(`"${n}" already exists.`); return; }
    if (await onSave(terms.map(t => (t.id === editing.id ? { ...editing, name: n } : t)), `“${n}” updated`)) setEditing(null);
  };
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= terms.length) return; const next = [...terms]; const [x] = next.splice(i, 1); if (x) next.splice(j, 0, x); void onSave(next, 'Order saved'); };
  const filtered = search.trim();
  const visible = filtered ? terms.filter(t => t.name.toLowerCase().includes(filtered.toLowerCase())) : terms;
  const row = (t: AttributeTerm, i: number, handle: React.ReactNode) => {
    const isEditing = editing?.id === t.id;
    return (
      <div className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border bg-card p-2 ${isEditing ? 'border-primary ring-1 ring-primary' : ''}`}>
        <div className="flex items-center gap-1">{handle}<span className="w-6 text-center text-xs font-semibold text-muted-foreground">{i + 1}</span></div>
        {isEditing ? (
          <div className="flex min-w-0 items-center gap-2">
            {swatch && <label className="relative inline-flex shrink-0 cursor-pointer"><Swatch color={editing.color} className="h-9 w-9" /><input type="color" aria-label={`Colour for ${t.name}`} value={editing.color || '#000000'} onChange={e => setEditing({ ...editing, color: e.target.value })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" /></label>}
            <Input aria-label={`Rename ${t.name}`} autoFocus value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void saveEdit(); } if (e.key === 'Escape') setEditing(null); }} />
          </div>
        ) : (
          <button type="button" className="flex min-w-0 items-center gap-2.5 rounded-md text-left" title="Click to edit" onClick={() => setEditing(t)}>{swatch && <Swatch color={t.color} className="h-7 w-7" />}<span className="min-w-0"><span className="block truncate font-medium">{t.name}</span>{swatch && <span className="block text-[11px] uppercase text-muted-foreground">{t.color || 'No colour'}</span>}</span></button>
        )}
        <div className="flex shrink-0 gap-0.5">
          {isEditing ? <>
            <Button size="sm" disabled={busy} onClick={saveEdit} className="h-9"><Check className="h-4 w-4" /><span className="hidden sm:inline">Save</span></Button>
            <Button size="icon" variant="ghost" aria-label="Cancel editing" onClick={() => setEditing(null)}><X className="h-4 w-4" /></Button>
          </> : <>
            {!filtered && <><Button size="icon" variant="ghost" className="hidden md:inline-flex" aria-label={`Move ${t.name} up`} title="Move up" disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" className="hidden md:inline-flex" aria-label={`Move ${t.name} down`} title="Move down" disabled={busy || i === terms.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button></>}
            <Button size="icon" variant="ghost" aria-label={`Edit ${t.name}`} title="Edit" onClick={() => setEditing(t)}><Pencil className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" aria-label={`Delete ${t.name}`} title="Delete" disabled={busy} onClick={() => setRemoving(t)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </>}
        </div>
      </div>
    );
  };
  return (
    <Panel>
      <div className="mb-4 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h2 className="flex min-w-0 flex-wrap items-center gap-2 text-lg font-bold"><span className="truncate">{attribute.name}</span><DisplayBadge display={attribute.display} /></h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{terms.length} value{terms.length === 1 ? '' : 's'} · used on {used} product{used === 1 ? '' : 's'}{attribute.label && attribute.label !== attribute.name ? ` · customers see “${attribute.label}”` : ''}</p>
          {attribute.description && <p className="mt-1 text-sm">{attribute.description}</p>}
        </div>
        <Button variant="outline" size="sm" onClick={onEdit}><Pencil className="h-4 w-4" />Edit</Button>
      </div>
      <div className="mb-2 flex items-center gap-1 text-sm font-semibold">Add Values<HelpTip>Type one value, or several separated by commas, then press Enter. Duplicates are skipped automatically.</HelpTip></div>
      <ValueComposer attribute={attribute} existing={terms} busy={busy} onAdd={next => onSave([...terms, ...next], next.length > 1 ? `${next.length} values added to ${attribute.name}` : `“${next[0]?.name}” added`)} />
      {swatch && terms.length > 0 && !filtered && (
        <div className="mt-4 flex flex-wrap gap-3 rounded-xl bg-secondary/70 p-3" aria-label="Colour preview">
          {terms.map(t => <button key={t.id} type="button" onClick={() => setEditing(t)} className="flex w-16 flex-col items-center gap-1 text-center" title={`Edit ${t.name}`}><Swatch color={t.color} className="h-10 w-10" /><span className="w-full truncate text-[11px]">{t.name}</span></button>)}
        </div>
      )}
      <div className="mb-3 mt-5 grid min-w-0 grid-cols-[minmax(0,1fr)] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="relative min-w-0 sm:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search values" className="pl-9" placeholder={`Search ${terms.length} values`} value={search} onChange={e => setSearch(e.target.value)} /></div>
        <p className="text-xs text-muted-foreground">{filtered ? `${visible.length} found — clear the search to reorder` : 'Drag ⠿ to reorder · click a value to edit'}</p>
      </div>
      {!terms.length ? <Empty title="No values yet" text={`Add the options customers can choose for ${attribute.name} above.`} /> : !visible.length ? <Empty title="No values match" /> : (
        <div className="space-y-2">
          {filtered ? visible.map(t => <div key={t.id}>{row(t, terms.indexOf(t), <span className="w-8" />)}</div>) : <SortableList items={terms} idOf={t => t.id} onReorder={next => void onSave(next, 'Order saved')}>{row}</SortableList>}
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">Renaming or deleting a value never changes products that already use it; their variations keep working. <Link to="/admin/products" search={{ edit: 'new' }} className="font-medium text-primary hover:underline">Create a variable product →</Link></p>
      <Dialog open={!!removing} onOpenChange={o => { if (!o && !busy) setRemoving(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete “{removing?.name}”?</DialogTitle><DialogDescription>It is removed from {attribute.name}. Products that already use it keep their saved variations.</DialogDescription></DialogHeader>
          <DialogFooter className="gap-2"><Button variant="outline" disabled={busy} onClick={() => setRemoving(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={async () => { if (removing && await onSave(terms.filter(x => x.id !== removing.id), `“${removing.name}” deleted`)) setRemoving(null); }}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}<Trash2 className="h-4 w-4" />Delete value</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
