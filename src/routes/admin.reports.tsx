import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { BarChart3, Download, ShoppingBag, TicketPercent } from 'lucide-react';
import { getReport } from '@/lib/admin/store-admin.functions';
import { Empty, PageHeader, Panel, StatCard, TableSkeleton, aed, downloadCsv } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export const Route = createFileRoute('/admin/reports')({
  head: () => ({ meta: [{ title: 'Reports | Captain Marine Admin' }, { name: 'description', content: 'Sales, product, category and coupon reports.' }, { property: 'og:title', content: 'Reports | Captain Marine Admin' }, { property: 'og:description', content: 'Sales, product, category and coupon reports.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Reports,
});

const day = (d: Date) => d.toISOString().slice(0, 10);
function Reports() {
  const [from, setFrom] = useState(day(new Date(Date.now() - 29 * 864e5))); const [to, setTo] = useState(day(new Date())); const [group, setGroup] = useState<'day' | 'month'>('day');
  const fn = useServerFn(getReport);
  const q = useQuery({ queryKey: ['admin', 'report', from, to, group], queryFn: () => fn({ data: { from: `${from}T00:00:00Z`, to: `${to}T23:59:59Z`, group } }) });
  const r = q.data;
  const Table = ({ title, rows, cols, file }: { title: string; rows: any[]; cols: [string, string, ((v: any) => string)?][]; file: string }) => (
    <Panel title={title} action={<Button size="sm" variant="outline" onClick={() => downloadCsv(file, rows)}><Download className="h-4 w-4" />CSV</Button>}>
      {!rows.length ? <Empty title="Nothing in this period" /> : <div className="max-h-96 overflow-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs uppercase text-muted-foreground">{cols.map(([, l]) => <th key={l} className="p-2">{l}</th>)}</tr></thead>
        <tbody>{rows.map((x, i) => <tr key={i} className="border-b">{cols.map(([k, l, f]) => <td key={l} className="p-2">{f ? f(x[k]) : x[k]}</td>)}</tr>)}</tbody></table></div>}
    </Panel>
  );
  return (
    <div>
      <PageHeader title="Reports" subtitle="Cancelled, returned and refunded orders are left out." crumbs={[{ label: 'Reports' }]} actions={<><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" /><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" /><Select value={group} onValueChange={(v) => setGroup(v as any)}><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="day">By day</SelectItem><SelectItem value="month">By month</SelectItem></SelectContent></Select></>} />
      {q.isLoading || !r ? <TableSkeleton /> : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Sales" value={aed(r.totals.sales)} tone="green" icon={<BarChart3 className="h-5 w-5" />} />
            <StatCard label="Orders" value={r.totals.orders} tone="blue" icon={<ShoppingBag className="h-5 w-5" />} />
            <StatCard label="Coupon discounts" value={aed(r.totals.discount)} tone="orange" icon={<TicketPercent className="h-5 w-5" />} />
          </div>
          <Table title="Sales by period" file="sales.csv" rows={r.periods} cols={[['period', 'Period'], ['orders', 'Orders'], ['sales', 'Sales', aed], ['discount', 'Discount', aed], ['shipping', 'Shipping', aed], ['vat', 'VAT', aed]]} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Table title="Best-selling products" file="products-sales.csv" rows={r.products} cols={[['name', 'Product'], ['qty', 'Qty'], ['revenue', 'Revenue', aed]]} />
            <Table title="Sales by category" file="category-sales.csv" rows={r.categories} cols={[['name', 'Category'], ['qty', 'Qty'], ['revenue', 'Revenue', aed]]} />
            <Table title="Coupon use" file="coupons.csv" rows={r.coupons} cols={[['code', 'Code'], ['uses', 'Uses'], ['discount', 'Discount', aed]]} />
            <Table title="Low / out of stock" file="stock.csv" rows={r.lowStock} cols={[['name', 'Product'], ['sku', 'SKU'], ['stock', 'Stock']]} />
          </div>
        </div>
      )}
    </div>
  );
}
