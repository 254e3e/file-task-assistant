import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Loader2, Mail, Pencil, Plus, Printer, Trash2, FileText } from 'lucide-react';
import { getInvoice, saveInvoice, sendInvoiceEmail } from '@/lib/admin/invoice.functions';
import { renderInvoiceHtml, invoiceMoney, type InvoiceDoc, type InvoiceEdit } from '@/lib/invoice';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field, TableSkeleton } from './kit';

export const EMAIL_STATUS: Record<string, [string, string]> = {
  accepted: ['Emailed', 'green'], duplicate_skipped: ['Emailed', 'green'], not_configured: ['Email not set up', 'yellow'],
  no_email: ['No customer email', 'slate'], failed: ['Email failed', 'red'], '': ['Not sent', 'slate'],
};

const localDoc = (doc: InvoiceDoc): InvoiceDoc => ({ ...doc, logo_url: typeof window === 'undefined' ? doc.logo_url : `${window.location.origin}/images/captain-marine-logo.jpg` });

export function printInvoice(doc: InvoiceDoc) {
  const w = window.open('', '_blank', 'width=900,height=1000');
  if (!w) { toast.error('Allow pop-ups to print the invoice.'); return; }
  w.document.write(renderInvoiceHtml(localDoc(doc), { print: true }));
  w.document.close();
}

export function useInvoice(id?: string | undefined) {
  const fn = useServerFn(getInvoice);
  return useQuery({ queryKey: ['admin', 'invoice', id], queryFn: () => fn({ data: { id: id! } }), enabled: !!id });
}

export function useSendInvoice() {
  const fn = useServerFn(sendInvoiceEmail); const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => fn({ data: { id } }),
    onSuccess: (r) => {
      const msg = { accepted: 'Invoice emailed to the customer', not_configured: 'Email sending is not set up on this hosting yet', no_email: 'This customer has no valid email address' }[r.status as 'accepted'] ?? 'The invoice email could not be sent';
      (r.status === 'accepted' ? toast.success : toast.error)(msg);
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Read-only invoice exactly as the customer receives it, with print, edit and email actions. */
export function InvoicePreview({ id, open, onClose, onEdit }: { id?: string | undefined; open: boolean; onClose: () => void; onEdit: () => void }) {
  const q = useInvoice(open ? id : undefined); const send = useSendInvoice();
  const doc = q.data?.doc;
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="admin-theme invoice-flush flex max-h-[92dvh] w-[min(860px,calc(100vw-24px))] max-w-none flex-col gap-0 overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-2 border-b bg-card px-5 py-3 pr-12">
          <FileText className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1"><DialogTitle className="truncate text-base">{doc ? doc.number : 'Invoice'}</DialogTitle><DialogDescription className="truncate text-xs">{doc ? `${doc.bill_name} · ${invoiceMoney(doc.total)}` : 'Loading invoice…'}</DialogDescription></div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!doc} onClick={onEdit}><Pencil className="h-4 w-4" />Edit</Button>
            <Button size="sm" variant="outline" disabled={!doc} onClick={() => doc && printInvoice(doc)}><Printer className="h-4 w-4" />Print / PDF</Button>
            <Button size="sm" disabled={!doc || send.isPending} onClick={() => id && send.mutate(id)}>{send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}Email customer</Button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-secondary">
          {!doc ? <div className="p-6"><TableSkeleton rows={8} /></div> : <iframe title={`Invoice ${doc.number}`} srcDoc={renderInvoiceHtml(localDoc(doc))} className="block h-[75dvh] w-full border-0" />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const toEdit = (d: InvoiceDoc): InvoiceEdit => ({ number: d.number, issued_at: d.issued_at.slice(0, 10), bill_name: d.bill_name, bill_phone: d.bill_phone, bill_email: d.bill_email, bill_address: d.bill_address, items: d.items.map((i) => ({ ...i })), shipping_fee: d.shipping_fee, discount: d.discount, notes: d.notes });

export function InvoiceEditor({ id, open, onClose }: { id?: string | undefined; open: boolean; onClose: () => void }) {
  const q = useInvoice(open ? id : undefined); const save = useServerFn(saveInvoice); const qc = useQueryClient();
  const [f, setF] = useState<InvoiceEdit | null>(null);
  useEffect(() => { if (open && q.data) setF(toEdit(q.data.doc)); if (!open) setF(null); }, [open, q.data]);
  const m = useMutation({
    mutationFn: () => save({ data: { id: id!, edit: { ...f!, issued_at: new Date(f!.issued_at).toISOString() } } }),
    onSuccess: () => { toast.success('Invoice saved'); qc.invalidateQueries({ queryKey: ['admin'] }); onClose(); },
    onError: (e: Error) => toast.error(e.message.includes('[') ? 'Please check the invoice fields — every line needs a name, quantity and price.' : e.message),
  });
  const set = <K extends keyof InvoiceEdit>(k: K, v: InvoiceEdit[K]) => setF((p) => (p ? { ...p, [k]: v } : p));
  const setItem = (i: number, patch: Partial<InvoiceEdit['items'][number]>) => setF((p) => p ? { ...p, items: p.items.map((it, n) => (n === i ? { ...it, ...patch } : it)) } : p);
  const subtotal = f?.items.reduce((a, i) => a + i.qty * i.price, 0) ?? 0;
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="admin-theme invoice-flush flex max-h-[92dvh] w-[min(820px,calc(100vw-24px))] max-w-none flex-col gap-0 overflow-hidden p-0">
        <div className="border-b px-5 py-4 pr-12"><DialogTitle>Edit invoice</DialogTitle><DialogDescription>Changes affect the invoice only; the original order stays as placed.</DialogDescription></div>
        {!f ? <div className="p-6"><TableSkeleton rows={6} /></div> : (
          <form id="invoice-edit" className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Invoice number"><Input value={f.number} onChange={(e) => set('number', e.target.value)} required maxLength={60} /></Field>
              <Field label="Invoice date"><Input type="date" value={f.issued_at.slice(0, 10)} onChange={(e) => set('issued_at', e.target.value)} required /></Field>
            </div>
            <fieldset className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2"><legend className="px-1 text-sm font-semibold">Bill to</legend>
              <Field label="Customer name"><Input value={f.bill_name} onChange={(e) => set('bill_name', e.target.value)} required maxLength={160} /></Field>
              <Field label="Phone"><Input value={f.bill_phone} onChange={(e) => set('bill_phone', e.target.value)} maxLength={60} /></Field>
              <Field label="Email" hint="The invoice email goes to this address."><Input type="email" value={f.bill_email} onChange={(e) => set('bill_email', e.target.value)} maxLength={200} /></Field>
              <Field label="Address"><Textarea rows={2} value={f.bill_address} onChange={(e) => set('bill_address', e.target.value)} maxLength={1000} /></Field>
            </fieldset>
            <fieldset className="space-y-3 rounded-xl border p-4"><legend className="px-1 text-sm font-semibold">Items</legend>
              {f.items.map((it, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_72px_104px_auto] items-end gap-2">
                  <Field label={i === 0 ? 'Description' : ''}><Input aria-label="Description" value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} required maxLength={300} /></Field>
                  <Field label={i === 0 ? 'Qty' : ''}><Input aria-label="Quantity" type="number" min={1} value={it.qty} onChange={(e) => setItem(i, { qty: Math.max(1, Math.trunc(Number(e.target.value) || 1)) })} /></Field>
                  <Field label={i === 0 ? 'Unit price' : ''}><Input aria-label="Unit price" type="number" min={0} step="0.01" value={it.price} onChange={(e) => setItem(i, { price: Math.max(0, Number(e.target.value) || 0) })} /></Field>
                  <Button type="button" size="icon" variant="ghost" aria-label="Remove line" disabled={f.items.length === 1} onClick={() => set('items', f.items.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></Button>
                </div>))}
              <Button type="button" size="sm" variant="outline" onClick={() => set('items', [...f.items, { name: '', qty: 1, price: 0 }])}><Plus className="h-4 w-4" />Add line</Button>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Shipping (AED)"><Input type="number" min={0} step="0.01" value={f.shipping_fee} onChange={(e) => set('shipping_fee', Math.max(0, Number(e.target.value) || 0))} /></Field>
              <Field label="Discount (AED)"><Input type="number" min={0} step="0.01" value={f.discount} onChange={(e) => set('discount', Math.max(0, Number(e.target.value) || 0))} /></Field>
              <div className="rounded-xl bg-secondary p-3 text-sm"><p className="text-muted-foreground">Items subtotal</p><p className="text-lg font-bold">{invoiceMoney(subtotal)}</p><p className="text-xs text-muted-foreground">VAT and total recalculate on save.</p></div>
            </div>
            <Field label="Note on invoice"><Textarea rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} maxLength={2000} /></Field>
          </form>)}
        <div className="flex justify-end gap-2 border-t bg-card px-5 py-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="invoice-edit" disabled={!f || m.isPending}>{m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Save invoice</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
