import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Search, Download, ShieldBan, Pencil, Loader2, ShoppingBag, KeyRound } from 'lucide-react';
import { listCustomers, updateCustomer, saveBlocked, setCustomerPassword } from '@/lib/admin/admin.functions';
import { PageHeader, Panel, Empty, TableSkeleton, Tone, aed, fmtDate, downloadCsv } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export const Route = createFileRoute('/admin/customers')({
  head: () => ({ meta: [{ title: 'Customers | Captain Marine Admin' }, { name: 'description', content: 'Customer accounts, contacts and order history.' }, { property: 'og:title', content: 'Customers | Captain Marine Admin' }, { property: 'og:description', content: 'Customer accounts, contacts and order history.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Customers,
});

const PAGE = 20;
function Customers() {
  const [q, setQ] = useState(''); const [term, setTerm] = useState(''); const [filter, setFilter] = useState<'all' | 'registered' | 'guest' | 'blocked'>('all');
  const [page, setPage] = useState(1); const [edit, setEdit] = useState<any>(null); const [block, setBlock] = useState<any>(null); const [pw, setPw] = useState<any>(null);
  const fn = useServerFn(listCustomers);
  const query = useQuery({ queryKey: ['admin', 'customers', term], queryFn: () => fn({ data: { q: term } }) });
  const all = (query.data?.rows ?? []).filter((c: any) => filter === 'all' || (filter === 'registered' ? c.registeredAccount : filter === 'guest' ? !c.registeredAccount : c.blocked));
  const rows = all.slice((page - 1) * PAGE, page * PAGE); const pages = Math.max(1, Math.ceil(all.length / PAGE));
  return (
    <div>
      <PageHeader title="Customers" subtitle="Everyone who registered or placed an order." crumbs={[{ label: 'Customers' }]} actions={<Button variant="outline" onClick={() => downloadCsv('customers.csv', all.map((c: any) => ({ name: c.name, email: c.email, phone: c.phone, orders: c.orders, spent: c.spent, registered: c.registered, account: c.registeredAccount ? 'registered' : 'guest', blocked: c.blocked })))}><Download className="h-4 w-4" />Export CSV</Button>} />
      <Panel>
        <div className="mb-4 flex flex-wrap gap-2">
          <form className="relative min-w-[220px] flex-1" onSubmit={(e) => { e.preventDefault(); setTerm(q); setPage(1); }}><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or phone" className="pl-9" /></form>
          {(['all', 'registered', 'guest', 'blocked'] as const).map((f) => <Button key={f} size="sm" variant={filter === f ? 'default' : 'outline'} className="capitalize" onClick={() => { setFilter(f); setPage(1); }}>{f}</Button>)}
        </div>
        {query.isLoading ? <TableSkeleton /> : !rows.length ? <Empty title="No customers found" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-sm">
            <thead><tr className="border-b bg-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3">Customer</th><th className="p-3">Phone</th><th className="p-3">Orders</th><th className="p-3">Total spent</th><th className="p-3">Since</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead>
            <tbody>{rows.map((c: any) => (
              <tr key={c.key} className="border-b hover:bg-secondary/60">
                <td className="p-3"><div className="flex items-center gap-3"><Tone tone="blue" className="h-9 w-9 rounded-full font-bold">{(c.name || c.email)[0]?.toUpperCase()}</Tone><div><p className="font-semibold">{c.name || '—'}</p><p className="text-xs text-muted-foreground">{c.email}</p></div></div></td>
                <td className="p-3">{c.phone || '—'}</td><td className="p-3">{c.orders}</td><td className="p-3 font-semibold">{aed(c.spent)}</td>
                <td className="whitespace-nowrap p-3 text-muted-foreground">{fmtDate(c.registered)}</td>
                <td className="p-3"><div className="flex flex-wrap gap-1"><Tone tone={c.registeredAccount ? 'green' : 'slate'} className="rounded-full px-2 py-0.5 text-xs font-semibold">{c.registeredAccount ? 'Registered' : 'Guest'}</Tone>{c.blocked && <Tone tone="red" className="rounded-full px-2 py-0.5 text-xs font-semibold">Blocked</Tone>}</div></td>
                <td className="p-3"><div className="flex justify-end gap-1">
                  <Button size="icon" variant="outline" title="Orders" asChild><Link to="/admin/orders" search={{ q: c.email }}><ShoppingBag className="h-4 w-4" /></Link></Button>
                  {c.id && <Button size="icon" variant="outline" title="Edit" onClick={() => setEdit(c)}><Pencil className="h-4 w-4" /></Button>}
                  {c.id && c.registeredAccount && <Button size="icon" variant="outline" title="Change password" aria-label="Change password" onClick={() => setPw(c)}><KeyRound className="h-4 w-4" /></Button>}
                  {c.blocked ? <Button size="sm" variant="outline" asChild><Link to="/admin/blocked">Manage block</Link></Button> : <Button size="icon" variant="outline" title="Block" className="text-destructive" onClick={() => setBlock(c)}><ShieldBan className="h-4 w-4" /></Button>}
                </div></td>
              </tr>))}</tbody></table></div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground"><span>{all.length} customers</span><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button></div></div>
      </Panel>
      {edit && <EditDialog c={edit} onClose={() => setEdit(null)} />}
      {pw && <PasswordDialog c={pw} onClose={() => setPw(null)} />}
      {block && <QuickBlock c={block} onClose={() => setBlock(null)} />}
    </div>
  );
}

function EditDialog({ c, onClose }: { c: any; onClose: () => void }) {
  const [name, setName] = useState(c.name); const [phone, setPhone] = useState(c.phone); const fn = useServerFn(updateCustomer); const qc = useQueryClient();
  const m = useMutation({ mutationFn: () => fn({ data: { id: c.id, full_name: name, phone } }), onSuccess: () => { toast.success('Customer saved'); qc.invalidateQueries({ queryKey: ['admin', 'customers'] }); onClose(); }, onError: (e: Error) => toast.error(e.message) });
  return <Dialog open onOpenChange={(v) => !v && onClose()}><DialogContent className="admin-theme"><DialogHeader><DialogTitle>Edit customer</DialogTitle></DialogHeader>
    <p className="text-sm text-muted-foreground">{c.email}</p>
    <div className="space-y-2"><Label>Full name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
    <div className="space-y-2"><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
    <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={m.isPending} onClick={() => m.mutate()}>{m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button></DialogFooter></DialogContent></Dialog>;
}

function QuickBlock({ c, onClose }: { c: any; onClose: () => void }) {
  const [reason, setReason] = useState(''); const fn = useServerFn(saveBlocked); const qc = useQueryClient();
  const m = useMutation({ mutationFn: () => fn({ data: { kind: c.phone ? 'both' : 'email', phone: c.phone, email: c.email, public_reason: reason, internal_note: '', expires_at: null } }), onSuccess: () => { toast.success('Customer blocked from checkout'); qc.invalidateQueries({ queryKey: ['admin'] }); onClose(); }, onError: (e: Error) => toast.error(e.message) });
  return <Dialog open onOpenChange={(v) => !v && onClose()}><DialogContent className="admin-theme"><DialogHeader><DialogTitle>Block {c.name || c.email}?</DialogTitle></DialogHeader>
    <p className="text-sm text-muted-foreground">Orders using {c.email}{c.phone ? ` or ${c.phone}` : ''} will be refused at checkout.</p>
    <div className="space-y-2"><Label>Reason shown to the customer (optional)</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Previous fraudulent orders." /></div>
    <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="destructive" disabled={m.isPending} onClick={() => m.mutate()}>{m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Block customer</Button></DialogFooter></DialogContent></Dialog>;
}

function PasswordDialog({ c, onClose }: { c: any; onClose: () => void }) {
  const [p1, setP1] = useState(''); const [p2, setP2] = useState(''); const [signOut, setSignOut] = useState(true); const fn = useServerFn(setCustomerPassword);
  const m = useMutation({ mutationFn: () => fn({ data: { id: c.id, password: p1, sign_out: signOut } }), onSuccess: () => { toast.success('Password changed. The old password no longer works.'); onClose(); }, onError: (e: Error) => toast.error(e.message.startsWith('[') ? 'Use 8 to 72 characters.' : e.message) });
  const err = p1 && p1.length < 8 ? 'Use at least 8 characters.' : p2 && p1 !== p2 ? 'Passwords do not match.' : '';
  return <Dialog open onOpenChange={(v) => !v && onClose()}><DialogContent className="admin-theme"><DialogHeader><DialogTitle>Change password</DialogTitle></DialogHeader>
    <p className="text-sm text-muted-foreground">{c.email}</p>
    <div className="space-y-2"><Label htmlFor="cp1">New password</Label><Input id="cp1" type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} /></div>
    <div className="space-y-2"><Label htmlFor="cp2">Repeat new password</Label><Input id="cp2" type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} /></div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={signOut} onChange={(e) => setSignOut(e.target.checked)} />Sign this customer out on all devices</label>
    {err && <p className="text-sm text-destructive">{err}</p>}
    <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={m.isPending || !p1 || !!err || p1 !== p2} onClick={() => m.mutate()}>{m.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Save password</Button></DialogFooter></DialogContent></Dialog>;
}
