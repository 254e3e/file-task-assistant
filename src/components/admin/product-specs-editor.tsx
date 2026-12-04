import { useState } from 'react';
import { ArrowDown, ArrowUp, ListOrdered, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SortableList } from '@/components/admin/sortable-list';
import type { SpecRow } from '@/lib/product-specs';

type Row = SpecRow & { key: string };
let seq = 0;
const keyed = (rows: SpecRow[]): Row[] => rows.map(r => ({ ...r, key: `s${++seq}` }));

/** Numbered specification rows: numbers follow the current order, so reordering renumbers them automatically. */
export function ProductSpecsEditor({ value, onChange }: { value: SpecRow[]; onChange: (rows: SpecRow[]) => void }) {
  const [rows, setRows] = useState<Row[]>(() => keyed(value));
  const commit = (next: Row[]) => { setRows(next); onChange(next.map(({ label, value }) => ({ label, value }))); };
  const patch = (i: number, p: Partial<SpecRow>) => commit(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= rows.length) return; const next = [...rows]; const [x] = next.splice(i, 1); if (x) next.splice(j, 0, x); commit(next); };
  return (
    <div className="min-w-0 space-y-3 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium"><ListOrdered className="h-4 w-4 text-primary" />Specifications ({rows.length})</p>
        <Button type="button" variant="outline" size="sm" onClick={() => commit([...rows, { label: '', value: '', key: `s${++seq}` }])}><Plus className="h-4 w-4" />Add specification</Button>
      </div>
      {!rows.length && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No specifications yet. Add rows such as Material → Stainless Steel 316.</p>}
      {rows.length > 0 && <div className="hidden grid-cols-[32px_44px_minmax(0,1fr)_minmax(0,1.4fr)_auto] gap-2 px-1 text-xs font-medium uppercase text-muted-foreground md:grid"><span /><span>No.</span><span>Specification</span><span>Value</span><span className="w-[108px]" /></div>}
      <div className="space-y-2">
        <SortableList items={rows} idOf={r => r.key} onReorder={commit}>
          {(r, i, handle) => (
            <div className="grid min-w-0 grid-cols-[32px_36px_minmax(0,1fr)] items-center gap-2 rounded-lg border bg-card p-2 md:grid-cols-[32px_44px_minmax(0,1fr)_minmax(0,1.4fr)_auto]">
              {handle}
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-label={`Specification ${i + 1}`}>{i + 1}</span>
              <Input aria-label={`Specification ${i + 1} name`} placeholder="e.g. Material" value={r.label} onChange={e => patch(i, { label: e.target.value })} />
              <Input aria-label={`Specification ${i + 1} value`} placeholder="e.g. Stainless Steel 316" value={r.value} onChange={e => patch(i, { value: e.target.value })} className="col-span-3 md:col-span-1" />
              <div className="col-span-3 flex justify-end gap-1 md:col-span-1">
                <Button type="button" size="icon" variant="ghost" aria-label={`Move specification ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label={`Move specification ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label={`Delete specification ${i + 1}`} onClick={() => commit(rows.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </div>
          )}
        </SortableList>
      </div>
      {rows.length > 0 && <p className="text-xs text-muted-foreground">Drag rows or use the arrows to reorder; numbers update automatically and the product page shows the same order.</p>}
    </div>
  );
}
