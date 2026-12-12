import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { z } from 'zod';
import { Search, Download, Eye, Printer, Loader2, ShoppingBag, Phone, Mail, MapPin, StickyNote, FileText, Pencil, Trash2 } from 'lucide-react';
import { listOrders, getOrder, updateOrderStatus, deleteOrders, updateOrderDetails, ORDER_STATUSES } from '@/lib/admin/admin.functions';
import { PageHeader, Panel, StatusBadge, Empty, TableSkeleton, aed, fmtDate, downloadCsv } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { InvoicePreview, InvoiceEditor, printInvoice, useSendInvoice } from '@/components/admin/invoice-tools';
import { getInvoice } from '@/lib/admin/invoice.functions';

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
  const del = useServerFn(deleteOrders);
  const delM = useMutation({ mutationFn: (ids: string[]) => del({ data: { ids, confirm: 'DELETE' } }), onSuccess: (r) => { toast.success(`${r.deleted} order${r.deleted === 1 ? '' : 's'} deleted`); setSel([]); qc.invalidateQueries({ queryKey: ['admin'] }); }, onError: (e: Error) => toast.error(e.message) });
  const askDelete = (ids: string[]) => { if (ids.length && window.confirm(`Delete ${ids.length} order${ids.length === 1 ? '' : 's'} permanently? They will also disappear from Overview and Reports. This cannot be undone.`)) delM.mutate(ids); };
  const args = { status, q: term, page, from: from ? new Date(from).toISOString() : undefined, to: to ? new Date(to + 'T23:59:59').toISOString() : undefined };
  const query = useQuery({ queryKey: ['admin', 'orders', args], queryFn: () => fn({ data: args }), placeholderData: (p) => p, refetchInterval: 15000 });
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
            <Button size="sm" variant="destructive" disabled={delM.isPending} onClick={() => askDelete(sel)}>{delM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}Delete</Button>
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
                  <td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => nav({ search: (p) => ({ ...p, open: o.id }) })}><Eye className="h-4 w-4" />View</Button> <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Delete ${o.order_number}`} disabled={delM.isPending} onClick={() => askDelete([o.id])}><Trash2 className="h-4 w-4" /></Button></td>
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

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'] as const;

function OrderSheet({ id, onClose }: { id?: string | undefined; onClose: () => void }) {
  const fn = useServerFn(getOrder); const upd = useServerFn(updateOrderStatus); const det = useServerFn(updateOrderDetails); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => fn({ data: { id: id! } }), enabled: !!id });
  const [status, setStatus] = useState(''); const [note, setNote] = useState(''); const [pay, setPay] = useState('unpaid'); const [notes, setNotes] = useState('');
  const [invoiceView, setInvoiceView] = useState(false); const [invoiceEdit, setInvoiceEdit] = useState(false);
  const send = useSendInvoice(); const inv = useServerFn(getInvoice);
  useEffect(() => { if (q.data) { setStatus(q.data.order.status); setPay(q.data.order.payment_status); setNotes(q.data.order.internal_notes ?? ''); setNote(''); } }, [q.data]);
  const done = (m: string) => { toast.success(m); qc.invalidateQueries({ queryKey: ['admin'] }); };
  const sM = useMutation({ mutationFn: () => upd({ data: { ids: [id!], status: status as any, note } }), onSuccess: (r) => {
    done('Order status updated');
    const s = r.invoices?.[id!];
    if (s === 'accepted') toast.success('Invoice emailed to the customer');
    else if (s === 'not_configured') toast.message('Invoice ready — email sending is not set up on this hosting yet');
    else if (s === 'no_email') toast.message('Invoice ready — this customer has no email address');
    else if (s === 'failed') toast.error('The invoice email could not be sent');
  }, onError: (e: Error) => toast.error(e.message) });
  const dM = useMutation({ mutationFn: () => det({ data: { id: id!, payment_status: pay as any, internal_notes: notes } }), onSuccess: () => done('Order saved'), onError: (e: Error) => toast.error(e.message) });
  const o: any = q.data?.order; const b = o?.billing ?? {}; const sh = o?.shipping_address ?? b;
  const step = o ? STEPS.indexOf(o.status) : -1; const stopped = o && step < 0;
  return (
    <>
    <Dialog open={!!id} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="admin-theme order-popup flex max-h-[94dvh] w-[min(1080px,calc(100vw-24px))] max-w-none flex-col gap-0 overflow-hidden p-0">
        <header className="order-popup-head relative shrink-0 px-5 pb-5 pt-5 pr-14 sm:px-7 sm:pr-20">
          <div className="flex flex-col gap-x-6 gap-y-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] opacity-70">Order manifest</p>
              <DialogTitle className="mt-1 flex items-center gap-2 truncate text-2xl font-bold tracking-tight"><ShoppingBag className="h-6 w-6 shrink-0 text-primary" />{o?.order_number ?? 'Loading order…'}</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-inherit opacity-75">{o ? `${fmtDate(o.created_at)} · ${o.shipping_label}` : ' '}</DialogDescription>
            </div>
            {o && <div className="shrink-0 sm:text-right"><p className="text-[11px] uppercase tracking-[0.2em] opacity-70">Total</p><p className="text-3xl font-bold tabular-nums">{aed(o.total)}</p><div className="mt-1 flex gap-1.5 sm:justify-end [&>span]:bg-background"><StatusBadge status={o.status} /><StatusBadge status={o.payment_status} /></div></div>}
          </div>
          {o && (stopped ? <p className="mt-4 rounded-lg bg-destructive/15 px-3 py-2 text-sm font-medium capitalize text-destructive">This order is {o.status}.</p> : (
            <ol className="order-track mt-5 grid grid-cols-5 gap-1" aria-label="Order progress">
              {STEPS.map((st, i) => <li key={st} data-done={i <= step || undefined} data-current={i === step || undefined} className="min-w-0"><span className="order-track-bar block h-1.5 rounded-full" /><span className="mt-1.5 block truncate text-[11px] font-medium capitalize">{st}</span></li>)}
            </ol>))}
        </header>
        {q.isLoading || !o ? <div className="p-6"><TableSkeleton rows={8} /></div> : (
          <div className="min-h-0 flex-1 overflow-y-auto bg-secondary/60">
            <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <div className="min-w-0 space-y-5">
                <section className="order-receipt rounded-2xl border bg-card shadow-admin">
                  <div className="flex items-center justify-between border-b px-4 py-3"><p className="text-sm font-semibold">Items ({(o.items ?? []).length})</p><p className="text-xs text-muted-foreground">{o.payment_method === 'cod' ? 'Cash on delivery' : o.payment_method}</p></div>
                  {(o.items ?? []).map((it: any) => <div key={it.id} className="flex items-center gap-3 border-b border-dashed px-4 py-3 last:border-0"><img src={it.image} alt="" className="h-14 w-14 shrink-0 rounded-xl border bg-background object-contain p-1" /><div className="min-w-0 flex-1 text-sm"><p className="truncate font-medium">{it.name}</p><p className="text-muted-foreground">{it.qty} × {aed(it.price)}</p></div><p className="whitespace-nowrap font-semibold">{aed(it.qty * it.price)}</p></div>)}
                  <div className="order-receipt-totals space-y-1.5 rounded-b-2xl px-4 py-4 text-sm">
                    <Row l="Subtotal" v={aed(o.subtotal)} />{Number(o.discount) > 0 && <Row l={`Discount${o.coupon_code ? ` (${o.coupon_code})` : ''}`} v={'− ' + aed(o.discount)} />}<Row l="Shipping" v={o.quote_required ? 'Quotation' : aed(o.shipping_fee)} /><Row l={`VAT (${Number(o.vat_rate) || 0}%)`} v={aed(o.vat_amount)} />
                    <div className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span>{aed(o.total)}</span></div>
                  </div>
                </section>
                <section className="rounded-2xl border bg-card p-4 shadow-admin">
                  <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4 text-primary" />Invoice</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setInvoiceView(true)}><Eye className="h-4 w-4" />View</Button>
                    <Button size="sm" variant="outline" onClick={() => setInvoiceEdit(true)}><Pencil className="h-4 w-4" />Edit</Button>
                    <Button size="sm" variant="outline" onClick={async () => { const d = await qc.fetchQuery({ queryKey: ['admin', 'invoice', id], queryFn: () => inv({ data: { id: id! } }) }); printInvoice(d.doc); }}><Printer className="h-4 w-4" />Print / PDF</Button>
                    <Button size="sm" disabled={send.isPending} onClick={() => send.mutate(id!)}>{send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}Email customer</Button>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Confirming the order emails this invoice to the customer automatically.</p>
                </section>
                {o.notes && <p className="rounded-2xl border border-primary/30 bg-accent p-4 text-sm"><StickyNote className="mr-1 inline h-4 w-4 text-primary" />Customer note: {o.notes}</p>}
                <section className="rounded-2xl border bg-card p-4 shadow-admin"><p className="mb-3 text-sm font-semibold">Timeline</p>
                  <ol className="relative space-y-3 border-l-2 border-primary/30 pl-4">{q.data!.history.map((h: any) => <li key={h.id} className="text-sm"><span className="absolute -left-[7px] mt-1 h-3 w-3 rounded-full bg-primary" /><p><StatusBadge status={h.status} /> <span className="text-muted-foreground">{fmtDate(h.created_at)}</span></p>{(h.note || h.changed_by_email) && <p className="text-xs text-muted-foreground">{h.note}{h.changed_by_email ? ` — ${h.changed_by_email}` : ''}</p>}</li>)}
                    {!q.data!.history.length && <li className="text-sm text-muted-foreground">Placed {fmtDate(o.created_at)}</li>}</ol></section>
              </div>
              <div className="min-w-0 space-y-5">
                <section className="rounded-2xl border bg-card p-4 shadow-admin text-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Customer</p>
                  <p className="mt-1 text-base font-semibold">{o.customer_name}</p>
                  <a href={`tel:${b.phone}`} className="mt-2 flex items-center gap-2 text-muted-foreground hover:text-primary"><Phone className="h-3.5 w-3.5 shrink-0" />{b.phone}</a>
                  <a href={`mailto:${b.email}`} className="mt-1 flex min-w-0 items-center gap-2 break-all text-muted-foreground hover:text-primary"><Mail className="h-3.5 w-3.5 shrink-0" />{b.email}</a>
                  <div className="mt-4 border-t border-dashed pt-3"><p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Deliver to</p><p className="mt-1 flex items-start gap-2 text-muted-foreground"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{[sh.address, sh.apartment, sh.city, sh.state, sh.country].filter(Boolean).join(', ')}</p></div>
                </section>
                <section className="space-y-3 rounded-2xl border bg-card p-4 shadow-admin">
                  <p className="text-sm font-semibold">Update status</p>
                  <Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ORDER_STATUSES.map((x) => <SelectItem key={x} value={x} className="capitalize">{x}</SelectItem>)}</SelectContent></Select>
                  <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the timeline (optional)" />
                  <Button className="w-full" disabled={sM.isPending || (status === o.status && !note)} onClick={() => sM.mutate()}>{sM.isPending && <Loader2 className="h-4 w-4 animate-spin" />}{status === 'confirmed' && o.status !== 'confirmed' ? 'Confirm & email invoice' : 'Update status'}</Button>
                </section>
                <section className="space-y-3 rounded-2xl border bg-card p-4 shadow-admin">
                  <p className="text-sm font-semibold">Payment & internal notes</p>
                  <Select value={pay} onValueChange={setPay}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['unpaid', 'paid', 'refunded'].map((x) => <SelectItem key={x} value={x} className="capitalize">{x}</SelectItem>)}</SelectContent></Select>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Private notes — customers never see these" rows={3} />
                  <Button variant="outline" className="w-full" disabled={dM.isPending} onClick={() => dM.mutate()}>{dM.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button>
                </section>
                {q.data!.customerOrders.length > 0 && <section className="rounded-2xl border bg-card p-4 shadow-admin"><p className="mb-2 text-sm font-semibold">Other orders from this customer</p><ul className="space-y-1.5 text-sm">{q.data!.customerOrders.map((c: any) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary px-3 py-2"><span className="font-medium">{c.order_number}</span><span className="flex items-center gap-2">{aed(c.total)} <StatusBadge status={c.status} /></span></li>)}</ul></section>}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
    <InvoicePreview id={id} open={invoiceView} onClose={() => setInvoiceView(false)} onEdit={() => { setInvoiceView(false); setInvoiceEdit(true); }} />
    <InvoiceEditor id={id} open={invoiceEdit} onClose={() => setInvoiceEdit(false)} />
    </>
  );
}
const Row = ({ l, v }: { l: string; v: string }) => <div className="flex justify-between gap-3"><span className="text-muted-foreground">{l}</span><span className="whitespace-nowrap">{v}</span></div>;
