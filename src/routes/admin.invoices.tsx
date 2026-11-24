import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Eye, Loader2, Mail, Pencil, Printer, Search, Building2, FileText, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { listInvoices, getInvoiceSettings, saveInvoiceSettings } from '@/lib/admin/invoice.functions';
import type { InvoiceCompany } from '@/lib/invoice';
import { PageHeader, Panel, StatusBadge, Empty, TableSkeleton, Tone, Field, aed, fmtDate } from '@/components/admin/kit';
import { InvoicePreview, InvoiceEditor, EMAIL_STATUS, useSendInvoice, printInvoice } from '@/components/admin/invoice-tools';
import { getInvoice } from '@/lib/admin/invoice.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ImageUpload } from '@/components/admin/image-upload';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const TITLE = 'Invoices | Captain Marine Admin';
const DESC = 'View, edit, print and email customer invoices.';
export const Route = createFileRoute('/admin/invoices')({
  head: () => ({ meta: [{ title: TITLE }, { name: 'description', content: DESC }, { property: 'og:title', content: TITLE }, { property: 'og:description', content: DESC }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Invoices,
});

function Invoices() {
  return (
    <div>
      <PageHeader title="Invoices" subtitle="Every order's invoice — preview, edit, print or email it to the customer." crumbs={[{ label: 'Invoices' }]} />
      <Tabs defaultValue="list">
        <TabsList className="mb-4"><TabsTrigger value="list"><FileText className="mr-1.5 h-4 w-4" />Invoices</TabsTrigger><TabsTrigger value="company"><Building2 className="mr-1.5 h-4 w-4" />Edit Invoice</TabsTrigger></TabsList>
        <TabsContent value="list"><InvoiceList /></TabsContent>
        <TabsContent value="company"><CompanyForm /></TabsContent>
      </Tabs>
    </div>
  );
}

function InvoiceList() {
  const fn = useServerFn(listInvoices); const one = useServerFn(getInvoice); const send = useSendInvoice();
  const [q, setQ] = useState(''); const [term, setTerm] = useState(''); const [page, setPage] = useState(1);
  const [view, setView] = useState<string>(); const [edit, setEdit] = useState<string>();
  const query = useQuery({ queryKey: ['admin', 'invoices', term, page], queryFn: () => fn({ data: { q: term, page } }), placeholderData: (p) => p });
  const rows = query.data?.rows ?? [];
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / (query.data?.pageSize ?? 20)));
  return (
    <Panel>
      <form className="relative mb-4" onSubmit={(e) => { e.preventDefault(); setTerm(q); setPage(1); }}>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search invoice or order number, customer, phone or email" className="pl-9" />
      </form>
      {query.isLoading ? <TableSkeleton /> : !rows.length ? <Empty title="No invoices found" text="Invoices appear here as soon as customers place orders." /> : (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="border-b bg-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3">Invoice</th><th className="p-3">Customer</th><th className="p-3">Total</th><th className="p-3">Order</th><th className="p-3">Email</th><th className="p-3">Date</th><th className="p-3 text-right">Actions</th></tr></thead>
          <tbody>{rows.map((r: any) => { const [label, tone] = EMAIL_STATUS[r.email_status] ?? ['Not emailed', 'slate']; return (
            <tr key={r.id} className="border-b transition hover:bg-secondary/60">
              <td className="p-3 font-semibold">{r.number}<p className="text-xs font-normal text-muted-foreground">{r.order_number}{r.edited ? ' · edited' : ''}</p></td>
              <td className="p-3">{r.customer}<p className="text-xs text-muted-foreground">{r.email}</p></td>
              <td className="p-3 font-semibold">{aed(r.total)}</td>
              <td className="p-3"><StatusBadge status={r.status} /></td>
              <td className="p-3"><Tone tone={tone} className="rounded-full px-2.5 py-0.5 text-xs font-semibold">{label}</Tone></td>
              <td className="p-3 text-muted-foreground">{fmtDate(r.issued_at)}</td>
              <td className="p-3"><div className="flex justify-end gap-1.5">
                <Button size="icon" variant="outline" aria-label={`View ${r.number}`} onClick={() => setView(r.id)}><Eye className="h-4 w-4" /></Button>
                <Button size="icon" variant="outline" aria-label={`Edit ${r.number}`} onClick={() => setEdit(r.id)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="outline" aria-label={`Print ${r.number}`} onClick={async () => { const d = await one({ data: { id: r.id } }); printInvoice(d.doc); }}><Printer className="h-4 w-4" /></Button>
                <Button size="icon" variant="outline" aria-label={`Email ${r.number}`} disabled={send.isPending && send.variables === r.id} onClick={() => send.mutate(r.id)}>{send.isPending && send.variables === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}</Button>
              </div></td>
            </tr>); })}</tbody>
        </table></div>)}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{query.data?.total ?? 0} invoices</span>
        <div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button></div>
      </div>
      <InvoicePreview id={view} open={!!view} onClose={() => setView(undefined)} onEdit={() => { setEdit(view); setView(undefined); }} />
      <InvoiceEditor id={edit} open={!!edit} onClose={() => setEdit(undefined)} />
    </Panel>
  );
}

function CompanyForm() {
  const get = useServerFn(getInvoiceSettings); const save = useServerFn(saveInvoiceSettings); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'invoice-settings'], queryFn: () => get() });
  const [f, setF] = useState<InvoiceCompany | null>(null);
  useEffect(() => { if (q.data) setF(q.data); }, [q.data]);
  const m = useMutation({ mutationFn: () => { if (!f) throw new Error('Invoice settings are not ready.'); return save({ data: f }); }, onSuccess: () => { toast.success('Invoice settings saved'); qc.invalidateQueries({ queryKey: ['admin'] }); }, onError: (e: Error) => toast.error(e.message.includes('[') ? 'Please check the company details, secure logo link and additional field labels.' : e.message) });
  if (!f) return <Panel><TableSkeleton rows={6} /></Panel>;
  const set = (k: Exclude<keyof InvoiceCompany, 'extra_fields'>, v: string) => setF({ ...f, [k]: v });
  const updateField = (index: number, change: Partial<InvoiceCompany['extra_fields'][number]>) => setF({ ...f, extra_fields: f.extra_fields.map((field, i) => i === index ? { ...field, ...change } : field) });
  const moveField = (index: number, direction: number) => {
    const next = [...f.extra_fields]; const field = next[index]; const target = index + direction;
    if (!field || target < 0 || target >= next.length) return;
    next.splice(index, 1); next.splice(target, 0, field); setF({ ...f, extra_fields: next });
  };
  return (
    <Panel title="Company details on every invoice" icon={<Building2 className="h-4 w-4 text-primary" />}>
      <form className="grid gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <Field label="Company logo" className="md:col-span-2"><ImageUpload value={f.logo_url} onChange={url => set('logo_url', url)} /></Field>
        <Field label="Company name"><Input value={f.name} onChange={(e) => set('name', e.target.value)} required maxLength={160} /></Field>
        <Field label="TRN / VAT number" hint="Optional. Shown under the contact details."><Input value={f.trn} onChange={(e) => set('trn', e.target.value)} maxLength={60} /></Field>
        <Field label="WhatsApp"><Input value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} required maxLength={40} /></Field>
        <Field label="Email"><Input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} required maxLength={200} /></Field>
        <Field label="Address" className="md:row-span-2"><Textarea rows={5} value={f.address} onChange={(e) => set('address', e.target.value)} required maxLength={1000} /></Field>
        <Field label="Website"><Input value={f.website} onChange={(e) => set('website', e.target.value)} maxLength={300} /></Field>
        <Field label="Thank-you line"><Input value={f.footer_note} onChange={(e) => set('footer_note', e.target.value)} maxLength={500} /></Field>
        <Field label="Terms & conditions" className="md:col-span-2"><Textarea rows={3} value={f.terms} onChange={(e) => set('terms', e.target.value)} maxLength={2000} /></Field>
        <section className="space-y-4 border-t pt-4 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Additional company information</h3><Button type="button" variant="outline" size="sm" disabled={f.extra_fields.length >= 20} onClick={() => setF({ ...f, extra_fields: [...f.extra_fields, { label: '', value: '', position: 'below_contact' }] })}><Plus className="h-4 w-4" />Add field</Button></div>
          {f.extra_fields.map((field, index) => <div key={index} className="grid min-w-0 gap-3 border-b pb-4 sm:grid-cols-2">
            <Field label={`Field ${index + 1} label`}><Input aria-label={`Field ${index + 1} label`} value={field.label} required maxLength={100} onChange={e => updateField(index, { label: e.target.value })} /></Field>
            <Field label="Position"><Select value={field.position} onValueChange={position => { if (position === 'above_address' || position === 'below_address' || position === 'below_contact' || position === 'footer') updateField(index, { position }); }}><SelectTrigger aria-label={`Field ${index + 1} position`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="above_address">Above address</SelectItem><SelectItem value="below_address">Below address</SelectItem><SelectItem value="below_contact">Below email & phone</SelectItem><SelectItem value="footer">Invoice footer</SelectItem></SelectContent></Select></Field>
            <Field label="Value" className="sm:col-span-2"><Textarea aria-label={`Field ${index + 1} value`} rows={2} maxLength={1000} value={field.value} onChange={e => updateField(index, { value: e.target.value })} /></Field>
            <div className="flex gap-2 sm:col-span-2"><Button type="button" size="icon" variant="outline" title="Move up" aria-label={`Move field ${index + 1} up`} disabled={index === 0} onClick={() => moveField(index, -1)}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="outline" title="Move down" aria-label={`Move field ${index + 1} down`} disabled={index === f.extra_fields.length - 1} onClick={() => moveField(index, 1)}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="outline" title="Remove field" aria-label={`Remove field ${index + 1}`} onClick={() => setF({ ...f, extra_fields: f.extra_fields.filter((_, i) => i !== index) })}><Trash2 className="h-4 w-4" /></Button></div>
          </div>)}
        </section>
        <div className="md:col-span-2"><Button type="submit" disabled={m.isPending}>{m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Save invoice settings</Button></div>
      </form>
    </Panel>
  );
}
