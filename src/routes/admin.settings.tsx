import { createFileRoute } from '@tanstack/react-router';
import { Field, PageHeader, Panel } from '@/components/admin/kit';
import { SaveBar, TableSkeleton, useSetting } from '@/components/admin/settings-form';
import { ImageUpload } from '@/components/admin/image-upload';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { WatermarkPanel } from '@/components/admin/watermark-panel';
import { BUSINESS_CONTACT } from '@/lib/business-contact';
import { LoginSettings } from '@/components/admin/login-settings';
import { maintenanceDefaults, maintenanceSchema, renderMaintenance, type MaintenanceSettings } from '@/lib/maintenance';

export const Route = createFileRoute('/admin/settings')({
  head: () => ({ meta: [{ title: 'Store Settings | Captain Marine Admin' }, { name: 'description', content: 'Contact details, home banner, announcement and collections.' }, { property: 'og:title', content: 'Store Settings | Captain Marine Admin' }, { property: 'og:description', content: 'Contact details, home banner, announcement and collections.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  validateSearch: (search: Record<string, unknown>): { tab?: string } => (typeof search['tab'] === 'string' && search['tab'] ? { tab: search['tab'] } : {}),
  component: Settings,
});

function Settings() {
  const { tab } = Route.useSearch();
  return (
    <div>
      <PageHeader title="Store Settings" crumbs={[{ label: 'Store Settings' }]} />
      <Tabs key={tab ?? 'contact'} defaultValue={tab ?? 'contact'}>
        <TabsList className="mb-4 h-auto flex-wrap"><TabsTrigger value="contact">Contact & Email</TabsTrigger><TabsTrigger value="hero">Home banner</TabsTrigger><TabsTrigger value="announce">Announcement bar</TabsTrigger><TabsTrigger value="collections">Home collections</TabsTrigger><TabsTrigger value="maintenance">Maintenance</TabsTrigger><TabsTrigger value="watermark">Watermark</TabsTrigger></TabsList>
        <TabsContent value="contact"><Contact /></TabsContent>
        <TabsContent value="hero"><Hero /></TabsContent>
        <TabsContent value="announce"><Announcement /></TabsContent>
        <TabsContent value="collections"><Collections /></TabsContent>
        <TabsContent value="maintenance"><Maintenance /></TabsContent>
        <TabsContent value="watermark"><WatermarkPanel showHeader={false} /></TabsContent>
      </Tabs>
      <div className="mt-6"><LoginSettings /></div>
    </div>
  );
}

function Maintenance() {
  const s = useSetting<MaintenanceSettings>('maintenance', maintenanceDefaults);
  if (s.loading || !s.value) return <TableSkeleton />;
  const value = s.value;
  return <div className="space-y-6"><Panel title="Website maintenance"><div className="space-y-5">
    <div className="flex items-center justify-between gap-4 rounded-xl border p-4"><div><label htmlFor="maintenance-enabled" className="font-semibold">Enable Maintenance mode</label><p className="mt-1 text-sm text-muted-foreground">Visitors see the maintenance page. Admin stays open so you can turn it off.</p></div><Switch id="maintenance-enabled" checked={value.enabled} onCheckedChange={enabled => s.set('enabled', enabled)} /></div>
    <p className="text-sm text-muted-foreground">Changes take effect only after Save changes. Existing orders, products and customer accounts are not changed.</p>
    <Field label="Maintenance heading"><Input aria-label="Maintenance heading" maxLength={120} value={value.title} onChange={e => s.set('title', e.target.value)} /></Field>
    <Field label="Maintenance message"><Textarea aria-label="Maintenance message" maxLength={600} rows={4} value={value.message} onChange={e => s.set('message', e.target.value)} /></Field>
    <SaveBar busy={s.busy || !maintenanceSchema.safeParse(value).success} onSave={s.submit} />
  </div></Panel><Panel title="Visitor page preview"><iframe title="Maintenance page preview" sandbox="" srcDoc={renderMaintenance(value)} className="h-[650px] w-full rounded-xl border" /></Panel></div>;
}

function Contact() {
  const s = useSetting<Record<string, any>>('contact', BUSINESS_CONTACT);
  if (s.loading || !s.value) return <TableSkeleton />;
  const v = s.value;
  return <div className="space-y-6"><Panel title="Business contact & email destinations"><div className="grid gap-4 sm:grid-cols-2">
    <Field label="Public website address"><Input aria-label="Public website address" type="url" value={v['public_url'] ?? BUSINESS_CONTACT.public_url} onChange={e=>s.set('public_url', e.target.value)} /></Field>
    <Field label="Phone"><Input value={v['phone'] ?? ''} onChange={(e) => s.set('phone', e.target.value)} /></Field>
    <Field label="WhatsApp — all website support links"><Input aria-label="Business WhatsApp" value={v['whatsapp'] ?? ''} onChange={(e) => s.set('whatsapp', e.target.value)} /></Field>
    <Field label="Contact, quotation & support email"><Input aria-label="Business enquiry email" type="email" value={v['email'] ?? ''} onChange={(e) => s.set('email', e.target.value)} /></Field>
    <Field label="Owner new-order notification email"><Input aria-label="Order notification email" type="email" value={v['owner_email'] ?? v['email'] ?? ''} onChange={(e) => s.set('owner_email', e.target.value)} /></Field>
    <Field label="Business address" className="sm:col-span-2"><Textarea aria-label="Business address" rows={5} value={v['address'] ?? ''} onChange={(e) => s.set('address', e.target.value)} /></Field>
    <Field label="Opening hours" className="sm:col-span-2"><Textarea rows={3} value={v['hours'] ?? ''} onChange={(e) => s.set('hours', e.target.value)} /></Field>
  </div><SaveBar busy={s.busy} onSave={s.submit} /></Panel>
  <Panel title="Order email setup"><dl className="space-y-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt>Customer order received</dt><dd className="text-muted-foreground">Sender setup pending</dd></div><div className="flex flex-wrap justify-between gap-2"><dt>Owner new order alert</dt><dd className="text-muted-foreground">Sender setup pending</dd></div><div className="flex flex-wrap justify-between gap-2"><dt>Customer pending → confirmed</dt><dd className="text-muted-foreground">Sender setup pending</dd></div></dl></Panel></div>;
}

function Hero() {
  const s = useSetting<Record<string, any>>('hero', {});
  if (s.loading) return <TableSkeleton />;
  const v = s.value!;
  return <Panel><div className="grid gap-4 sm:grid-cols-2">
    <Field label="Small top line"><Input value={v['eyebrow'] ?? ''} onChange={(e) => s.set('eyebrow', e.target.value)} /></Field>
    <Field label="Button text"><Input value={v['button'] ?? ''} onChange={(e) => s.set('button', e.target.value)} /></Field>
    <Field label="Title"><Input value={v['title'] ?? ''} onChange={(e) => s.set('title', e.target.value)} /></Field>
    <Field label="Highlighted word"><Input value={v['accent'] ?? ''} onChange={(e) => s.set('accent', e.target.value)} /></Field>
    <Field label="Text" className="sm:col-span-2"><Textarea rows={2} value={v['text'] ?? ''} onChange={(e) => s.set('text', e.target.value)} /></Field>
    <Field label="Background image" className="sm:col-span-2"><ImageUpload value={v['image'] ?? ''} onChange={(u) => s.set('image', u)} /></Field>
  </div><SaveBar busy={s.busy} onSave={s.submit} /></Panel>;
}

function Announcement() {
  const s = useSetting<Record<string, any>>('announcement', { enabled: false, text: '' });
  if (s.loading) return <TableSkeleton />;
  const v = s.value!;
  return <Panel><div className="space-y-4">
    <label className="flex items-center gap-3 text-sm font-medium"><Switch checked={!!v['enabled']} onCheckedChange={(c) => s.set('enabled', c)} />Show an orange bar at the top of every page</label>
    <Field label="Message"><Input maxLength={200} value={v['text'] ?? ''} onChange={(e) => s.set('text', e.target.value)} placeholder="Free UAE delivery on orders over AED 1,000" /></Field>
  </div><SaveBar busy={s.busy} onSave={s.submit} /></Panel>;
}

function Collections() {
  const s = useSetting<any[]>('home_collections', []);
  if (s.loading) return <TableSkeleton />;
  const list = (s.value ?? []) as any[];
  const setList = (next: any[]) => s.setValue(next);
  const upd = (i: number, k: string, val: string) => setList(list.map((x, j) => (j === i ? { ...x, [k]: val } : x)));
  return <Panel><div className="space-y-4">
    {list.map((c, i) => (
      <div key={i} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
        <Field label="Title"><Input value={c.title ?? ''} onChange={(e) => upd(i, 'title', e.target.value)} /></Field>
        <Field label="Category link name"><Input value={c.category ?? ''} onChange={(e) => upd(i, 'category', e.target.value)} /></Field>
        <Field label="Text"><Input value={c.text ?? ''} onChange={(e) => upd(i, 'text', e.target.value)} /></Field>
        <Field label="Button"><Input value={c.button ?? ''} onChange={(e) => upd(i, 'button', e.target.value)} /></Field>
        <Field label="Image" className="sm:col-span-2"><ImageUpload value={c.image ?? ''} onChange={(u) => upd(i, 'image', u)} /></Field>
        <button type="button" className="text-left text-sm text-destructive sm:col-span-2" onClick={() => setList(list.filter((_, j) => j !== i))}>Remove this slide</button>
      </div>))}
    <button type="button" className="text-sm font-semibold text-primary" onClick={() => setList([...list, { title: '', text: '', image: '', category: '', button: 'View The Collection' }])}>+ Add slide</button>
  </div><SaveBar busy={s.busy} onSave={() => s.submit()} /></Panel>;
}
