import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Download, Eye, Mail, Phone, Trash2 } from 'lucide-react';
import { listInquiries, updateInquiry } from '@/lib/admin/inquiries.functions';
import { downloadInquiryAttachment } from '@/lib/admin/management.functions';
import { INQUIRY_STATUSES, INQUIRY_STATUS_LABELS, INQUIRY_TYPES, INQUIRY_TYPE_LABELS, type InquiryStatus, type InquiryType } from '@/lib/inquiries';
import { PageHeader, Panel, Empty, TableSkeleton, fmtDate } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

export const Route = createFileRoute('/admin/inquiries')({ head: () => ({ meta: [{ title: 'Customer Inquiries | Captain Marine Admin' }, { name: 'description', content: 'View and follow up every Captain Marine website form submission.' }, { property: 'og:title', content: 'Customer Inquiries | Captain Marine Admin' }, { property: 'og:description', content: 'Captain Marine customer inquiries.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }), component: Inquiries });

type Row = { id: string; name: string; email: string; phone: string; subject: string; message: string; created_at: string; type: InquiryType; status: InquiryStatus; attachment: boolean };
const statusVariant = (s: InquiryStatus) => s === 'new' ? 'default' : s === 'in_progress' ? 'secondary' : 'outline';

function Inquiries() {
  const list = useServerFn(listInquiries), update = useServerFn(updateInquiry), download = useServerFn(downloadInquiryAttachment), qc = useQueryClient();
  const [q, setQ] = useState(''), [type, setType] = useState<'all' | InquiryType>('all'), [status, setStatus] = useState<'all' | InquiryStatus>('all'), [page, setPage] = useState(1), [open, setOpen] = useState<Row | null>(null), [busy, setBusy] = useState(false);
  const data = useQuery({ queryKey: ['admin', 'inquiries', q, type, status, page], queryFn: () => list({ data: { q, type, status, page } }) });
  async function act(row: Row, action: 'status' | 'delete', next: InquiryStatus = row.status) {
    if (action === 'delete' && !confirm('Delete this inquiry permanently?')) return;
    setBusy(true);
    try { await update({ data: { id: row.id, action, status: next } }); await qc.invalidateQueries({ queryKey: ['admin', 'inquiries'] }); toast.success(action === 'delete' ? 'Inquiry deleted' : 'Status updated'); setOpen(action === 'delete' ? null : { ...row, status: next }); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  async function attachment(row: Row) {
    try { const f = await download({ data: { id: row.id } }); const a = document.createElement('a'); a.href = `data:${f.type};base64,${f.base64}`; a.download = f.name; a.click(); } catch (e) { toast.error((e as Error).message); }
  }
  const rows = (data.data?.rows ?? []) as Row[], total = data.data?.total ?? 0, counts = data.data?.counts as Record<InquiryStatus, number> | undefined;
  return <div>
    <PageHeader title="Customer Inquiries" subtitle="Every website form submission — contact, quotation, warranty, service and sales." crumbs={[{ label: 'Customer Inquiries' }]} />
    <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">{INQUIRY_STATUSES.map(s => <button key={s} type="button" onClick={() => { setStatus(status === s ? 'all' : s); setPage(1); }} className={`rounded-lg border bg-card p-3 text-left sm:p-4 transition-colors hover:border-primary ${status === s ? 'border-primary' : ''}`}><p className="text-sm text-muted-foreground">{INQUIRY_STATUS_LABELS[s]}</p><p className="text-2xl font-semibold">{counts?.[s] ?? '—'}</p></button>)}</div>
    <div className="mb-4 flex flex-wrap gap-3">
      <Input aria-label="Search inquiries" placeholder="Search name, email or phone…" className="max-w-sm" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
      <Select value={type} onValueChange={v => { setType(v as typeof type); setPage(1); }}><SelectTrigger aria-label="Filter by type" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem>{INQUIRY_TYPES.map(t => <SelectItem key={t} value={t}>{INQUIRY_TYPE_LABELS[t]}</SelectItem>)}</SelectContent></Select>
      <Select value={status} onValueChange={v => { setStatus(v as typeof status); setPage(1); }}><SelectTrigger aria-label="Filter by status" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{INQUIRY_STATUSES.map(s => <SelectItem key={s} value={s}>{INQUIRY_STATUS_LABELS[s]}</SelectItem>)}</SelectContent></Select>
    </div>
    <Panel>{data.isLoading ? <TableSkeleton /> : data.error ? <Empty title="Unable to load" text={(data.error as Error).message} /> : !rows.length ? <Empty title="No inquiries found" /> :
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Customer</th><th className="p-3">Type</th><th className="p-3">Subject</th><th className="p-3">Received</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.id} className="border-b last:border-0"><td className="p-3"><p className="font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.email}{r.phone ? ` · ${r.phone}` : ''}</p></td><td className="p-3"><Badge variant="outline">{INQUIRY_TYPE_LABELS[r.type]}</Badge></td><td className="max-w-xs truncate p-3">{r.subject}</td><td className="p-3">{fmtDate(r.created_at)}</td><td className="p-3"><Badge variant={statusVariant(r.status)}>{INQUIRY_STATUS_LABELS[r.status]}</Badge></td>
          <td className="p-3"><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" aria-label={`View inquiry from ${r.name}`} onClick={() => setOpen(r)}><Eye className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete inquiry from ${r.name}`} disabled={busy} onClick={() => act(r, 'delete')}><Trash2 className="h-4 w-4" /></Button></div></td></tr>)}</tbody></table></div>}
      {total > 20 && <div className="flex items-center justify-between border-t p-3 text-sm"><span>{total} inquiries</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => setPage(page + 1)}>Next</Button></div></div>}
    </Panel>
    <Dialog open={Boolean(open)} onOpenChange={v => !v && setOpen(null)}><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">{open && <>
      <DialogTitle>{open.subject}</DialogTitle><DialogDescription>{INQUIRY_TYPE_LABELS[open.type]} · received {fmtDate(open.created_at)}</DialogDescription>
      <div className="grid gap-2 text-sm sm:grid-cols-2"><p><span className="text-muted-foreground">Name: </span>{open.name}</p><p className="break-all"><span className="text-muted-foreground">Email: </span><a className="text-primary underline" href={`mailto:${open.email}`}>{open.email}</a></p><p><span className="text-muted-foreground">Phone: </span>{open.phone || '—'}</p></div>
      <pre className="whitespace-pre-wrap break-words rounded-md border bg-muted p-3 font-sans text-sm">{open.message.replace(/\nAttachment: form-attachments\/\S+$/, '')}</pre>
      <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted-foreground">Status</span><Select value={open.status} onValueChange={v => act(open, 'status', v as InquiryStatus)} disabled={busy}><SelectTrigger aria-label="Inquiry status" className="w-40"><SelectValue /></SelectTrigger><SelectContent>{INQUIRY_STATUSES.map(s => <SelectItem key={s} value={s}>{INQUIRY_STATUS_LABELS[s]}</SelectItem>)}</SelectContent></Select></div>
      <div className="flex flex-wrap gap-2">{open.attachment && <Button variant="outline" onClick={() => attachment(open)}><Download className="h-4 w-4" />Attachment</Button>}<Button variant="outline" asChild><a href={`mailto:${open.email}?subject=${encodeURIComponent('Re: ' + open.subject)}`}><Mail className="h-4 w-4" />Reply by email</a></Button>{open.phone && <Button variant="outline" asChild><a href={`https://wa.me/${open.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><Phone className="h-4 w-4" />WhatsApp</a></Button>}<Button variant="destructive" disabled={busy} onClick={() => act(open, 'delete')}><Trash2 className="h-4 w-4" />Delete</Button></div>
    </>}</DialogContent></Dialog>
  </div>;
}
