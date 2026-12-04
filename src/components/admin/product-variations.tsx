import { useMemo, useState } from 'react';
import { ChevronDown, ExternalLink, ImageIcon, Layers, Package, Plus, Settings2, Trash2, Wand2, X, Boxes } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ImageUpload } from '@/components/admin/image-upload';
import { aed } from '@/components/admin/kit';
import { type Variation, type ProductAttribute, type ProductType, variationLabel, combinations, mergeCombinations, comboKey, variationStock, MAX_VARIATIONS } from '@/lib/product-variations';
import { type GlobalAttribute, findAttribute } from '@/lib/product-attributes';

export type VariationRow = Omit<Variation, 'regular_price' | 'price' | 'stock_qty'> & { regular_price: number | string; price: number | string; stock_qty: number | string | null };
type Default = { name: string; value: string };
export type VariableForm = { product_type: ProductType; product_attributes: ProductAttribute[]; default_attributes: Default[]; variations: VariationRow[] };

const newId = () => 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const num = (v: unknown) => (v === '' || v == null ? NaN : Number(v));
const STOCK: Record<string, string> = { in: 'In stock', low: 'Low stock', out: 'Out of stock' };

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

/** WooCommerce-style variable product editor: product type, global attributes, generated combinations and per-variation settings. */
export function ProductVariations({ value, onChange, globals, mainImage }: { value: VariableForm; onChange: (patch: Partial<VariableForm>) => void; globals: GlobalAttribute[]; mainImage: string }) {
  const { product_type, product_attributes: attrs, default_attributes: defaults, variations: rows } = value;
  const [pick, setPick] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [bulk, setBulk] = useState('regular');
  const [bulkValue, setBulkValue] = useState('');
  const [customName, setCustomName] = useState('');
  const [customValues, setCustomValues] = useState('');
  const setAttrs = (next: ProductAttribute[]) => onChange({ product_attributes: next, default_attributes: defaults.filter(d => next.some(a => a.name === d.name && a.values.includes(d.value))) });
  const patchAttr = (i: number, p: Partial<ProductAttribute>) => setAttrs(attrs.map((a, j) => (j === i ? { ...a, ...p } : a)));
  const setRows = (next: VariationRow[]) => onChange({ variations: next });
  const patchRow = (id: string, p: Partial<VariationRow>) => setRows(rows.map(r => (r.id === id ? { ...r, ...p } : r)));
  const available = globals.filter(g => !attrs.some(a => a.name.toLowerCase() === g.name.toLowerCase()));
  const wanted = useMemo(() => new Set(combinations(attrs.filter(a => a.variation)).map(comboKey)), [attrs]);

  const addGlobal = () => {
    const g = globals.find(x => x.id === pick); if (!g) return;
    setAttrs([...attrs, { id: g.id, name: g.name, values: [], variation: true }]); setPick('');
  };
  const addCustom = () => {
    const name = customName.trim(); if (!name) { toast.error('Enter an attribute name, for example Size.'); return; }
    if (attrs.some(a => a.name.toLowerCase() === name.toLowerCase())) { toast.error(`"${name}" is already added.`); return; }
    const g = findAttribute(globals, name);
    const values = [...new Set(customValues.split(/[|,]/).map(v => v.trim()).filter(Boolean))];
    setAttrs([...attrs, { id: g?.id ?? '', name: g?.name ?? name, values, variation: true }]); setCustomName(''); setCustomValues('');
  };
  const toggleValue = (i: number, v: string) => { const a = attrs[i]; if (!a) return; patchAttr(i, { values: a.values.includes(v) ? a.values.filter(x => x !== v) : [...a.values, v] }); };
  const addCustomValue = (i: number, key: string) => {
    const a = attrs[i]; const text = (drafts[key] ?? '').trim(); if (!a || !text) return;
    patchAttr(i, { values: [...new Set([...a.values, ...text.split('|').map(s => s.trim()).filter(Boolean)])] }); setDrafts(d => ({ ...d, [key]: '' }));
  };
  const generate = () => {
    const used = attrs.filter(a => a.variation && a.values.length);
    if (!used.length) { toast.error('Choose at least one attribute value marked "Used for variations".'); return; }
    const combos = combinations(used);
    const result = mergeCombinations(rows, combos, (attributes): VariationRow => ({ id: newId(), sku: '', regular_price: '', price: '', stock: 'in', attributes, image_url: '', enabled: true, manage_stock: false, stock_qty: null }));
    if (result.rows.length > MAX_VARIATIONS) { toast.error(`That would make ${result.rows.length} variations; a product can have up to ${MAX_VARIATIONS}. Choose fewer values.`); return; }
    setRows(result.rows);
    if (result.added) setOpen(new Set(result.rows.slice(-result.added).map(r => r.id)));
    toast.success(result.added ? `${result.added} new variation${result.added === 1 ? '' : 's'} added — existing ones were kept.` : 'All combinations already exist.', result.unmatched ? { description: `${result.unmatched} existing variation(s) no longer match the chosen values. They were kept — delete them below if not needed.` } : undefined);
  };
  const applyBulk = () => {
    const n = Number(bulkValue);
    const needsNumber = ['regular', 'sale', 'percent', 'stockqty'].includes(bulk);
    if (needsNumber && (!bulkValue.trim() || !Number.isFinite(n) || n < 0)) { toast.error('Enter a number to apply.'); return; }
    setRows(rows.map(r => {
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
    toast.success(`Applied to ${rows.length} variation${rows.length === 1 ? '' : 's'}. Save the product to keep the changes.`);
  };
  const toggleOpen = (id: string) => setOpen(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="min-w-0 space-y-6 sm:col-span-2">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">Product type</legend>
        {([['simple', 'Simple product', 'One price, SKU and stock for the whole product.', Package], ['variable', 'Variable product', 'Options like size, colour or engine power, each with its own price, image, SKU and stock.', Layers]] as const).map(([key, title, text, Icon]) => (
          <label key={key} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-sm transition-colors ${product_type === key ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-secondary/60'}`}>
            <input type="radio" name="product_type" className="mt-1 accent-[var(--primary)]" checked={product_type === key} onChange={() => onChange({ product_type: key })} />
            <span className="min-w-0"><span className="flex items-center gap-2 font-semibold"><Icon className="h-4 w-4 text-primary" />{title}</span><span className="mt-1 block text-muted-foreground">{text}</span></span>
          </label>
        ))}
      </fieldset>
      {product_type === 'simple' && rows.length > 0 && <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">This product has {rows.length} saved variation{rows.length === 1 ? '' : 's'}. They are kept but not sold while it is a simple product — switch back to Variable product to use them again.</p>}

      {product_type === 'variable' && <>
        <div className="space-y-3 rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold"><Settings2 className="h-4 w-4 text-primary" />Attributes</p>
            <a href="/admin/attributes" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">Manage attributes<ExternalLink className="h-3.5 w-3.5" /></a>
          </div>
          {!globals.length && <p className="rounded-md bg-secondary p-3 text-sm text-muted-foreground">No global attributes yet. Add one for this product below, or create reusable ones on the Attributes &amp; Variations page.</p>}
          <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto]">
            <Input aria-label="New attribute name" placeholder="New attribute, e.g. Size" value={customName} onChange={e => setCustomName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }} />
            <Input aria-label="New attribute values" placeholder="Values, e.g. Small | Medium | Large" value={customValues} onChange={e => setCustomValues(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }} />
            <Button type="button" variant="outline" onClick={addCustom}><Plus className="h-4 w-4" />Add custom attribute</Button>
          </div>
          <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Select value={pick} onValueChange={setPick}><SelectTrigger aria-label="Choose a global attribute"><SelectValue placeholder={available.length ? 'Choose an attribute to add' : 'All attributes added'} /></SelectTrigger><SelectContent>{available.map(g => <SelectItem key={g.id} value={g.id}>{g.name} ({g.terms.length} values)</SelectItem>)}</SelectContent></Select>
            <Button type="button" variant="outline" disabled={!pick} onClick={addGlobal}><Plus className="h-4 w-4" />Add attribute</Button>
          </div>
          {attrs.map((a, i) => {
            const g = findAttribute(globals, a.name);
            const options = [...(g?.terms.map(t => t.name) ?? []), ...a.values.filter(v => !g?.terms.some(t => t.name === v))];
            const key = `${a.name}-${i}`;
            return (
              <div key={key} className="min-w-0 space-y-3 rounded-lg border bg-card p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="min-w-0"><p className="truncate font-semibold">{a.name}</p>{!g && <p className="text-xs text-muted-foreground">Saved on this product only — not in the global attribute list.</p>}</div>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove attribute ${a.name}`} onClick={() => setAttrs(attrs.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label={`${a.name} values`}>
                  {options.map(v => { const on = a.values.includes(v); const color = g?.terms.find(t => t.name === v)?.color; return (
                    <button key={v} type="button" aria-pressed={on} onClick={() => toggleValue(i, v)} className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm transition-colors ${on ? 'border-primary bg-primary/10 font-medium text-primary' : 'hover:bg-secondary'}`}>
                      {color && <span className="h-3.5 w-3.5 shrink-0 rounded-full border" style={{ background: color }} />}<span className="truncate">{v}</span>{on && <X className="h-3.5 w-3.5 shrink-0" />}
                    </button>); })}
                  {!options.length && <span className="text-sm text-muted-foreground">This attribute has no values yet.</span>}
                </div>
                {!g && <div className="flex gap-2"><Input aria-label={`Add values to ${a.name}`} placeholder="Add a value (use | for several)" value={drafts[key] ?? ''} onChange={e => setDrafts(d => ({ ...d, [key]: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomValue(i, key); } }} /><Button type="button" variant="outline" onClick={() => addCustomValue(i, key)}>Add</Button></div>}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  <Button type="button" size="sm" variant="ghost" className="h-8 px-2" onClick={() => patchAttr(i, { values: options })}>Select all</Button>
                  <Button type="button" size="sm" variant="ghost" className="h-8 px-2" onClick={() => patchAttr(i, { values: [] })}>Select none</Button>
                  <label className="flex items-center gap-2"><Checkbox checked={a.variation} onCheckedChange={c => patchAttr(i, { variation: c === true })} aria-label={`Use ${a.name} for variations`} />Used for variations</label>
                  {a.variation && a.values.length > 0 && <label className="flex min-w-0 items-center gap-2">Default
                    <Select value={defaults.find(d => d.name === a.name)?.value ?? '__none'} onValueChange={v => onChange({ default_attributes: [...defaults.filter(d => d.name !== a.name), ...(v === '__none' ? [] : [{ name: a.name, value: v }])] })}>
                      <SelectTrigger className="h-8 w-40" aria-label={`Default ${a.name}`}><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="__none">No default</SelectItem>{a.values.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                    </Select></label>}
                </div>
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="button" onClick={generate}><Wand2 className="h-4 w-4" />Generate Variations</Button>
            <span className="text-xs text-muted-foreground">Adds every missing combination; existing variations and their prices are never removed.</span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold"><Boxes className="h-4 w-4 text-primary" />Variations ({rows.length})</p>
            {rows.length > 0 && <div className="flex gap-2"><Button type="button" size="sm" variant="ghost" onClick={() => setOpen(new Set(rows.map(r => r.id)))}>Expand all</Button><Button type="button" size="sm" variant="ghost" onClick={() => setOpen(new Set())}>Collapse all</Button></div>}
          </div>
          {!rows.length && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Choose attribute values above, then press Generate Variations.</p>}
          {rows.length > 0 && (
            <div className="grid min-w-0 gap-2 rounded-lg bg-secondary/60 p-3 sm:grid-cols-[minmax(0,220px)_minmax(0,160px)_auto]">
              <Select value={bulk} onValueChange={setBulk}><SelectTrigger aria-label="Bulk action"><SelectValue /></SelectTrigger><SelectContent>
                <SelectItem value="regular">Set regular price</SelectItem><SelectItem value="sale">Set sale price</SelectItem><SelectItem value="percent">Sale = regular minus %</SelectItem><SelectItem value="clear-sale">Remove sale prices</SelectItem>
                <SelectItem value="stockqty">Set stock quantity</SelectItem><SelectItem value="in">Mark in stock</SelectItem><SelectItem value="out">Mark out of stock</SelectItem><SelectItem value="enable">Enable all</SelectItem><SelectItem value="disable">Disable all</SelectItem>
              </SelectContent></Select>
              {['regular', 'sale', 'percent', 'stockqty'].includes(bulk) ? <Input aria-label="Bulk value" type="number" min="0" step={bulk === 'stockqty' ? '1' : '0.01'} placeholder={bulk === 'percent' ? 'e.g. 5' : bulk === 'stockqty' ? 'e.g. 10' : 'AED'} value={bulkValue} onChange={e => setBulkValue(e.target.value)} /> : <span className="hidden sm:block" />}
              <Button type="button" variant="outline" onClick={applyBulk}>Apply to all</Button>
            </div>
          )}
          {rows.map((r, i) => {
            const label = variationLabel(r) || 'Variation';
            const expanded = open.has(r.id);
            const reg = num(r.regular_price), sale = num(r.price);
            const stock = variationStock({ stock: r.stock, manage_stock: r.manage_stock, stock_qty: r.stock_qty === '' || r.stock_qty == null ? null : Number(r.stock_qty) });
            const orphan = wanted.size > 0 && !wanted.has(comboKey(r.attributes));
            return (
              <div key={r.id} className={`min-w-0 rounded-lg border bg-card ${r.enabled ? '' : 'opacity-70'}`}>
                <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border bg-secondary">
                    {r.image_url || mainImage ? <img src={r.image_url || mainImage} alt="" className={`h-full w-full object-contain ${r.image_url ? '' : 'opacity-40'}`} /> : <ImageIcon className="m-3.5 h-5 w-5 text-muted-foreground" />}
                  </div>
                  <button type="button" className="min-w-0 text-left" aria-expanded={expanded} aria-controls={`variation-${r.id}`} onClick={() => toggleOpen(r.id)}>
                    <span className="flex min-w-0 items-center gap-2"><span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 text-xs font-semibold">#{i + 1}</span><span className="min-w-0 break-words text-sm font-semibold sm:truncate" title={label}>{label}</span></span>
                    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span className={Number.isFinite(reg) && reg > 0 ? 'text-foreground' : 'font-medium text-destructive'}>{Number.isFinite(reg) && reg > 0 ? (Number.isFinite(sale) && sale < reg ? <>{aed(sale)} <s>{aed(reg)}</s></> : aed(reg)) : 'No price'}</span>
                      <span>SKU {r.sku || '—'}</span><span>{STOCK[stock]}{r.manage_stock ? ` · ${r.stock_qty || 0} pcs` : ''}</span>{!r.enabled && <span className="font-medium">Disabled</span>}{orphan && <span className="font-medium text-amber-700">Not in chosen values</span>}
                    </span>
                  </button>
                  <div className="col-span-2 flex items-center justify-end gap-1 border-t pt-2 sm:col-span-1 sm:border-0 sm:pt-0">
                    <span className="mr-auto text-xs text-muted-foreground sm:hidden">{r.enabled ? 'Enabled' : 'Disabled'}</span>
                    <Switch checked={r.enabled} onCheckedChange={v => patchRow(r.id, { enabled: v })} aria-label={`Enable ${label}`} />
                    <Button type="button" size="icon" variant="ghost" aria-label={`Delete variation ${label}`} onClick={() => setRows(rows.filter(x => x.id !== r.id))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    <Button type="button" size="icon" variant="ghost" aria-label={expanded ? `Collapse ${label}` : `Edit ${label}`} onClick={() => toggleOpen(r.id)}><ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} /></Button>
                  </div>
                </div>
                {expanded && (
                  <div id={`variation-${r.id}`} className="grid min-w-0 gap-4 border-t p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="min-w-0 sm:col-span-2 lg:col-span-4"><p className="mb-2 text-xs font-medium text-muted-foreground">Variation image (the main product image is used when empty)</p><ImageUpload value={r.image_url} onChange={v => patchRow(r.id, { image_url: v })} /></div>
                    <label className="min-w-0 text-xs font-medium text-muted-foreground">Regular price (AED)<Input aria-label={`Regular price for ${label}`} type="number" min="0" step="0.01" value={r.regular_price} onChange={e => patchRow(r.id, { regular_price: e.target.value })} /></label>
                    <label className="min-w-0 text-xs font-medium text-muted-foreground">Sale price (AED, optional)<Input aria-label={`Sale price for ${label}`} type="number" min="0" step="0.01" value={r.price} onChange={e => patchRow(r.id, { price: e.target.value })} /></label>
                    <label className="min-w-0 text-xs font-medium text-muted-foreground">SKU<Input aria-label={`SKU for ${label}`} value={r.sku} onChange={e => patchRow(r.id, { sku: e.target.value })} /></label>
                    <div className="min-w-0 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Switch checked={r.manage_stock} onCheckedChange={v => patchRow(r.id, { manage_stock: v, stock_qty: v ? (r.stock_qty ?? 0) : null })} aria-label={`Track stock quantity for ${label}`} />Track stock quantity</label>
                      {r.manage_stock
                        ? <Input aria-label={`Stock quantity for ${label}`} type="number" min="0" step="1" value={r.stock_qty ?? ''} onChange={e => patchRow(r.id, { stock_qty: e.target.value })} />
                        : <Select value={r.stock} onValueChange={v => patchRow(r.id, { stock: v as VariationRow['stock'] })}><SelectTrigger aria-label={`Stock status for ${label}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="in">In stock</SelectItem><SelectItem value="low">Low stock</SelectItem><SelectItem value="out">Out of stock</SelectItem></SelectContent></Select>}
                    </div>
                    <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">Options: {label}. Leave the sale price empty to sell at the regular price. Disabled or out-of-stock variations cannot be bought.</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </>}
    </div>
  );
}
