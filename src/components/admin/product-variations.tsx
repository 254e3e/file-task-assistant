import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Boxes, Check, CheckCircle2, ChevronDown, ExternalLink, ImageIcon, Layers, Loader2, Package, Plus, Search, Star, Trash2, Wand2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ImageUpload } from '@/components/admin/image-upload';
import { aed } from '@/components/admin/kit';
import { AttributeDialog, DisplayBadge, HelpTip, Swatch, ValueComposer, uid } from '@/components/admin/attribute-tools';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { type Variation, type ProductAttribute, type ProductType, combinations, mergeCombinations, comboKey, variationStock, MAX_VARIATIONS } from '@/lib/product-variations';
import { ATTRIBUTES_SETTING, type AttributeTerm, type GlobalAttribute, findAttribute } from '@/lib/product-attributes';

export type VariationRow = Omit<Variation, 'regular_price' | 'price' | 'stock_qty'> & { regular_price: number | string; price: number | string; stock_qty: number | string | null };
type Default = { name: string; value: string };
export type VariableForm = { product_type: ProductType; product_attributes: ProductAttribute[]; default_attributes: Default[]; variations: VariationRow[] };

const newId = () => 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const num = (v: unknown) => (v === '' || v == null ? NaN : Number(v));
const STOCK: Record<string, [string, string]> = { in: ['In stock', 'bg-success/12 text-success'], low: ['Low stock', 'bg-warning/20 text-accent-foreground'], out: ['Out of stock', 'bg-destructive/12 text-destructive'] };
const PAGE = 25;
const MAX_VARIATION_ATTRS = 5;

/** Builds the product's attribute list from older variations, matching global attributes by name. */
export function attributesFromVariations(rows: { attributes: { name: string; value: string }[] }[], globals: GlobalAttribute[]): ProductAttribute[] {
  const out: ProductAttribute[] = [];
  for (const v of rows) for (const a of v.attributes) {
    let e = out.find(x => x.name === a.name);
    if (!e) out.push(e = { id: findAttribute(globals, a.name)?.id ?? '', name: a.name, values: [], variation: true });
    if (!e.values.includes(a.value)) e.values.push(a.value);
  }
  return out;
}

function StepHead({ n, title, text, done, children }: { n: number; title: string; text: string; done?: boolean; children?: React.ReactNode }) {
  return (
    <div className="mb-3 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? 'bg-success text-primary-foreground' : 'bg-primary text-primary-foreground'}`}>{done ? <Check className="h-4 w-4" /> : n}</span>
      <div className="min-w-0"><p className="font-semibold">{title}</p><p className="text-xs text-muted-foreground">{text}</p></div>
      {children && <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-1">{children}</div>}
    </div>
  );
}

/** Guided variable-product editor: product type, then select attributes, select values, generate and manage variations. */
export function ProductVariations({ value, onChange, globals: initialGlobals, mainImage, basePrice = 0, priceOnRequest = false }: { value: VariableForm; onChange: (patch: Partial<VariableForm>) => void; globals: GlobalAttribute[]; mainImage: string; basePrice?: number; priceOnRequest?: boolean }) {
  const { product_type, product_attributes: attrs, default_attributes: defaults, variations: rows } = value;
  const saveFn = useServerFn(saveCatalogItem);
  const qc = useQueryClient();
  const [localGlobals, setLocalGlobals] = useState<GlobalAttribute[] | null>(null);
  const globals = localGlobals ?? initialGlobals;
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [newAttr, setNewAttr] = useState<GlobalAttribute | null>(null);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [valueSearch, setValueSearch] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState('regular');
  const [bulkValue, setBulkValue] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  const [deleting, setDeleting] = useState<string[] | null>(null);
  const [generationPrice, setGenerationPrice] = useState(String(basePrice || ''));

  const setAttrs = (next: ProductAttribute[]) => onChange({ product_attributes: next, default_attributes: defaults.filter(d => next.some(a => a.name === d.name && a.values.includes(d.value))) });
  const patchAttr = (name: string, p: Partial<ProductAttribute>) => setAttrs(attrs.map(a => (a.name === name ? { ...a, ...p } : a)));
  const setRows = (next: VariationRow[]) => onChange({ variations: next });
  const patchRow = (id: string, p: Partial<VariationRow>) => setRows(rows.map(r => (r.id === id ? { ...r, ...p } : r)));
  const attrFor = (name: string) => attrs.find(a => a.name.toLowerCase() === name.toLowerCase());
  const legacy = attrs.filter(a => !findAttribute(globals, a.name));
  const used = attrs.filter(a => a.variation && a.values.length);
  const combos = useMemo(() => combinations(attrs.filter(a => a.variation)), [attrs]);
  const wanted = useMemo(() => new Set(combos.map(comboKey)), [combos]);
  const existingKeys = useMemo(() => new Set(rows.map(r => comboKey(r.attributes))), [rows]);
  const newCount = combos.filter(c => !existingKeys.has(comboKey(c))).length;
  const defaultKey = defaults.length ? comboKey(defaults) : '';

  /** Saves the global attribute list from inside the product editor; the product form state is untouched. */
  const saveGlobals = async (next: GlobalAttribute[], message: string) => {
    setSavingGlobal(true);
    try {
      await saveFn({ data: { kind: 'site_settings', data: { key: ATTRIBUTES_SETTING, value: { attributes: next } } } });
      setLocalGlobals(next); void qc.invalidateQueries({ queryKey: ['admin', 'catalog'] }); toast.success(message); return true;
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save the attribute.'); return false; }
    finally { setSavingGlobal(false); }
  };
  const toggleAttribute = (g: GlobalAttribute) => {
    const have = attrFor(g.name);
    if (have) { setAttrs(attrs.filter(a => a !== have)); if (rows.some(r => r.attributes.some(x => x.name.toLowerCase() === g.name.toLowerCase()))) toast.info(`${g.name} removed from the selection. Existing variations were kept.`); return; }
    if (attrs.length >= 10) { toast.error('A product can use up to 10 attributes.'); return; }
    setAttrs([...attrs, { id: g.id, name: g.name, values: [], variation: true }]);
  };
  const toggleValue = (a: ProductAttribute, v: string) => patchAttr(a.name, { values: a.values.includes(v) ? a.values.filter(x => x !== v) : [...a.values, v] });
  const addValuesToGlobal = async (g: GlobalAttribute, terms: AttributeTerm[]) => {
    const ok = await saveGlobals(globals.map(x => (x.id === g.id ? { ...x, terms: [...x.terms, ...terms] } : x)), terms.length > 1 ? `${terms.length} values added to ${g.name} and selected` : `“${terms[0]?.name}” added to ${g.name} and selected`);
    if (ok) { const a = attrFor(g.name); if (a) patchAttr(a.name, { values: [...a.values, ...terms.map(t => t.name)] }); setAddingTo(null); }
    return ok;
  };
  const createAttribute = async (g: GlobalAttribute) => {
    if (await saveGlobals([...globals, g], `“${g.name}” created and selected`)) { setNewAttr(null); if (attrs.length < 10) setAttrs([...attrs, { id: g.id, name: g.name, values: [], variation: true }]); }
  };
  const generate = () => {
    if (!used.length) { toast.error('Select at least one value in Step 2 first.'); return; }
    if (used.length > MAX_VARIATION_ATTRS) { toast.error(`Variations can combine up to ${MAX_VARIATION_ATTRS} attributes. Turn off "Use for variations" on the others.`); return; }
    const initialPrice = priceOnRequest ? 0 : Number(generationPrice);
    if (!priceOnRequest && (!generationPrice.trim() || !Number.isFinite(initialPrice) || initialPrice < 0)) { toast.error('Enter the price for the new variations.'); return; }
    const result = mergeCombinations(rows, combinations(used), (attributes): VariationRow => ({ id: newId(), sku: '', regular_price: initialPrice, price: '', stock: 'in', attributes, image_url: '', enabled: true, manage_stock: false, stock_qty: null }));
    if (result.rows.length > MAX_VARIATIONS) { toast.error(`That would make ${result.rows.length} variations; a product can have up to ${MAX_VARIATIONS}. Select fewer values.`); return; }
    setRows(result.rows); setFilter('all'); setQuery('');
    if (result.added) { const added = result.rows.slice(-result.added).map(r => r.id); setOpen(new Set(added.slice(0, 3))); setLimit(Math.max(PAGE, result.rows.length)); }
    toast.success(result.added ? `${result.added} new variation${result.added === 1 ? '' : 's'} created — now set their prices below.` : 'All combinations already exist — nothing was added.', result.unmatched ? { description: `${result.unmatched} existing variation(s) no longer match the selected values. They were kept — delete them below if not needed.` } : undefined);
  };

  const stockOf = (r: VariationRow) => variationStock({ stock: r.stock, manage_stock: r.manage_stock, stock_qty: r.stock_qty === '' || r.stock_qty == null ? null : Number(r.stock_qty) });
  const nameOf = (r: VariationRow) => r.attributes.map(a => a.value).join(' – ') || 'Variation';
  const filtered = rows.filter(r => {
    const q = query.trim().toLowerCase();
    if (q && !(`${nameOf(r)} ${r.sku}`.toLowerCase().includes(q))) return false;
    const reg = num(r.regular_price);
    if (filter === 'enabled') return r.enabled;
    if (filter === 'disabled') return !r.enabled;
    if (filter === 'noprice') return !(Number.isFinite(reg) && reg > 0);
    if (filter === 'out') return stockOf(r) === 'out';
    if (filter === 'noimage') return !r.image_url;
    if (filter === 'orphan') return wanted.size > 0 && !wanted.has(comboKey(r.attributes));
    return true;
  });
  const visible = filtered.slice(0, limit);
  const targets = picked.size ? rows.filter(r => picked.has(r.id)) : filtered;
  const allPicked = filtered.length > 0 && filtered.every(r => picked.has(r.id));
  const missingPrice = rows.filter(r => !(num(r.regular_price) > 0) && r.enabled).length;

  const applyBulk = () => {
    const n = Number(bulkValue);
    const needsNumber = ['regular', 'sale', 'percent', 'stockqty'].includes(bulk);
    if (needsNumber && (!bulkValue.trim() || !Number.isFinite(n) || n < 0)) { toast.error('Enter a number to apply.'); return; }
    if (!targets.length) { toast.error('No variations to change.'); return; }
    const ids = new Set(targets.map(r => r.id));
    setRows(rows.map(r => {
      if (!ids.has(r.id)) return r;
      if (bulk === 'regular') return { ...r, regular_price: n };
      if (bulk === 'sale') return { ...r, price: n };
      if (bulk === 'percent') { const reg = num(r.regular_price); return Number.isFinite(reg) ? { ...r, price: Math.round(reg * (100 - Math.min(n, 100))) / 100 } : r; }
      if (bulk === 'clear-sale') return { ...r, price: '' };
      if (bulk === 'enable') return { ...r, enabled: true };
      if (bulk === 'disable') return { ...r, enabled: false };
      if (bulk === 'stockqty') return { ...r, manage_stock: true, stock_qty: Math.floor(n) };
      if (bulk === 'in' || bulk === 'out') return { ...r, manage_stock: false, stock_qty: null, stock: bulk as VariationRow['stock'] };
      return r;
    }));
    toast.success(`Applied to ${ids.size} variation${ids.size === 1 ? '' : 's'}. Press Save product to keep the changes.`);
  };
  const confirmDelete = () => {
    if (!deleting) return;
    const ids = new Set(deleting);
    const lostDefault = rows.some(r => ids.has(r.id) && comboKey(r.attributes) === defaultKey);
    onChange({ variations: rows.filter(r => !ids.has(r.id)), ...(lostDefault ? { default_attributes: [] } : {}) });
    setPicked(p => { const n = new Set(p); ids.forEach(id => n.delete(id)); return n; });
    toast.success(`${ids.size} variation${ids.size === 1 ? '' : 's'} removed. Press Save product to keep the change.`);
    setDeleting(null);
  };
  const toggleOpen = (id: string) => setOpen(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const togglePick = (id: string, on: boolean) => setPicked(s => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  return (
    <div className="min-w-0 space-y-6 sm:col-span-2">
      <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">Product type</legend>
        {([['simple', 'Simple product', 'One price, one SKU and one stock level. Best for items with no options, like a single anchor.', Package, 'e.g. Stainless steel cleat'], ['variable', 'Variable product', 'Customers choose options like colour, size or engine power — each option can have its own price, image, SKU and stock.', Layers, 'e.g. Outboard engine in 50 HP / 100 HP']] as const).map(([key, title, text, Icon, example]) => { const on = product_type === key; return (
          <label key={key} className={`relative flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border-2 p-4 text-sm transition-all ${on ? 'border-primary bg-primary/[0.06] shadow-admin' : 'border-border hover:border-primary/40'}`}>
            <input type="radio" name="product_type" className="sr-only" checked={on} onChange={() => onChange({ product_type: key })} />
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${on ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}><Icon className="h-5 w-5" /></span>
            <span className="min-w-0 pr-6"><span className="block text-base font-semibold">{title}</span><span className="mt-1 block text-muted-foreground">{text}</span><span className="mt-1.5 block text-xs italic text-muted-foreground">{example}</span></span>
            <span className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border-2 ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>{on && <Check className="h-3 w-3" />}</span>
          </label>); })}
      </fieldset>
      {product_type === 'simple' && rows.length > 0 && <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">This product has {rows.length} saved variation{rows.length === 1 ? '' : 's'}. They are kept but not sold while it is a simple product — switch back to Variable product to use them again.</p>}

      {product_type === 'variable' && <>
        <section className="min-w-0 rounded-xl border bg-secondary/30 p-3 sm:p-4" aria-label="Step 1: Select attributes">
          <StepHead n={1} done={attrs.length > 0} title="Select Attributes" text="Which choices will customers make? Tap to select one or more.">
            <Button type="button" size="sm" variant="outline" onClick={() => setNewAttr({ id: uid('attr'), name: '', label: '', description: '', display: 'buttons', terms: [] })}><Plus className="h-4 w-4" />New attribute</Button>
            <a href="/admin/attributes" target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1 px-2 text-sm font-medium text-primary hover:underline">Manage<ExternalLink className="h-3.5 w-3.5" /></a>
          </StepHead>
          {!globals.length && !legacy.length ? (
            <div className="rounded-xl border border-dashed bg-card p-5 text-center text-sm"><p className="font-semibold">No attributes yet</p><p className="mt-1 text-muted-foreground">Create one now — for example Color or Engine Power. Your product details stay as they are.</p><Button type="button" className="mt-3" onClick={() => setNewAttr({ id: uid('attr'), name: '', label: '', description: '', display: 'buttons', terms: [] })}><Plus className="h-4 w-4" />Add Attribute</Button></div>
          ) : (
            <div className="space-y-3">
              <Select value="" onValueChange={id => { const g = globals.find(a => a.id === id); if(g) toggleAttribute(g); }}>
                <SelectTrigger aria-label="Add variation attribute"><SelectValue placeholder="Choose an attribute" /></SelectTrigger>
                <SelectContent>{globals.filter(g => !attrFor(g.name)).map(g => <SelectItem key={g.id} value={g.id}>{g.label || g.name} ({g.terms.length} values)</SelectItem>)}</SelectContent>
              </Select>
              <div className="flex flex-wrap gap-2">{globals.filter(g => attrFor(g.name)).map(g => <Button key={g.id} type="button" variant="outline" onClick={() => toggleAttribute(g)} aria-label={`Remove ${g.name}`}><span>{g.label || g.name}</span><X className="h-4 w-4" /></Button>)}</div>
              {legacy.map(a => (
                <div key={a.name} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border-2 border-primary bg-card p-3">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md border-2 border-primary bg-primary text-primary-foreground"><Check className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0"><span className="block truncate font-semibold">{a.name}</span><span className="text-xs text-muted-foreground">Saved on this product only</span></span>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${a.name}`} onClick={() => setAttrs(attrs.filter(x => x !== a))}><X className="h-4 w-4" /></Button>
                </div>
              ))}
            </div>
          )}
        </section>

        {attrs.length > 0 && (
          <section className="min-w-0 rounded-xl border bg-secondary/30 p-3 sm:p-4" aria-label="Step 2: Select values">
            <StepHead n={2} done={used.length > 0} title="Select Values" text="Tick only the values this product comes in. Nothing is included unless you choose it." />
            <div className="space-y-3">
              {attrs.map(a => {
                const g = findAttribute(globals, a.name);
                const terms = [...(g?.terms ?? []), ...a.values.filter(v => !g?.terms.some(t => t.name === v)).map(v => ({ id: v, name: v, color: '' }))];
                const s = (valueSearch[a.name] ?? '').trim().toLowerCase();
                const shown = s ? terms.filter(t => t.name.toLowerCase().includes(s)) : terms;
                const swatch = g?.display === 'swatch';
                return (
                  <div key={a.name} className="min-w-0 rounded-xl border bg-card p-3">
                    <div className="mb-3 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                      <p className="min-w-0 truncate font-semibold">{a.name} <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{a.values.length} of {terms.length} selected</span></p>
                      <div className="flex gap-1">
                        <Button type="button" size="sm" variant="ghost" className="h-8 px-2" onClick={() => patchAttr(a.name, { values: terms.map(t => t.name) })}>All</Button>
                        <Button type="button" size="sm" variant="ghost" className="h-8 px-2" onClick={() => patchAttr(a.name, { values: [] })}>None</Button>
                      </div>
                    </div>
                    {terms.length > 12 && <div className="relative mb-2 max-w-xs"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" /><Input aria-label={`Search ${a.name} values`} className="h-9 pl-8" placeholder="Search values" value={valueSearch[a.name] ?? ''} onChange={e => setValueSearch(v => ({ ...v, [a.name]: e.target.value }))} /></div>}
                    <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2" role="group" aria-label={`${a.name} values`}>
                      {shown.map(t => { const on = a.values.includes(t.name); return (
                        <button key={t.id} type="button" aria-pressed={on} onClick={() => toggleValue(a, t.name)} className={`flex min-h-11 min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors ${on ? 'border-primary bg-primary/[0.08] font-medium' : 'hover:border-primary/40 hover:bg-secondary'}`}>
                          <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40'}`}>{on && <Check className="h-3 w-3" />}</span>
                          {swatch && <Swatch color={t.color} className="h-4 w-4" />}<span className="truncate">{t.name}</span>
                        </button>); })}
                      {!terms.length && <span className="col-span-full text-sm text-muted-foreground">This attribute has no values yet — add some below.</span>}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                      {g && <Button type="button" size="sm" variant="outline" onClick={() => setAddingTo(addingTo === a.name ? null : a.name)}>{addingTo === a.name ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{addingTo === a.name ? 'Close' : 'Add new value'}</Button>}
                      <label className="flex items-center gap-2"><Checkbox checked={a.variation} onCheckedChange={c => patchAttr(a.name, { variation: c === true })} aria-label={`Use ${a.name} for variations`} />Use for variations<HelpTip>Turn off to show this attribute as information only, without making separate options for it.</HelpTip></label>
                    </div>
                    {g && addingTo === a.name && <div className="mt-3"><ValueComposer compact attribute={g} existing={g.terms} busy={savingGlobal} onAdd={terms => addValuesToGlobal(g, terms)} /><p className="mt-1 text-xs text-muted-foreground">New values are saved to {g.name} for every product and selected here straight away.</p></div>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {attrs.length > 0 && (
          <section className="min-w-0 rounded-xl border-2 border-primary/30 bg-primary/[0.03] p-3 sm:p-4" aria-label="Step 3: Generate variations">
            <StepHead n={3} done={used.length > 0 && newCount === 0 && rows.length > 0} title="Generate Variations" text="Check the summary, then create one variation for every combination." />
            {!priceOnRequest && <label className="mb-4 block max-w-xs space-y-2 text-sm font-medium">Price for new variations (AED)<Input aria-label="Price for new variations" type="number" min="0" step="0.01" value={generationPrice} onChange={e => setGenerationPrice(e.target.value)} /></label>}
            {used.length ? (
              <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <ul className="flex min-w-0 flex-wrap gap-2 text-sm">
                  {used.map(a => <li key={a.name} className="rounded-lg border bg-card px-3 py-1.5"><span className="font-semibold">{a.name}:</span> {a.values.length} selected value{a.values.length === 1 ? '' : 's'}</li>)}
                  <li className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground">Expected variations: {combos.length}</li>
                  {rows.length > 0 && <li className="rounded-lg border bg-card px-3 py-1.5 text-muted-foreground">{combos.length - newCount} already created · <span className="font-semibold text-foreground">{newCount} new</span></li>}
                </ul>
                <Button type="button" size="lg" className="h-11" disabled={!newCount} onClick={generate}><Wand2 className="h-4 w-4" />{newCount ? `Generate ${newCount} Variation${newCount === 1 ? '' : 's'}` : 'All variations created'}</Button>
              </div>
            ) : <p className="text-sm text-muted-foreground">Select at least one value in Step 2 to see how many variations will be created.</p>}
            <p className="mt-3 text-xs text-muted-foreground">Existing variations, their prices, images and stock are never removed or duplicated when you generate again.</p>
          </section>
        )}

        <section className="min-w-0 space-y-3" aria-label="Step 4: Manage variations">
          <StepHead n={4} done={rows.length > 0 && missingPrice === 0} title={`Manage Variations (${rows.length})`} text={rows.length ? 'Set each variation’s price, image, SKU and stock. Tap a variation to edit it.' : 'Generated variations will appear here.'}>
            {rows.length > 0 && <><Button type="button" size="sm" variant="ghost" onClick={() => setOpen(new Set(visible.map(r => r.id)))}>Expand all</Button><Button type="button" size="sm" variant="ghost" onClick={() => setOpen(new Set())}>Collapse all</Button></>}
          </StepHead>
          {missingPrice > 0 && !priceOnRequest && <p className="rounded-lg border border-warning bg-warning/10 p-3 text-sm text-foreground">{missingPrice} enabled variation{missingPrice === 1 ? ' has' : 's have'} no regular price yet. Use “Set regular price” below to fill them in one go.</p>}
          {!rows.length && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground"><Boxes className="mx-auto mb-2 h-6 w-6" />Select attributes and values above, then press Generate Variations.</p>}
          {rows.length > 0 && (
            <div className="min-w-0 space-y-2 rounded-xl border bg-secondary/50 p-3">
              <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,200px)]">
                <div className="relative min-w-0"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search variations" className="bg-card pl-9" placeholder="Search by option or SKU" value={query} onChange={e => { setQuery(e.target.value); setLimit(PAGE); }} /></div>
                <Select value={filter} onValueChange={v => { setFilter(v); setLimit(PAGE); }}><SelectTrigger aria-label="Filter variations" className="bg-card"><SelectValue /></SelectTrigger><SelectContent>
                  <SelectItem value="all">All variations</SelectItem><SelectItem value="enabled">Enabled</SelectItem><SelectItem value="disabled">Disabled</SelectItem><SelectItem value="noprice">Missing price</SelectItem><SelectItem value="out">Out of stock</SelectItem><SelectItem value="noimage">Using main image</SelectItem><SelectItem value="orphan">Not in selected values</SelectItem>
                </SelectContent></Select>
              </div>
              <div className="grid min-w-0 gap-2 border-t pt-2 sm:grid-cols-[auto_minmax(0,200px)_minmax(0,140px)_auto] sm:items-center">
                <label className="flex min-h-10 items-center gap-2 text-sm font-medium"><Checkbox checked={allPicked ? true : picked.size ? 'indeterminate' : false} onCheckedChange={c => setPicked(c === true ? new Set(filtered.map(r => r.id)) : new Set())} aria-label="Select all variations" />{picked.size ? `${picked.size} selected` : 'Select all'}</label>
                <Select value={bulk} onValueChange={setBulk}><SelectTrigger aria-label="Bulk action" className="bg-card"><SelectValue /></SelectTrigger><SelectContent>
                  <SelectItem value="regular">Set regular price</SelectItem><SelectItem value="sale">Set sale price</SelectItem><SelectItem value="percent">Sale = regular minus %</SelectItem><SelectItem value="clear-sale">Remove sale prices</SelectItem>
                  <SelectItem value="stockqty">Set stock quantity</SelectItem><SelectItem value="in">Mark in stock</SelectItem><SelectItem value="out">Mark out of stock</SelectItem><SelectItem value="enable">Enable</SelectItem><SelectItem value="disable">Disable</SelectItem>
                </SelectContent></Select>
                {['regular', 'sale', 'percent', 'stockqty'].includes(bulk) ? <Input aria-label="Bulk value" className="bg-card" type="number" min="0" step={bulk === 'stockqty' ? '1' : '0.01'} placeholder={bulk === 'percent' ? 'e.g. 5' : bulk === 'stockqty' ? 'e.g. 10' : 'AED'} value={bulkValue} onChange={e => setBulkValue(e.target.value)} /> : <span className="hidden sm:block" />}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" onClick={applyBulk}>{picked.size ? `Apply to ${picked.size}` : `Apply to ${filtered.length === rows.length ? 'all' : filtered.length}`}</Button>
                  <Button type="button" variant="outline" className="text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={!picked.size} onClick={() => setDeleting([...picked])}><Trash2 className="h-4 w-4" />Delete</Button>
                </div>
              </div>
            </div>
          )}
          {rows.length > 0 && !filtered.length && <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">No variations match. <button type="button" className="font-medium text-primary underline" onClick={() => { setQuery(''); setFilter('all'); }}>Show all</button></p>}
          {visible.map(r => {
            const i = rows.indexOf(r);
            const label = nameOf(r);
            const expanded = open.has(r.id);
            const reg = num(r.regular_price), sale = num(r.price);
            const stock = stockOf(r);
            const orphan = wanted.size > 0 && !wanted.has(comboKey(r.attributes));
            const isDefault = !!defaultKey && comboKey(r.attributes) === defaultKey;
            return (
              <div key={r.id} className={`min-w-0 overflow-hidden rounded-xl border bg-card transition-shadow ${expanded ? 'border-primary/50 shadow-admin' : ''} ${r.enabled ? '' : 'bg-secondary/40'}`}>
                <div className="grid min-w-0 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 p-3 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto]">
                  <Checkbox checked={picked.has(r.id)} onCheckedChange={c => togglePick(r.id, c === true)} aria-label={`Select ${label}`} />
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border bg-secondary">
                    {r.image_url || mainImage ? <img src={r.image_url || mainImage} alt="" loading="lazy" className={`h-full w-full object-contain ${r.image_url ? '' : 'opacity-40 grayscale'}`} /> : <ImageIcon className="m-4 h-5 w-5 text-muted-foreground" />}
                    {!r.image_url && <span className="absolute inset-x-0 bottom-0 bg-foreground/70 text-center text-[9px] font-semibold leading-4 text-background">MAIN</span>}
                  </div>
                  <button type="button" className="min-w-0 text-left" aria-expanded={expanded} aria-controls={`variation-${r.id}`} onClick={() => toggleOpen(r.id)}>
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><span className="text-xs font-semibold text-muted-foreground">Variation {i + 1}</span>{isDefault && <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 px-1.5 text-[11px] font-semibold text-primary"><Star className="h-3 w-3 fill-current" />Default</span>}{!r.enabled && <span className="rounded-full bg-muted px-1.5 text-[11px] font-semibold text-muted-foreground">Disabled</span>}{orphan && <span className="rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-800">Not in selected values</span>}</span>
                    <span className="mt-0.5 block min-w-0 break-words font-semibold sm:truncate" title={label}>{label}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className={Number.isFinite(reg) && reg > 0 ? 'font-semibold' : 'font-semibold text-destructive'}>{Number.isFinite(reg) && reg > 0 ? (Number.isFinite(sale) && sale < reg ? <>{aed(sale)} <s className="font-normal text-muted-foreground">{aed(reg)}</s></> : aed(reg)) : 'No price'}</span>
                      <span className={`rounded-full px-2 py-0.5 font-medium ${STOCK[stock]?.[1]}`}>{STOCK[stock]?.[0]}{r.manage_stock ? ` · ${r.stock_qty || 0} pcs` : ''}</span>
                      {r.sku && <span className="text-muted-foreground">SKU {r.sku}</span>}
                    </span>
                  </button>
                  <div className="col-span-3 flex items-center justify-end gap-1 border-t pt-2 sm:col-span-1 sm:border-0 sm:pt-0">
                    <label className="mr-auto flex items-center gap-2 text-xs text-muted-foreground sm:mr-1"><Switch checked={r.enabled} onCheckedChange={v => patchRow(r.id, { enabled: v })} aria-label={`Enable ${label}`} /><span className="sm:hidden">{r.enabled ? 'Enabled' : 'Disabled'}</span></label>
                    <Button type="button" size="icon" variant="ghost" aria-label={`Delete variation ${label}`} title="Delete variation" onClick={() => setDeleting([r.id])}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    <Button type="button" size="sm" variant={expanded ? 'secondary' : 'outline'} aria-label={expanded ? `Close ${label}` : `Edit ${label}`} onClick={() => toggleOpen(r.id)}>{expanded ? 'Close' : 'Edit Variation'}<ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} /></Button>
                  </div>
                </div>
                {expanded && (
                  <div id={`variation-${r.id}`} className="grid min-w-0 gap-4 border-t bg-secondary/30 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="min-w-0 sm:col-span-2 lg:col-span-4">
                      <p className="mb-2 flex items-center gap-2 text-xs font-semibold">Variation image {!r.image_url && <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground">Using main product image</span>}</p>
                      <ImageUpload product value={r.image_url} onChange={v => patchRow(r.id, { image_url: v })} allowLink={false} emptyNote={mainImage ? 'No own image — customers see the main product image. Upload one to show this option.' : 'No image yet. Upload one, or add a main product image.'} />
                    </div>
                    <label className="min-w-0 space-y-1 text-xs font-semibold">Regular price (AED)<Input aria-label={`Regular price for ${label}`} className="bg-card" type="number" min="0" step="0.01" value={r.regular_price} onChange={e => patchRow(r.id, { regular_price: e.target.value })} /></label>
                    <label className="min-w-0 space-y-1 text-xs font-semibold">Sale price (AED, optional)<Input aria-label={`Sale price for ${label}`} className="bg-card" type="number" min="0" step="0.01" value={r.price} onChange={e => patchRow(r.id, { price: e.target.value })} /></label>
                    <label className="min-w-0 space-y-1 text-xs font-semibold">SKU<Input aria-label={`SKU for ${label}`} className="bg-card" value={r.sku} onChange={e => patchRow(r.id, { sku: e.target.value })} /></label>
                    <div className="min-w-0 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-semibold"><Switch checked={r.manage_stock} onCheckedChange={v => patchRow(r.id, { manage_stock: v, stock_qty: v ? (r.stock_qty ?? 0) : null })} aria-label={`Track stock quantity for ${label}`} />Track stock quantity</label>
                      {r.manage_stock
                        ? <Input aria-label={`Stock quantity for ${label}`} className="bg-card" type="number" min="0" step="1" value={r.stock_qty ?? ''} onChange={e => patchRow(r.id, { stock_qty: e.target.value })} />
                        : <Select value={r.stock} onValueChange={v => patchRow(r.id, { stock: v as VariationRow['stock'] })}><SelectTrigger aria-label={`Stock status for ${label}`} className="bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="in">In stock</SelectItem><SelectItem value="low">Low stock</SelectItem><SelectItem value="out">Out of stock</SelectItem></SelectContent></Select>}
                    </div>
                    <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 sm:col-span-2 lg:col-span-4">
                      <label className="flex items-center gap-2 text-sm font-medium"><Switch checked={r.enabled} onCheckedChange={v => patchRow(r.id, { enabled: v })} aria-label={`Enabled ${label}`} />{r.enabled ? 'Enabled — customers can buy it' : 'Disabled — hidden from customers'}</label>
                      <Button type="button" size="sm" variant={isDefault ? 'secondary' : 'outline'} onClick={() => onChange({ default_attributes: isDefault ? [] : r.attributes.map(a => ({ ...a })) })}>{isDefault ? <><CheckCircle2 className="h-4 w-4 text-primary" />Default selection</> : <><Star className="h-4 w-4" />Set as default</>}</Button>
                      <HelpTip>The default variation is pre-selected when a customer opens the product page.</HelpTip>
                    </div>
                    <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">Leave the sale price empty to sell at the regular price. Changes are kept when you press Save product.</p>
                  </div>
                )}
              </div>
            );
          })}
          {filtered.length > visible.length && <Button type="button" variant="outline" className="w-full" onClick={() => setLimit(l => l + PAGE)}>Show {Math.min(PAGE, filtered.length - visible.length)} more ({filtered.length - visible.length} hidden)</Button>}
        </section>
      </>}

      {newAttr && <AttributeDialog value={newAttr} existing={globals} busy={savingGlobal} onClose={() => setNewAttr(null)} onSave={createAttribute} />}
      <Dialog open={!!deleting} onOpenChange={o => { if (!o) setDeleting(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete {deleting?.length === 1 ? 'this variation' : `${deleting?.length ?? 0} variations`}?</DialogTitle><DialogDescription>The selected variations will be removed from this product when you press Save product. Past orders are not affected.</DialogDescription></DialogHeader>
          <DialogFooter className="gap-2"><Button type="button" variant="outline" onClick={() => setDeleting(null)}>Cancel</Button><Button type="button" variant="destructive" onClick={confirmDelete}><Trash2 className="h-4 w-4" />Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      {savingGlobal && <span className="sr-only" role="status"><Loader2 />Saving</span>}
    </div>
  );
}
