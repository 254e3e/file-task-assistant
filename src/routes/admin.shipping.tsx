import { createFileRoute } from '@tanstack/react-router';
import { Field, PageHeader, Panel } from '@/components/admin/kit';
import { SaveBar, TableSkeleton, useSetting } from '@/components/admin/settings-form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export const Route = createFileRoute('/admin/shipping')({
  head: () => ({ meta: [{ title: 'Shipping | Captain Marine Admin' }, { name: 'description', content: 'Delivery charges, pickup and VAT.' }, { property: 'og:title', content: 'Shipping | Captain Marine Admin' }, { property: 'og:description', content: 'Delivery charges, pickup and VAT.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Shipping,
});

const methods = [['delivery', 'UAE Delivery'], ['pickup', 'Store Pickup'], ['international', 'International Shipping']] as const;
function Shipping() {
  const s = useSetting<Record<string, any>>('shipping', { delivery_fee: 35, free_delivery_threshold: 1000, free_delivery_enabled: true, delivery_enabled: true, pickup_enabled: true, international_enabled: true, international_fee: 0, pickup_fee: 0, vat_rate: 5 });
  if (s.loading) return <TableSkeleton />;
  const v = s.value;
  if (!v) return <TableSkeleton />;
  return (
    <div>
      <PageHeader title="Shipping & Tax" subtitle="Checkout uses these charges for every new order." crumbs={[{ label: 'Shipping' }]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Charges">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="UAE delivery charge (AED)"><Input type="number" min="0" value={v['delivery_fee']} onChange={(e) => s.set('delivery_fee', Number(e.target.value))} /></Field>
            <Field label="Free delivery from (AED)" hint="Orders at or above this pay no delivery"><Input type="number" min="0" value={v['free_delivery_threshold']} onChange={(e) => s.set('free_delivery_threshold', Number(e.target.value))} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v['free_delivery_enabled'] !== false} onChange={(e) => s.set('free_delivery_enabled', e.target.checked)} /> Enable free UAE delivery threshold</label>
            <Field label="Store pickup charge (AED)"><Input type="number" min="0" value={v['pickup_fee']} onChange={(e) => s.set('pickup_fee', Number(e.target.value))} /></Field>
            <Field label="International shipping rate (AED; quotation)" hint="Saved for international quotations; final delivery is confirmed separately."><Input type="number" min="0" value={v['international_fee'] ?? 0} onChange={(e) => s.set('international_fee', Number(e.target.value))} /></Field>
            <p className="text-sm text-muted-foreground">VAT is managed in Tax / VAT Management.</p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">International orders are always confirmed by quotation before dispatch.</p>
        </Panel>
        <Panel title="What customers see">
          <div className="space-y-4">{methods.map(([k, label]) => (
            <div key={k} className="grid gap-2 rounded-xl border p-3">
              <Field label={`${label} — name`}><Input value={v[`${k}_label`] ?? ''} onChange={(e) => s.set(`${k}_label`, e.target.value)} /></Field>
              <Field label="Description"><Textarea rows={2} value={v[`${k}_description`] ?? ''} onChange={(e) => s.set(`${k}_description`, e.target.value)} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v[`${k}_enabled`] !== false} onChange={(e) => s.set(`${k}_enabled`, e.target.checked)} /> Available to customers</label>
            </div>))}</div>
        </Panel>
      </div>
      <SaveBar busy={s.busy} onSave={s.submit} />
    </div>
  );
}
