import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowDown, ArrowUp, Check, Loader2, Pencil, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { getCatalog } from '@/lib/admin/admin.functions';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { Empty, Field, PageHeader, Panel, TableSkeleton } from '@/components/admin/kit';
import { SortableList } from '@/components/admin/sortable-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ATTRIBUTES_SETTING, globalAttributes, type AttributeDisplay, type AttributeTerm, type GlobalAttribute } from '@/lib/product-attributes';
import { storedVariations } from '@/lib/product-variations';

export const Route = createFileRoute('/admin/attributes')({
  head: () => ({ meta: [{ title: 'Attributes & Variations | Captain Marine Admin' }, { name: 'description', content: 'Create reusable product attributes and values for variable products.' }, { property: 'og:title', content: 'Attributes & Variations | Captain Marine Admin' }, { property: 'og:description', content: 'Manage global product attributes.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: AttributesPage,
});

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const DISPLAY: Record<AttributeDisplay, string> = { buttons: 'Buttons', dropdown: 'Dropdown list', swatch: 'Colour swatches' };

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
      await save({ data: { kind: 'site_settings', data: { key: ATTRIBUTES_SETTING, value: { attributes: next } } } });
      await qc.invalidateQueries({ queryKey: ['admin', 'catalog'] });
      setLocal(null); toast.success(message); return true;
    } catch (e) { setLocal(before); toast.error(e instanceof Error ? e.message : 'Could not save attributes.'); return false; }
    finally { setBusy(false); }
  };
  const upsertAttribute = async (a: GlobalAttribute) => {
    const exists = list.some(x => x.id === a.id);
    const ok = await persist(exists ? list.map(x => (x.id === a.id ? a : x)) : [...list, a], exists ? 'Attribute updated' : 'Attribute created');
    if (ok) { setDialog(null); setSelectedId(a.id); }
  };
  const updateTerms = (a: GlobalAttribute, terms: AttributeTerm[], message: string) => persist(list.map(x => (x.id === a.id ? { ...x, terms } : x)), message);
  const shown = list.filter(a => !term || a.name.toLowerCase().includes(term.toLowerCase()) || a.terms.some(t => t.name.toLowerCase().includes(term.toLowerCase())));

  return (
    <div>
      <PageHeader title="Attributes & Variations" subtitle="Create attributes once (Color, Size, Engine Power…) and reuse them on any variable product." crumbs={[{ label: 'Products' }, { label: 'Attributes & Variations' }]} actions={<Button onClick={() => setDialog({ id: uid('attr'), name: '', display: 'buttons', terms: [] })}><Plus className="h-4 w-4" />Add attribute</Button>} />
      {q.isLoading ? <TableSkeleton /> : (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <Panel title={`Attributes (${list.length})`} icon={<SlidersHorizontal className="h-4 w-4" />}>
            <div className="relative mb-3"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search attributes" className="pl-9" placeholder="Search attributes or values" value={term} onChange={e => setTerm(e.target.value)} /></div>
            {!list.length ? <Empty title="No attributes yet" text="Add your first attribute, for example Color or Engine Power (HP)." /> : !shown.length ? <Empty title="No attributes match" /> : (
              <ul className="space-y-1.5">{shown.map(a => { const on = selected?.id === a.id; const used = usage.get(a.name.toLowerCase()) ?? 0; return (
                <li key={a.id} className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border p-2 ${on ? 'border-primary bg-primary/5' : ''}`}>
                  <button type="button" className="min-w-0 rounded-md p-1 text-left" aria-current={on ? 'true' : undefined} onClick={() => setSelectedId(a.id)}>
                    <span className="block truncate font-semibold">{a.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{a.terms.length} values · {DISPLAY[a.display]} · {used} product{used === 1 ? '' : 's'}</span>
                  </button>
                  <div className="flex shrink-0 gap-1">
                    <Button size="icon" variant="ghost" aria-label={`Edit ${a.name}`} onClick={() => setDialog(a)}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label={`Delete ${a.name}`} onClick={() => setRemoving(a)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </li>); })}</ul>
            )}
          </Panel>
          {selected ? <TermsPanel key={selected.id} attribute={selected} busy={busy} onSave={(terms, msg) => updateTerms(selected, terms, msg)} /> : <Panel><Empty title="Choose or add an attribute" text="Its values appear here." /></Panel>}
        </div>
      )}
      {dialog && <AttributeDialog value={dialog} existing={list} busy={busy} onClose={() => setDialog(null)} onSave={upsertAttribute} />}
      <Dialog open={!!removing} onOpenChange={o => { if (!o && !busy) setRemoving(null); }}>
        <DialogContent><DialogHeader><DialogTitle>Delete “{removing?.name}”?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">It is removed from the attribute list. {removing && (usage.get(removing.name.toLowerCase()) ?? 0) > 0 ? `${usage.get(removing.name.toLowerCase())} product(s) use it — their saved variations, prices and options stay unchanged.` : 'No products use it.'}</p>
          <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setRemoving(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={async () => { if (removing && await persist(list.filter(a => a.id !== removing.id), 'Attribute deleted')) setRemoving(null); }}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Delete attribute</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AttributeDialog({ value, existing, busy, onClose, onSave }: { value: GlobalAttribute; existing: GlobalAttribute[]; busy: boolean; onClose: () => void; onSave: (a: GlobalAttribute) => void }) {
  const [name, setName] = useState(value.name);
  const [display, setDisplay] = useState<AttributeDisplay>(value.display);
  const isNew = !existing.some(a => a.id === value.id);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) { toast.error('Enter an attribute name.'); return; }
    if (existing.some(a => a.id !== value.id && a.name.toLowerCase() === clean.toLowerCase())) { toast.error(`An attribute named "${clean}" already exists.`); return; }
    onSave({ ...value, name: clean, display });
  };
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent aria-describedby={undefined}><DialogHeader><DialogTitle>{isNew ? 'Add attribute' : 'Edit attribute'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Attribute name" hint="e.g. Color, Size, Engine Power (HP), Fuel Type"><Input aria-label="Attribute name" autoFocus value={name} maxLength={80} onChange={e => setName(e.target.value)} /></Field>
          <Field label="How customers choose it"><Select value={display} onValueChange={v => setDisplay(v as AttributeDisplay)}><SelectTrigger aria-label="Display type"><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(DISPLAY) as AttributeDisplay[]).map(k => <SelectItem key={k} value={k}>{DISPLAY[k]}</SelectItem>)}</SelectContent></Select></Field>
          {!isNew && value.name !== name.trim() && name.trim() && <p className="rounded-md bg-secondary p-3 text-xs text-muted-foreground">Products already using “{value.name}” keep their saved options under the old name until you edit them.</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{isNew ? 'Create attribute' : 'Save attribute'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TermsPanel({ attribute, busy, onSave }: { attribute: GlobalAttribute; busy: boolean; onSave: (terms: AttributeTerm[], message: string) => Promise<boolean> }) {
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [color, setColor] = useState('#1e3a8a');
  const [editing, setEditing] = useState<AttributeTerm | null>(null);
  const terms = attribute.terms;
  const swatch = attribute.display === 'swatch';
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const names = name.split('|').map(s => s.trim()).filter(Boolean);
    if (!names.length) return;
    const dup = names.find(n => terms.some(t => t.name.toLowerCase() === n.toLowerCase()));
    if (dup) { toast.error(`"${dup}" already exists in ${attribute.name}.`); return; }
    if (await onSave([...terms, ...names.map(n => ({ id: uid('term'), name: n, color: swatch ? color : '' }))], names.length > 1 ? `${names.length} values added` : 'Value added')) setName('');
  };
  const saveEdit = async () => {
    if (!editing) return;
    const n = editing.name.trim();
    if (!n) { toast.error('Enter a value name.'); return; }
    if (terms.some(t => t.id !== editing.id && t.name.toLowerCase() === n.toLowerCase())) { toast.error(`"${n}" already exists.`); return; }
    if (await onSave(terms.map(t => (t.id === editing.id ? { ...editing, name: n } : t)), 'Value updated')) setEditing(null);
  };
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= terms.length) return; const next = [...terms]; const [x] = next.splice(i, 1); if (x) next.splice(j, 0, x); void onSave(next, 'Values reordered'); };
  const filtered = search.trim();
  const visible = filtered ? terms.filter(t => t.name.toLowerCase().includes(filtered.toLowerCase())) : terms;
  return (
    <Panel title={`${attribute.name} — values (${terms.length})`}>
      <form onSubmit={add} className="mb-4 grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <Input aria-label={`New ${attribute.name} value`} placeholder={`Add a value, e.g. ${swatch ? 'Navy Blue' : '100 HP'} (use | to add several)`} value={name} onChange={e => setName(e.target.value)} />
        {swatch ? <label className="flex items-center gap-2 text-sm"><span className="sr-only">Swatch colour</span><input type="color" aria-label="Swatch colour" value={color} onChange={e => setColor(e.target.value)} className="h-10 w-12 cursor-pointer rounded-md border bg-card p-1" /></label> : <span className="hidden sm:block" />}
        <Button disabled={busy || !name.trim()}><Plus className="h-4 w-4" />Add value</Button>
      </form>
      <div className="relative mb-3 max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search values" className="pl-9" placeholder="Search values" value={search} onChange={e => setSearch(e.target.value)} /></div>
      {!terms.length ? <Empty title="No values yet" text={`Add the options customers can choose for ${attribute.name}.`} /> : !visible.length ? <Empty title="No values match" /> : (
        <div className="space-y-2">
          {filtered && <p className="text-xs text-muted-foreground">Clear the search to drag values into a new order.</p>}
          {(() => {
            const row = (t: AttributeTerm, i: number, handle: React.ReactNode) => {
              const isEditing = editing?.id === t.id;
              return (
                <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border bg-card p-2">
                  <div className="flex items-center gap-1">{handle}<span className="w-6 text-center text-xs font-semibold text-muted-foreground">{i + 1}</span></div>
                  {isEditing ? (
                    <div className="flex min-w-0 items-center gap-2">
                      {swatch && <input type="color" aria-label={`Colour for ${t.name}`} value={editing.color || '#000000'} onChange={e => setEditing({ ...editing, color: e.target.value })} className="h-9 w-10 shrink-0 cursor-pointer rounded-md border bg-card p-1" />}
                      <Input aria-label={`Rename ${t.name}`} autoFocus value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void saveEdit(); } if (e.key === 'Escape') setEditing(null); }} />
                    </div>
                  ) : (
                    <span className="flex min-w-0 items-center gap-2">{swatch && <span className="h-6 w-6 shrink-0 rounded-full border" style={{ background: t.color || '#e2e8f0' }} />}<span className="truncate font-medium">{t.name}</span></span>
                  )}
                  <div className="flex shrink-0 gap-0.5">
                    {isEditing ? <>
                      <Button size="icon" variant="ghost" aria-label="Save value" disabled={busy} onClick={saveEdit}><Check className="h-4 w-4 text-primary" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Cancel editing" onClick={() => setEditing(null)}><X className="h-4 w-4" /></Button>
                    </> : <>
                      {!filtered && <><Button size="icon" variant="ghost" className="hidden sm:inline-flex" aria-label={`Move ${t.name} up`} disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="hidden sm:inline-flex" aria-label={`Move ${t.name} down`} disabled={busy || i === terms.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button></>}
                      <Button size="icon" variant="ghost" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label={`Delete ${t.name}`} disabled={busy} onClick={() => { if (window.confirm(`Delete "${t.name}" from ${attribute.name}? Products that already use it keep their saved variations.`)) void onSave(terms.filter(x => x.id !== t.id), 'Value deleted'); }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </>}
                  </div>
                </div>
              );
            };
            return filtered ? visible.map(t => <div key={t.id}>{row(t, terms.indexOf(t), <span className="w-8" />)}</div>) : <SortableList items={terms} idOf={t => t.id} onReorder={next => void onSave(next, 'Values reordered')}>{row}</SortableList>;
          })()}
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">Renaming or deleting a value never changes products that already use it; their variations keep working.</p>
    </Panel>
  );
}
