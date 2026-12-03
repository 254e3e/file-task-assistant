import { useState } from 'react';
import { Layers, Plus, Trash2, Wand2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type Variation, variationLabel } from '@/lib/product-variations';

type Row = Omit<Variation, 'regular_price' | 'price'> & { regular_price: number | string; price: number | string };
type Attr = { name: string; values: string[] };
const newId = () => 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const attrsOf = (rows: Row[]): Attr[] => { const out: Attr[] = []; for (const v of rows) for (const a of v.attributes) { let e = out.find(x => x.name === a.name); if (!e) out.push(e = { name: a.name, values: [] }); if (!e.values.includes(a.value)) e.values.push(a.value); } return out; };
const saleFrom = (regular: number | string) => { const n = Number(regular); return Number.isFinite(n) && n > 0 ? Math.round(n * 95) / 100 : ''; };

/** Variation editor inside the product dialog; every option keeps its own regular price, sale price, SKU and stock. */
export function ProductVariations({ value, onChange }: { value: Row[]; onChange: (rows: Row[]) => void }) {
  const [enabled, setEnabled] = useState(value.length > 0);
  const [attrs, setAttrs] = useState<Attr[]>(() => { const a = attrsOf(value); return a.length ? a : [{ name: '', values: [] }]; });
  const [drafts, setDrafts] = useState<string[]>([]);
  const update = (i: number, patch: Partial<Row>) => onChange(value.map((r, j) => j === i ? { ...r, ...patch } : r));
  const setAttr = (i: number, patch: Partial<Attr>) => setAttrs(list => list.map((a, j) => j === i ? { ...a, ...patch } : a));
  const addValue = (i: number) => { const v = (drafts[i] ?? '').trim(); if (!v) return; setAttr(i, { values: [...new Set([...(attrs[i]?.values ?? []), ...v.split(',').map(s => s.trim()).filter(Boolean)])] }); setDrafts(d => { const n = [...d]; n[i] = ''; return n; }); };
  const generate = () => {
    const usable = attrs.filter(a => a.name.trim() && a.values.length).map(a => ({ name: a.name.trim(), values: a.values }));
    if (!usable.length) return;
    let combos: { name: string; value: string }[][] = [[]];
    for (const a of usable) combos = combos.flatMap(c => a.values.map(v => [...c, { name: a.name, value: v }]));
    const key = (list: { name: string; value: string }[]) => list.map(a => `${a.name}=${a.value}`).sort().join('|');
    const existing = new Map(value.map(r => [key(r.attributes), r]));
    onChange(combos.map(c => existing.get(key(c)) ?? { id: newId(), sku: '', regular_price: '', price: '', stock: 'in', attributes: c }));
  };
  const toggle = (on: boolean) => { setEnabled(on); if (!on) onChange([]); };
  return (
    <div className="min-w-0 space-y-5 sm:col-span-2">
      <label className="flex items-start gap-3 rounded-lg border p-4 text-sm"><Switch checked={enabled} onCheckedChange={toggle} aria-label="This product has variations" /><span><span className="block font-medium">This product has variations</span><span className="text-muted-foreground">Turn on for sizes, capacities, colours or models with their own prices. Turning it off removes the options when you save.</span></span></label>
      {enabled && <>
        <div className="space-y-3">
          <p className="text-sm font-medium">Attributes and options</p>
          {attrs.map((a, i) => (
            <div key={i} className="grid min-w-0 gap-3 rounded-lg border p-3 sm:grid-cols-[200px_minmax(0,1fr)_auto]">
              <Input aria-label={`Attribute ${i + 1} name`} placeholder="e.g. Capacity" value={a.name} onChange={e => setAttr(i, { name: e.target.value })} />
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap gap-2">{a.values.map(v => <span key={v} className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-sm">{v}<button type="button" aria-label={`Remove ${v}`} className="text-muted-foreground hover:text-foreground" onClick={() => setAttr(i, { values: a.values.filter(x => x !== v) })}><X className="h-3.5 w-3.5" /></button></span>)}</div>
                <div className="flex gap-2"><Input aria-label={`Add options to attribute ${i + 1}`} placeholder="Type an option, e.g. 10L — commas add several" value={drafts[i] ?? ''} onChange={e => setDrafts(d => { const n = [...d]; n[i] = e.target.value; return n; })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addValue(i); } }} /><Button type="button" variant="outline" onClick={() => addValue(i)}>Add</Button></div>
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove attribute ${i + 1}`} onClick={() => setAttrs(list => list.length > 1 ? list.filter((_, j) => j !== i) : [{ name: '', values: [] }])}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => setAttrs(l => [...l, { name: '', values: [] }])}><Plus className="h-4 w-4" />Add attribute</Button><Button type="button" onClick={generate}><Wand2 className="h-4 w-4" />Create variations from options</Button></div>
          <p className="text-xs text-muted-foreground">Creating variations keeps the prices of options that already exist and adds the missing combinations.</p>
        </div>
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm font-medium"><Layers className="h-4 w-4 text-primary" />Variations ({value.length})</p>
          {!value.length && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Add options above, then create the variations.</p>}
          {value.map((r, i) => (
            <div key={r.id} className="grid min-w-0 gap-3 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_110px_110px_130px_auto] lg:items-end">
              <div className="min-w-0"><p className="mb-1 text-xs text-muted-foreground">Option</p><p className="truncate text-sm font-medium" title={variationLabel(r)}>{variationLabel(r)}</p></div>
              <label className="min-w-0 text-xs text-muted-foreground">SKU<Input aria-label={`SKU for ${variationLabel(r)}`} value={r.sku} onChange={e => update(i, { sku: e.target.value })} /></label>
              <label className="text-xs text-muted-foreground">Regular price<Input aria-label={`Regular price for ${variationLabel(r)}`} required type="number" min="0" step="0.01" value={r.regular_price} onChange={e => update(i, { regular_price: e.target.value, ...(r.price === '' || Number(r.price) === saleFrom(r.regular_price) ? { price: saleFrom(e.target.value) } : {}) })} /></label>
              <label className="text-xs text-muted-foreground">Sale price<Input aria-label={`Sale price for ${variationLabel(r)}`} required type="number" min="0" step="0.01" value={r.price} onChange={e => update(i, { price: e.target.value })} /></label>
              <label className="text-xs text-muted-foreground">Stock<Select value={r.stock} onValueChange={v => update(i, { stock: v as Row['stock'] })}><SelectTrigger aria-label={`Stock for ${variationLabel(r)}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="in">In stock</SelectItem><SelectItem value="low">Low stock</SelectItem><SelectItem value="out">Out of stock</SelectItem></SelectContent></Select></label>
              <Button type="button" variant="ghost" size="icon" aria-label={`Delete variation ${variationLabel(r)}`} onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          {value.length > 0 && <p className="text-xs text-muted-foreground">A new regular price fills the sale price 5% lower; you can still change it.</p>}
        </div>
      </>}
    </div>
  );
}
