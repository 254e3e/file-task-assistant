import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { z } from 'zod';
import { Search, Download, Eye, Printer, Loader2, ShoppingBag, Phone, Mail, MapPin, StickyNote } from 'lucide-react';
import { listOrders, getOrder, updateOrderStatus, updateOrderDetails, ORDER_STATUSES } from '@/lib/admin/admin.functions';
import { PageHeader, Panel, StatusBadge, Empty, TableSkeleton, aed, fmtDate, downloadCsv } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

export const Route = createFileRoute('/admin/orders')({
  validateSearch: z.object({ status: z.string().optional(), q: z.string().optional(), open: z.string().optional() }),
  head: () => ({ meta: [{ title: 'Orders | Captain Marine Admin' }, { name: 'description', content: 'Manage and fulfil customer orders.' }, { property: 'og:title', content: 'Orders | Captain Marine Admin' }, { property: 'og:description', content: 'Manage and fulfil customer orders.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Orders,
});

const tabs = ['all', 'new', ...ORDER_STATUSES] as const;

function Orders() {
  const s = Route.useSearch(); const nav = useNavigate({ from: '/admin/orders' });
  const status = s.status ?? 'all';
  const [q, setQ] = useState(s.q ?? ''); const [term, setTerm] = useState(s.q ?? '');
  // Header searches also work when the Orders section is already mounted.
  useEffect(() => { setQ(s.q ?? ''); setTerm(s.q ?? ''); }, [s.q]);
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [page, setPage] = useState(1); const [sel, setSel] = useState<string[]>([]);
  const [bulk, setBulk] = useState('');
  useEffect(() => { setPage(1); setSel([]); }, [status, term, from, to]);
  const fn = useServerFn(listOrders); const upd = useServerFn(updateOrderStatus); const qc = useQueryClient();
  const args = { status, q: term, page, from: from ? new Date(from).toISOString() : undefined, to: to ? new Date(to + 'T23:59:59').toISOString() : undefined };
  const query = useQuery({ queryKey: ['admin', 'orders', args], queryFn: () => fn({ data: args }), placeholderData: (p) => p });
  const rows = query.data?.rows ?? [];
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / (query.data?.pageSize ?? 20)));
  const bulkM = useMutation({ mutationFn: (st: string) => upd({ data: { ids: sel, status: st as any, note: 'Bulk update' } }), onSuccess: (r) => { toast.success(`${r.updated} orders updated`); setSel([]); setBulk(''); qc.invalidateQueries({ queryKey: ['admin'] }); }, onError: (e: Error) => toast.error(e.message) });
  return (
    <div>
      <PageHeader title="Orders" subtitle="View, update and fulfil customer orders." crumbs={[{ label: 'Orders' }]} actions={
        <Button variant="outline" onClick={() => downloadCsv('orders.csv', rows.map((o: any) => ({ order: o.order_number, customer: o.customer_name, email: o.billing?.email, phone: o.billing?.phone, total: o.total, status: o.status, payment: o.payment_status, shipping: o.shipping_label, date: o.created_at })))}><Download className="h-4 w-4" />Export CSV</Button>} />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => { const n = t === 'all' ? Object.values(query.data?.byStatus ?? {}).reduce((a, b) => a + b, 0) : query.data?.byStatus?.[t]; return (
          <Button key={t} size="sm" variant={status === t ? 'default' : 'outline'} className="shrink-0 capitalize" onClick={() => nav({ search: { status: t === 'all' ? undefined : t } })}>{t === 'new' ? 'New (24h)' : t}{n ? <span className="ml-1 rounded-full bg-background/25 px-1.5 text-[11px]">{n}</span> : null}</Button>); })}
      </div>
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <form className="relative min-w-[220px] flex-1" onSubmit={(e) => { e.preventDefault(); setTerm(q); }}>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by order ID, name, phone or email" className="pl-9" />
          </form>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" aria-label="To date" />
          <Button onClick={() => setTerm(q)}><Search className="h-4 w-4" />Search</Button>
        </div>
        {sel.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-accent p-2 text-sm">
            <span className="font-semibold text-accent-foreground">{sel.length} selected</span>
            <Select value={bulk} onValueChange={setBulk}><SelectTrigger className="h-9 w-44 bg-card"><SelectValue placeholder="Change status to…" /></SelectTrigger><SelectContent>{ORDER_STATUSES.map((x) => <SelectItem key={x} value={x} className="capitalize">{x}</SelectItem>)}</SelectContent></Select>
            <Button size="sm" disabled={!bulk || bulkM.isPending} onClick={() => bulkM.mutate(bulk)}>{bulkM.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Apply</Button>
          </div>
        )}
        {query.isLoading ? <TableSkeleton /> : rows.length === 0 ? <Empty title="No orders found" text="Try another status, date range or search term." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead><tr className="border-b bg-secondary text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="w-10 p-3"><Checkbox checked={sel.length === rows.length} onCheckedChange={(v) => setSel(v ? rows.map((r: any) => r.id) : [])} aria-label="Select all" /></th>
                <th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3">Payment</th><th className="p-3">Date</th><th className="p-3 text-right">Action</th></tr></thead>
              <tbody>{rows.map((o: any) => (
                <tr key={o.id} className="border-b transition hover:bg-secondary/60">
                  <td className="p-3"><Checkbox checked={sel.includes(o.id)} onCheckedChange={(v) => setSel((p) => (v ? [...p, o.id] : p.filter((x) => x !== o.id)))} aria-label={`Select ${o.order_number}`} /></td>
                  <td className="p-3 font-semibold">{o.order_number}<p className="text-xs font-normal text-muted-foreground">{o.shipping_label}</p></td>
                  <td className="p-3">{o.customer_name}<p className="text-xs text-muted-foreground">{o.billing?.phone} · {o.billing?.email}</p></td>
                  <td className="p-3 font-semibold">{aed(o.total)}</td>
                  <td className="p-3"><StatusBadge status={o.status} /></td>
                  <td className="p-3"><StatusBadge status={o.payment_status} /></td>
                  <td className="whitespace-nowrap p-3 text-muted-foreground">{fmtDate(o.created_at)}</td>
                  <td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => nav({ search: (p) => ({ ...p, open: o.id }) })}><Eye className="h-4 w-4" />View</Button></td>
                </tr>))}</tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>{query.data?.total ?? 0} orders</span>
          <div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button></div>
        </div>
      </Panel>
      <OrderSheet id={s.open} onClose={() => nav({ search: (p) => ({ ...p, open: undefined }) })} />
    </div>
  );
}

function OrderSheet({ id, onClose }: { id?: string | undefined; onClose: () => void }) {
  const fn = useServerFn(getOrder); const upd = useServerFn(updateOrderStatus); const det = useServerFn(updateOrderDetails); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => fn({ data: { id: id! } }), enabled: !!id });
  const [status, setStatus] = useState(''); const [note, setNote] = useState(''); const [pay, setPay] = useState('unpaid'); const [notes, setNotes] = useState('');
  useEffect(() => { if (q.data) { setStatus(q.data.order.status); setPay(q.data.order.payment_status); setNotes(q.data.order.internal_notes ?? ''); setNote(''); } }, [q.data]);
  const done = (m: string) => { toast.success(m); qc.invalidateQueries({ queryKey: ['admin'] }); };
  const sM = useMutation({ mutationFn: () => upd({ data: { ids: [id!], status: status as any, note } }), onSuccess: () => done('Order status updated'), onError: (e: Error) => toast.error(e.message) });
  const dM = useMutation({ mutationFn: () => det({ data: { id: id!, payment_status: pay as any, internal_notes: notes } }), onSuccess: () => done('Order saved'), onError: (e: Error) => toast.error(e.message) });
  const o: any = q.data?.order; const b = o?.billing ?? {}; const sh = o?.shipping_address ?? b;
  return (
    <Sheet open={!!id} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="admin-theme w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader><SheetTitle className="flex items-center gap-2"><ShoppingBag className="h-5 w-5 text-primary" />{o?.order_number ?? 'Order'}</SheetTitle></SheetHeader>
        {q.isLoading || !o ? <div className="mt-6"><TableSkeleton rows={8} /></div> : (
          <div className="mt-4 space-y-5" id="print-order">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={o.status} /><StatusBadge status={o.payment_status} /><span className="text-sm text-muted-foreground">{fmtDate(o.created_at)}</span>
              <Button size="sm" variant="outline" className="ml-auto" onClick={() => printOrder(o)}><Printer className="h-4 w-4" />Print invoice</Button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-3 text-sm"><p className="mb-1 font-semibold">{o.customer_name}</p><p className="flex items-center gap-2 text-muted-foreground"><Phone className="h-3.5 w-3.5" />{b.phone}</p><p className="flex items-center gap-2 text-muted-foreground"><Mail className="h-3.5 w-3.5" />{b.email}</p></div>
              <div className="rounded-xl border p-3 text-sm"><p className="mb-1 flex items-center gap-2 font-semibold"><MapPin className="h-3.5 w-3.5" />{o.shipping_label}</p><p className="text-muted-foreground">{[sh.address, sh.apartment, sh.city, sh.state, sh.country].filter(Boolean).join(', ')}</p></div>
            </div>
            <div className="rounded-xl border">
              {(o.items ?? []).map((it: any) => <div key={it.id} className="flex items-center gap-3 border-b p-3 last:border-0"><img src={it.image} alt="" className="h-12 w-12 rounded-lg border object-contain" /><div className="flex-1 text-sm"><p className="font-medium">{it.name}</p><p className="text-muted-foreground">{it.qty} × {aed(it.price)}</p></div><p className="font-semibold">{aed(it.qty * it.price)}</p></div>)}
              <div className="space-y-1 bg-secondary p-3 text-sm">
                <Row l="Subtotal" v={aed(o.subtotal)} /><Row l="Shipping" v={o.quote_required ? 'Quotation' : aed(o.shipping_fee)} /><Row l={`VAT (${Number(o.vat_rate) * 100 || 0}%)`} v={aed(o.vat_amount)} /><Row l="Discount" v={aed(0)} />
                <div className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span>{aed(o.total)}</span></div>
                <Row l="Payment method" v={o.payment_method === 'cod' ? 'Cash on delivery' : o.payment_method} />
              </div>
            </div>
            {o.notes && <p className="rounded-xl bg-accent p-3 text-sm"><StickyNote className="mr-1 inline h-4 w-4" />Customer note: {o.notes}</p>}
            <div className="space-y-2 rounded-xl border p-3">
              <p className="text-sm font-semibold">Update status</p>
              <div className="flex flex-wrap gap-2"><Select value={status} onValueChange={setStatus}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent>{ORDER_STATUSES.map((x) => <SelectItem key={x} value={x} className="capitalize">{x}</SelectItem>)}</SelectContent></Select>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the timeline (optional)" className="min-w-[180px] flex-1" />
                <Button disabled={sM.isPending || (status === o.status && !note)} onClick={() => sM.mutate()}>{sM.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Update</Button></div>
            </div>
            <div className="space-y-2 rounded-xl border p-3">
              <p className="text-sm font-semibold">Payment & internal notes</p>
              <Select value={pay} onValueChange={setPay}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent>{['unpaid', 'paid', 'refunded'].map((x) => <SelectItem key={x} value={x} className="capitalize">{x}</SelectItem>)}</SelectContent></Select>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Private notes — customers never see these" rows={3} />
              <Button variant="outline" disabled={dM.isPending} onClick={() => dM.mutate()}>{dM.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button>
            </div>
            <div><p className="mb-2 text-sm font-semibold">Timeline</p>
              <ol className="relative space-y-3 border-l-2 border-primary/30 pl-4">{q.data!.history.map((h: any) => <li key={h.id} className="text-sm"><span className="absolute -left-[7px] mt-1 h-3 w-3 rounded-full bg-primary" /><p><StatusBadge status={h.status} /> <span className="text-muted-foreground">{fmtDate(h.created_at)}</span></p>{(h.note || h.changed_by_email) && <p className="text-xs text-muted-foreground">{h.note}{h.changed_by_email ? ` — ${h.changed_by_email}` : ''}</p>}</li>)}
                {!q.data!.history.length && <li className="text-sm text-muted-foreground">Placed {fmtDate(o.created_at)}</li>}</ol></div>
            {q.data!.customerOrders.length > 0 && <div><p className="mb-2 text-sm font-semibold">Other orders from this customer</p><ul className="space-y-1 text-sm">{q.data!.customerOrders.map((c: any) => <li key={c.id} className="flex justify-between rounded-lg bg-secondary px-3 py-2"><span>{c.order_number}</span><span>{aed(c.total)} · <StatusBadge status={c.status} /></span></li>)}</ul></div>}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
const Row = ({ l, v }: { l: string; v: string }) => <div className="flex justify-between"><span className="text-muted-foreground">{l}</span><span>{v}</span></div>;

function printOrder(o: any) {
  const b = o.billing ?? {}; const w = window.open('', '_blank', 'width=800,height=900'); if (!w) return;
  const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  w.document.write(`<html><head><title>${esc(o.order_number)}</title><style>body{font-family:system-ui;padding:32px;color:#0B1F3A}h1{color:#FF830D}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #E5E7EB;text-align:left}.r{text-align:right}</style></head><body>
  <img src="/images/captain-marine-logo.jpg" style="height:60px"><h1>Invoice ${esc(o.order_number)}</h1><p>${esc(new Date(o.created_at).toLocaleString())} · Status: ${esc(o.status)} · Payment: ${esc(o.payment_status)}</p>
  <p><b>${esc(o.customer_name)}</b><br>${esc(b.phone)}<br>${esc(b.email)}<br>${esc([b.address, b.city, b.country].filter(Boolean).join(', '))}</p>
  <table><tr><th>Product</th><th>Qty</th><th class=r>Price</th><th class=r>Total</th></tr>${(o.items ?? []).map((i: any) => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td class=r>AED ${Number(i.price).toFixed(2)}</td><td class=r>AED ${(i.qty * i.price).toFixed(2)}</td></tr>`).join('')}
  <tr><td colspan=3 class=r>Subtotal</td><td class=r>AED ${Number(o.subtotal).toFixed(2)}</td></tr><tr><td colspan=3 class=r>Shipping</td><td class=r>${o.quote_required ? 'Quotation' : 'AED ' + Number(o.shipping_fee).toFixed(2)}</td></tr><tr><td colspan=3 class=r>VAT</td><td class=r>AED ${Number(o.vat_amount).toFixed(2)}</td></tr><tr><th colspan=3 class=r>Total</th><th class=r>AED ${Number(o.total).toFixed(2)}</th></tr></table>
  <script>onload=()=>print()</script></body></html>`);
  w.document.close();
}
