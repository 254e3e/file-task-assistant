import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Plus, Search, Pencil, Unlock, Loader2, Phone, Mail, ShieldBan } from 'lucide-react';
import { listBlocked, saveBlocked, unblock } from '@/lib/admin/admin.functions';
import { isBlockActive } from '@/lib/blocklist';
import { PageHeader, Panel, Empty, TableSkeleton, Tone, StatCard, fmtDate } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

export const Route = createFileRoute('/admin/blocked')({
  head: () => ({ meta: [{ title: 'Blocked Customers | Captain Marine Admin' }, { name: 'description', content: 'Block phone numbers and emails from placing orders.' }, { property: 'og:title', content: 'Blocked Customers | Captain Marine Admin' }, { property: 'og:description', content: 'Block phone numbers and emails from placing orders.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Blocked,
});

function Blocked() {
  const [q, setQ] = useState(''); const [term, setTerm] = useState(''); const [form, setForm] = useState<any>(null); const [del, setDel] = useState<any>(null);
  const fn = useServerFn(listBlocked); const un = useServerFn(unblock); const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin', 'blocked', term], queryFn: () => fn({ data: { q: term } }) });
  const rows = query.data?.rows ?? [];
  const um = useMutation({ mutationFn: (id: string) => un({ data: { id } }), onSuccess: () => { toast.success('Unblocked'); setDel(null); qc.invalidateQueries({ queryKey: ['admin'] }); }, onError: (e: Error) => toast.error(e.message) });
  const active = rows.filter((r: any) => isBlockActive(r));
  return (
    <div>
      <PageHeader title="Blocked Customers" subtitle="Blocked phone numbers and emails cannot place orders at checkout." crumbs={[{ label: 'Blocked Customers' }]} actions={<Button onClick={() => setForm({})}><Plus className="h-4 w-4" />Block number / email</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active blocks" value={active.length} tone="red" icon={<ShieldBan className="h-5 w-5" />} />
        <StatCard label="Blocked phones" value={active.filter((r: any) => r.kind === 'phone').length} tone="orange" icon={<Phone className="h-5 w-5" />} />
        <StatCard label="Blocked emails" value={active.filter((r: any) => r.kind === 'email').length} tone="blue" icon={<Mail className="h-5 w-5" />} />
      </div>
      <Panel>
        <form className="relative mb-4" onSubmit={(e) => { e.preventDefault(); setTerm(q); }}><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search phone, email or reason" className="pl-9" /></form>
        {query.isLoading ? <TableSkeleton /> : !rows.length ? <Empty title="Nobody is blocked" text="Block a phone number or email to stop it from placing orders." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-sm">
            <thead><tr className="border-b bg-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3">Blocked</th><th className="p-3">Customer reason</th><th className="p-3">Internal note</th><th className="p-3">Type</th><th className="p-3">Blocked on / by</th><th className="p-3 text-right">Actions</th></tr></thead>
            <tbody>{rows.map((r: any) => { const on = isBlockActive(r); return (
              <tr key={r.id} className="border-b hover:bg-secondary/60">
                <td className="p-3"><div className="flex items-center gap-2"><Tone tone={r.kind === 'phone' ? 'orange' : 'blue'} className="h-8 w-8">{r.kind === 'phone' ? <Phone className="h-4 w-4" /> : <Mail className="h-4 w-4" />}</Tone><div><p className="font-semibold">{r.display_value || r.value}</p><p className="text-xs text-muted-foreground">{r.value}</p></div></div></td>
                <td className="max-w-[220px] p-3">{r.public_reason || <span className="text-muted-foreground">—</span>}</td>
                <td className="max-w-[200px] p-3 text-muted-foreground">{r.internal_note || '—'}</td>
                <td className="p-3"><Tone tone={on ? 'red' : 'slate'} className="rounded-full px-2 py-0.5 text-xs font-semibold">{r.expires_at ? (on ? `Until ${new Date(r.expires_at).toLocaleDateString()}` : 'Expired') : 'Permanent'}</Tone></td>
                <td className="p-3 text-muted-foreground">{fmtDate(r.created_at)}<p className="text-xs">{r.created_by_email}</p></td>
                <td className="p-3"><div className="flex justify-end gap-1"><Button size="icon" variant="outline" title="Edit" onClick={() => setForm(r)}><Pencil className="h-4 w-4" /></Button><Button size="sm" variant="outline" onClick={() => setDel(r)}><Unlock className="h-4 w-4" />Unblock</Button></div></td>
              </tr>); })}</tbody></table></div>
        )}
      </Panel>
      {form && <BlockForm entry={form} onClose={() => setForm(null)} />}
      <AlertDialog open={!!del} onOpenChange={(v) => !v && setDel(null)}><AlertDialogContent className="admin-theme"><AlertDialogHeader><AlertDialogTitle>Unblock {del?.display_value || del?.value}?</AlertDialogTitle><AlertDialogDescription>They will be able to place orders again straight away.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => um.mutate(del.id)}>Unblock</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}

function BlockForm({ entry, onClose }: { entry: any; onClose: () => void }) {
  const editing = !!entry.id;
  const [kind, setKind] = useState<'phone' | 'email' | 'both'>(entry.kind ?? 'phone');
  const [phone, setPhone] = useState(entry.kind === 'phone' ? entry.display_value : ''); const [email, setEmail] = useState(entry.kind === 'email' ? entry.display_value : '');
  const [reason, setReason] = useState(entry.public_reason ?? ''); const [note, setNote] = useState(entry.internal_note ?? '');
  const [temp, setTemp] = useState(!!entry.expires_at); const [exp, setExp] = useState(entry.expires_at ? entry.expires_at.slice(0, 10) : '');
  const fn = useServerFn(saveBlocked); const qc = useQueryClient();
  const m = useMutation({ mutationFn: () => fn({ data: { id: entry.id, kind, phone, email, public_reason: reason, internal_note: note, expires_at: temp && exp ? new Date(exp + 'T23:59:59').toISOString() : null } }), onSuccess: () => { toast.success(editing ? 'Block updated' : 'Blocked — checkout will refuse these orders'); qc.invalidateQueries({ queryKey: ['admin'] }); onClose(); }, onError: (e: Error) => toast.error(e.message) });
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}><DialogContent className="admin-theme max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle>{editing ? 'Edit block' : 'Block phone number or email'}</DialogTitle><DialogDescription>Formats like 050…, +971…, or Gmail dots are matched automatically.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        {!editing && <RadioGroup value={kind} onValueChange={(v) => setKind(v as any)} className="flex gap-4">{(['phone', 'email', 'both'] as const).map((k) => <label key={k} className="flex items-center gap-2 text-sm capitalize"><RadioGroupItem value={k} />{k === 'both' ? 'Phone & email' : k}</label>)}</RadioGroup>}
        {editing ? <p className="rounded-lg bg-secondary p-2 text-sm font-semibold">{entry.display_value || entry.value}</p> : <>
          {kind !== 'email' && <div className="space-y-2"><Label htmlFor="bp">Phone number</Label><Input id="bp" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+971 50 123 4567" /></div>}
          {kind !== 'phone' && <div className="space-y-2"><Label htmlFor="be">Email address</Label><Input id="be" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></div>}
        </>}
        <div className="space-y-2"><Label htmlFor="br">Reason shown to the customer</Label><Input id="br" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Previous fraudulent orders." maxLength={300} /></div>
        <div className="space-y-2"><Label htmlFor="bn">Internal admin note (never shown to customers)</Label><Textarea id="bn" value={note} onChange={(e) => setNote(e.target.value)} rows={3} /></div>
        <RadioGroup value={temp ? 't' : 'p'} onValueChange={(v) => setTemp(v === 't')} className="flex gap-4"><label className="flex items-center gap-2 text-sm"><RadioGroupItem value="p" />Permanent</label><label className="flex items-center gap-2 text-sm"><RadioGroupItem value="t" />Temporary</label></RadioGroup>
        {temp && <div className="space-y-2"><Label htmlFor="bx">Blocked until</Label><Input id="bx" type="date" required value={exp} onChange={(e) => setExp(e.target.value)} /></div>}
        <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={m.isPending}>{m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}{editing ? 'Save' : 'Block'}</Button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  );
}
