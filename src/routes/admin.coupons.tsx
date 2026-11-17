import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteCoupon, listCoupons, saveCoupon } from '@/lib/admin/store-admin.functions';
import { Empty, Field, PageHeader, Panel, TableSkeleton, Tone, aed, fmtDate } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export const Route = createFileRoute('/admin/coupons')({
  head: () => ({ meta: [{ title: 'Coupons | Captain Marine Admin' }, { name: 'description', content: 'Discount coupon codes for checkout.' }, { property: 'og:title', content: 'Coupons | Captain Marine Admin' }, { property: 'og:description', content: 'Discount coupon codes for checkout.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Coupons,
});

function Coupons() {
  const fn = useServerFn(listCoupons); const del = useServerFn(deleteCoupon); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'coupons'], queryFn: () => fn() });
  const [edit, setEdit] = useState<any | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'coupons'] });
  const status = (c: any) => !c.active ? ['Off', 'slate'] : c.expires_at && new Date(c.expires_at) < new Date() ? ['Expired', 'red'] : c.max_uses != null && c.used_count >= c.max_uses ? ['Used up', 'yellow'] : ['Active', 'green'];
  return (
    <div>
      <PageHeader title="Coupons" subtitle="Customers type these codes at checkout to get a discount." crumbs={[{ label: 'Coupons' }]} actions={<Button onClick={() => setEdit({ kind: 'percent', active: true, min_order: 0 })}><Plus className="h-4 w-4" />New coupon</Button>} />
      <Panel>
        {q.isLoading ? <TableSkeleton /> : !q.data?.rows.length ? <Empty title="No coupons yet" text="Create your first discount code." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b bg-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3">Code</th><th className="p-3">Discount</th><th className="p-3">Min. order</th><th className="p-3">Used</th><th className="p-3">Expires</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead>
            <tbody>{q.data.rows.map((c: any) => { const [l, t] = status(c); return (
              <tr key={c.id} className="border-b">
                <td className="p-3 font-mono font-bold">{c.code}</td>
                <td className="p-3">{c.kind === 'percent' ? `${c.value}%` : aed(c.value)}</td>
                <td className="p-3">{Number(c.min_order) ? aed(c.min_order) : '—'}</td>
                <td className="p-3">{c.used_count}{c.max_uses != null ? ` / ${c.max_uses}` : ''}</td>
                <td className="p-3 text-muted-foreground">{c.expires_at ? fmtDate(c.expires_at) : 'Never'}</td>
                <td className="p-3"><Tone tone={t!} className="rounded-full px-2 py-0.5 text-xs font-semibold">{l}</Tone></td>
                <td className="p-3 text-right"><Button size="icon" variant="ghost" onClick={() => setEdit(c)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" onClick={async () => { if (confirm(`Delete ${c.code}?`)) { await del({ data: { id: c.id } }); refresh(); } }}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>
              </tr>); })}</tbody></table></div>
        )}
      </Panel>
      {edit && <CouponDialog value={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refresh(); }} />}
    </div>
  );
}

const toLocal = (s?: string | null) => (s ? new Date(s).toISOString().slice(0, 16) : '');
function CouponDialog({ value, onClose, onSaved }: { value: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<any>({ ...value, starts_at: toLocal(value.starts_at), expires_at: toLocal(value.expires_at) });
  const [busy, setBusy] = useState(false); const save = useServerFn(saveCoupon);
  const set = (k: string, v: unknown) => setF((x: any) => ({ ...x, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      await save({ data: { id: f.id, code: f.code ?? '', kind: f.kind, value: Number(f.value), min_order: Number(f.min_order || 0), starts_at: f.starts_at ? new Date(f.starts_at).toISOString() : null, expires_at: f.expires_at ? new Date(f.expires_at).toISOString() : null, max_uses: f.max_uses ? Number(f.max_uses) : null, active: !!f.active } });
      toast.success('Coupon saved'); onSaved();
    } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-theme max-w-lg">
        <DialogHeader><DialogTitle>{value.id ? 'Edit coupon' : 'New coupon'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" hint="Letters, numbers, - and _" className="sm:col-span-2"><Input required value={f.code ?? ''} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="SUMMER10" /></Field>
          <Field label="Type"><Select value={f.kind} onValueChange={(v) => set('kind', v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="percent">Percent (%)</SelectItem><SelectItem value="fixed">Fixed amount (AED)</SelectItem></SelectContent></Select></Field>
          <Field label="Discount"><Input required type="number" min="0.01" step="0.01" value={f.value ?? ''} onChange={(e) => set('value', e.target.value)} /></Field>
          <Field label="Minimum order (AED)"><Input type="number" min="0" value={f.min_order ?? 0} onChange={(e) => set('min_order', e.target.value)} /></Field>
          <Field label="Usage limit" hint="Empty = unlimited"><Input type="number" min="1" value={f.max_uses ?? ''} onChange={(e) => set('max_uses', e.target.value)} /></Field>
          <Field label="Starts"><Input type="datetime-local" value={f.starts_at} onChange={(e) => set('starts_at', e.target.value)} /></Field>
          <Field label="Expires"><Input type="datetime-local" value={f.expires_at} onChange={(e) => set('expires_at', e.target.value)} /></Field>
          <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2"><Switch checked={!!f.active} onCheckedChange={(v) => set('active', v)} />Coupon is on</label>
          <DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
