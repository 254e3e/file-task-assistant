import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ShoppingCart, CalendarCheck, Clock, Loader, CheckCircle2, XCircle, Wallet, Banknote, CalendarRange, Package, AlertTriangle, PackageX, Users, UserPlus, TrendingUp, PieChart as PieIcon, ListOrdered, Trophy, FolderTree, Activity } from 'lucide-react';
import { getManagementSummary } from '@/lib/admin/management.functions';
import { getDashboard } from '@/lib/admin/admin.functions';
import { PageHeader, Panel, StatCard, StatusBadge, Empty, aed, fmtDate, Tone } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export const Route = createFileRoute('/admin/')({
  head: () => ({ meta: [{ title: 'Dashboard | Captain Marine Admin' }, { name: 'description', content: 'Store sales, orders and stock overview.' }, { property: 'og:title', content: 'Dashboard | Captain Marine Admin' }, { property: 'og:description', content: 'Store sales, orders and stock overview.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Dashboard,
});

const presets = ['Today', 'Yesterday', 'Last 7 Days', 'Last 30 Days', 'This Month', 'Last Month', 'Custom'] as const;
function rangeFor(p: string, cf: string, ct: string) {
  const s = new Date(); s.setHours(0, 0, 0, 0); const e = new Date(); e.setHours(23, 59, 59, 999);
  if (p === 'Yesterday') { s.setDate(s.getDate() - 1); e.setDate(e.getDate() - 1); }
  if (p === 'Last 7 Days') s.setDate(s.getDate() - 6);
  if (p === 'Last 30 Days') s.setDate(s.getDate() - 29);
  if (p === 'This Month') s.setDate(1);
  if (p === 'Last Month') { s.setMonth(s.getMonth() - 1, 1); e.setDate(0); }
  if (p === 'Custom' && cf && ct) { const a = new Date(cf); a.setHours(0, 0, 0, 0); const b = new Date(ct); b.setHours(23, 59, 59, 999); return { from: a.toISOString(), to: b.toISOString() }; }
  return { from: s.toISOString(), to: e.toISOString() };
}
const pieColors: Record<string, string> = { pending: 'var(--chart-4)', confirmed: 'var(--chart-3)', processing: 'var(--chart-3)', shipped: 'var(--chart-1)', delivered: 'var(--chart-2)', cancelled: 'var(--chart-5)', returned: 'var(--chart-5)', refunded: 'var(--muted-foreground)' };

function Dashboard() {
  const [focusedStatus, setFocusedStatus] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(media.matches);
    sync(); media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  const [preset, setPreset] = useState<string>('Last 30 Days');
  const [cf, setCf] = useState(''); const [ct, setCt] = useState('');
  const range = useMemo(() => rangeFor(preset, cf, ct), [preset, cf, ct]);
  const fn = useServerFn(getDashboard);
  const q = useQuery({ queryKey: ['admin', 'dashboard', range], queryFn: () => fn({ data: range }) });
  const summaryFn=useServerFn(getManagementSummary);
  const summary=useQuery({queryKey:['admin','management-summary'],queryFn:()=>summaryFn()});
  const d = q.data; const c = d?.cards;
  const cards = c ? [
    ['Total Orders', c.totalOrders, ShoppingCart, 'orange'], ["Today's Orders", c.todayOrders, CalendarCheck, 'blue'], ['Pending Orders', c.pending, Clock, 'yellow'],
    ['Processing Orders', c.processing, Loader, 'blue'], ['Completed Orders', c.completed, CheckCircle2, 'green'], ['Cancelled Orders', c.cancelled, XCircle, 'red'],
    ['Total Sales', aed(c.totalSales), Wallet, 'green'], ["Today's Sales", aed(c.todaySales), Banknote, 'orange'], ['Monthly Revenue', aed(c.monthRevenue), CalendarRange, 'blue'],
    ['Total Products', c.totalProducts, Package, 'yellow'], ['Low Stock Products', c.lowStock, AlertTriangle, 'yellow'], ['Out of Stock', c.outOfStock, PackageX, 'red'],
    ['Total Customers', c.totalCustomers, Users, 'blue'], ['New Customers', c.newCustomers, UserPlus, 'green'],
  ] as const : [];
  const totalMix = d?.statusMix.reduce((a, s) => a + s.count, 0) ?? 0;
  const selectedMix = d?.statusMix.find(s => s.status === focusedStatus);
  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Welcome back — here's what's happening in your store." actions={
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((p) => <Button key={p} size="sm" variant={preset === p ? 'default' : 'outline'} onClick={() => setPreset(p)}>{p === 'Custom' ? 'Custom Date' : p}</Button>)}
          {preset === 'Custom' && <><Input type="date" className="h-9 w-36" value={cf} onChange={(e) => setCf(e.target.value)} /><Input type="date" className="h-9 w-36" value={ct} onChange={(e) => setCt(e.target.value)} /></>}
        </div>} />
      {q.error && <p className="mb-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{(q.error as Error).message}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {q.isLoading ? Array.from({ length: 14 }).map((_, i) => <div key={i} className="h-[82px] animate-pulse rounded-2xl bg-card" />) :
          cards.map(([l, v, I, t]) => <StatCard key={l} label={l} value={v} tone={t} icon={<I className="h-5 w-5" />} />)}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">{Object.entries(summary.data??{}).filter(([,v])=>v!==null).map(([key,value])=><StatCard key={key} label={{reviews:'Pending Reviews',returns:'Pending Returns',messages:'Unread Messages'}[key]??key} value={Number(value)} icon={<Activity className="h-5 w-5"/>} tone="orange"/>)}</div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title={`Sales Overview · ${aed(c?.rangeSales ?? 0)} from ${c?.rangeOrders ?? 0} orders`} icon={<TrendingUp className="h-5 w-5 text-primary" />} className="xl:col-span-2">
          <div className="admin-sales-chart h-72">
            {d?.series.length ? (
              <ResponsiveContainer><AreaChart data={d.series} margin={{ left: 0, right: 12, top: 16, bottom: 4 }} accessibilityLayer>
                <defs><linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} /><stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.015} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="2 6" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} fontSize={11} stroke="var(--muted-foreground)" axisLine={false} tickLine={false} tickMargin={12} minTickGap={32} />
                <YAxis fontSize={11} stroke="var(--muted-foreground)" width={52} axisLine={false} tickLine={false} tickMargin={10} />
                <Tooltip cursor={{ stroke: 'var(--chart-1)', strokeDasharray: '4 4', strokeOpacity: 0.45 }} content={({ active, payload, label }) => active && payload?.length ? <div className="admin-chart-tooltip"><p className="text-xs text-muted-foreground">{String(label)}</p><p className="mt-1 text-xs font-medium text-muted-foreground">Sales</p><p className="mt-1 text-base font-semibold tabular-nums">{aed(Number(payload[0]?.value ?? 0))}</p></div> : null} />
                <Area type="monotone" dataKey="sales" stroke="var(--chart-1)" strokeWidth={3} fill="url(#sg)" isAnimationActive={!reduceMotion} animationDuration={650} dot={{ r: 3, fill: 'var(--card)', strokeWidth: 2 }} activeDot={{ r: 6, fill: 'var(--chart-1)', stroke: 'var(--card)', strokeWidth: 3 }} />
              </AreaChart></ResponsiveContainer>
            ) : <Empty title="No sales in this period" text="Choose a different date range to see sales." />}
          </div>
        </Panel>
        <Panel title="Order Status" icon={<PieIcon className="h-5 w-5 text-info" />}>
          {totalMix ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row xl:flex-col 2xl:flex-row">
              <div className="admin-status-chart relative h-52 w-52 shrink-0" onMouseLeave={() => setFocusedStatus(null)}>
                <ResponsiveContainer><PieChart><Pie data={d?.statusMix ?? []} dataKey="count" nameKey="status" innerRadius={72} outerRadius={96} paddingAngle={4} cornerRadius={5} stroke="var(--card)" strokeWidth={2} isAnimationActive={!reduceMotion} animationDuration={650}>{d?.statusMix.map((s) => <Cell key={s.status} fill={pieColors[s.status] ?? 'var(--muted-foreground)'} className="admin-status-segment" opacity={!focusedStatus || focusedStatus === s.status ? 1 : 0.3} onMouseEnter={() => setFocusedStatus(s.status)} />)}</Pie></PieChart></ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-3xl font-semibold tabular-nums">{selectedMix?.count ?? totalMix}</span><span className="mt-1 text-xs capitalize text-muted-foreground">{selectedMix?.status ?? 'Total orders'}</span></div>
              </div>
              <ul className="w-full space-y-1 text-sm">{d?.statusMix.map((s) => <li key={s.status}><Button variant="ghost" className="admin-status-legend h-auto w-full justify-between gap-3 px-3 py-3" aria-label={`${s.status}: ${s.count} orders, ${Math.round((s.count / totalMix) * 100)} percent`} aria-pressed={focusedStatus === s.status} onMouseEnter={() => setFocusedStatus(s.status)} onMouseLeave={() => setFocusedStatus(null)} onFocus={() => setFocusedStatus(s.status)} onBlur={() => setFocusedStatus(null)} onClick={() => setFocusedStatus(v => v === s.status ? null : s.status)}><span className="flex min-w-0 items-center gap-2 capitalize"><svg width="10" height="10" aria-hidden="true" className="shrink-0"><circle cx="5" cy="5" r="4" fill={pieColors[s.status] ?? 'var(--muted-foreground)'} /></svg>{s.status}</span><span className="flex shrink-0 items-center gap-3 tabular-nums"><span className="text-xs text-muted-foreground">{s.count}</span><span className="font-semibold">{Math.round((s.count / totalMix) * 100)}%</span></span></Button></li>)}</ul>
            </div>
          ) : <Empty title="No orders yet" />}
        </Panel>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Recent Orders" icon={<ListOrdered className="h-5 w-5 text-primary" />} action={<Link to="/admin/orders" className="text-sm font-medium text-primary">View all →</Link>} className="xl:col-span-2">
          {d?.recentOrders.length ? (
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">Order</th><th>Customer</th><th>Amount</th><th>Status</th><th>Date</th><th /></tr></thead>
              <tbody>{d.recentOrders.map((o: any) => <tr key={o.id} className="border-b last:border-0"><td className="py-3 font-semibold">{o.order_number}</td><td>{o.customer_name}</td><td>{aed(o.total)}</td><td><StatusBadge status={o.status} /></td><td className="whitespace-nowrap text-muted-foreground">{fmtDate(o.created_at)}</td><td><Button size="sm" asChild><Link to="/admin/orders" search={{ open: o.id }}>View</Link></Button></td></tr>)}</tbody></table></div>
          ) : <Empty title="No orders in this period" />}
        </Panel>
        <Panel title="Low Stock Alerts" icon={<AlertTriangle className="h-5 w-5 text-destructive" />} action={<Link to="/admin/products" search={{ stock: 'low' }} className="text-sm font-medium text-primary">View all →</Link>}>
          {d?.stockAlerts.length ? <ul className="space-y-2">{d.stockAlerts.map((p) => <li key={p.id} className="flex items-center gap-3 rounded-xl bg-destructive/5 p-2"><img src={p.image} alt="" className="h-11 w-11 rounded-lg bg-card object-contain" loading="lazy" /><div className="min-w-0"><p className="truncate text-sm font-semibold">{p.name}</p><p className="text-xs font-medium text-destructive">{p.stock === 'out' ? 'Out of stock' : 'Low stock'}</p></div></li>)}</ul> : <Empty title="All products in stock" />}
        </Panel>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2 xl:grid-cols-4">
        <Panel title="Top Selling Products" icon={<Trophy className="h-5 w-5 text-warning" />}>
          {d?.topProducts.length ? <ul className="space-y-3">{d.topProducts.map((p) => <li key={p.name} className="flex items-center gap-3"><img src={p.image} alt="" className="h-11 w-11 rounded-lg border object-contain" loading="lazy" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p.name}</p><p className="text-xs text-muted-foreground">{p.qty} sold · {aed(p.revenue)}</p><div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(p.qty / (d.topProducts[0]?.qty || 1)) * 100}%` }} /></div></div></li>)}</ul> : <Empty title="No sales yet" />}
        </Panel>
        <Panel title="Best Categories" icon={<FolderTree className="h-5 w-5 text-success" />}>
          {d?.topCategories.length ? <ul className="space-y-3">{d.topCategories.map((c2) => <li key={c2.name}><div className="flex justify-between text-sm"><span className="font-medium">{c2.name}</span><span className="text-muted-foreground">{aed(c2.revenue)}</span></div><div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-success" style={{ width: `${(c2.revenue / (d.topCategories[0]?.revenue || 1)) * 100}%` }} /></div></li>)}</ul> : <Empty title="No category sales yet" />}
        </Panel>
        <Panel title="New Customers" icon={<UserPlus className="h-5 w-5 text-info" />}>
          {d?.recentCustomers.length ? <ul className="space-y-3">{d.recentCustomers.map((u: any) => <li key={u.id} className="flex items-center gap-3"><Tone tone="blue" className="h-9 w-9 rounded-full text-sm font-bold">{(u.full_name || '?')[0]}</Tone><div className="min-w-0"><p className="truncate text-sm font-semibold">{u.full_name || 'Unnamed customer'}</p><p className="text-xs text-muted-foreground">{fmtDate(u.created_at)}</p></div></li>)}</ul> : <Empty title="No registrations yet" />}
        </Panel>
        <Panel title="Recent Activities" icon={<Activity className="h-5 w-5 text-primary" />} action={<Link to="/admin/activity" className="text-sm font-medium text-primary">View all →</Link>}>
          {d?.activity.length ? <ul className="space-y-3">{d.activity.map((a: any) => <li key={a.id} className="text-sm"><p className="font-medium">{a.action} <span className="text-muted-foreground">{a.target}</span></p><p className="text-xs text-muted-foreground">{a.actor_email} · {fmtDate(a.created_at)}</p></li>)}</ul> : <Empty title="No admin activity yet" />}
        </Panel>
      </div>
    </div>
  );
}
