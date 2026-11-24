import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ExternalLink, Mail, MessageCircle, Send } from 'lucide-react';
import { PageHeader, Panel, Field } from '@/components/admin/kit';
import { useSetting, SaveBar, TableSkeleton } from '@/components/admin/settings-form';
import { getCommunicationStatus } from '@/lib/admin/inquiries.functions';
import { BUSINESS_CONTACT, COMMUNICATION_DEFAULTS, whatsappDigits, whatsappLink } from '@/lib/business-contact';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/admin/communication')({ head: () => ({ meta: [{ title: 'Contact & Communication Settings | Captain Marine Admin' }, { name: 'description', content: 'Manage the official Captain Marine email, WhatsApp button and notification channels.' }, { property: 'og:title', content: 'Contact & Communication Settings | Captain Marine Admin' }, { property: 'og:description', content: 'Central contact settings for the whole website.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }), component: Communication });

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-start justify-between gap-4 rounded-lg border p-3"><span className="min-w-0"><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span><Switch aria-label={label} checked={checked} onCheckedChange={onChange} className="shrink-0" /></label>;
}

function Communication() {
  const s = useSetting<Record<string, any>>('contact', { ...BUSINESS_CONTACT, ...COMMUNICATION_DEFAULTS });
  const statusFn = useServerFn(getCommunicationStatus);
  const status = useQuery({ queryKey: ['admin', 'communication-status'], queryFn: () => statusFn() });
  if (s.loading || !s.value) return <TableSkeleton />;
  const v = s.value, digits = whatsappDigits(String(v['whatsapp'] ?? ''));
  return <div className="space-y-6">
    <PageHeader title="Contact & Communication Settings" subtitle="One place for the email and WhatsApp details used across the whole website." crumbs={[{ label: 'Contact & Communication' }]} />
    <Panel title="Email" icon={<Mail className="h-4 w-4" />}><div className="grid gap-4">
      <Field label="Official company email" hint="Shown on every page and used for form notifications and admin password/username recovery emails."><Input aria-label="Official company email" type="email" value={v['email'] ?? ''} onChange={e => s.set('email', e.target.value)} /></Field>
      <Toggle label="Show email contact links" hint="Turn off to hide email links on the website." checked={v['email_links_enabled'] !== false} onChange={x => s.set('email_links_enabled', x)} />
      <p className="text-sm text-muted-foreground">Form notifications: {status.isLoading ? 'checking…' : status.data?.smtp ? <Badge>Email sending is set up</Badge> : <Badge variant="outline">Sent from your cPanel website (its email account) — not available in this preview</Badge>}</p>
    </div></Panel>
    <Panel title="WhatsApp" icon={<MessageCircle className="h-4 w-4" />}><div className="grid gap-4">
      <Field label="WhatsApp number" hint="UAE local (0555538760) or international (+971555538760)."><Input aria-label="WhatsApp number" value={v['whatsapp'] ?? ''} onChange={e => s.set('whatsapp', e.target.value)} /></Field>
      <Toggle label="Floating WhatsApp button" hint="Round button fixed at the bottom of every page." checked={v['whatsapp_float_enabled'] !== false} onChange={x => s.set('whatsapp_float_enabled', x)} />
      <Toggle label="Popup message" hint="Small message bubble next to the button." checked={v['whatsapp_popup_enabled'] !== false} onChange={x => s.set('whatsapp_popup_enabled', x)} />
      <Field label="Button position" hint="Which bottom corner of the screen the button sits in."><div className="flex gap-2">{(['right', 'left'] as const).map(pos => <Button key={pos} type="button" size="sm" variant={(v['whatsapp_position'] ?? 'right') === pos ? 'default' : 'outline'} onClick={() => s.set('whatsapp_position', pos)}>{pos === 'right' ? 'Bottom right' : 'Bottom left'}</Button>)}</div></Field>
      <Field label="Popup title"><Input aria-label="Popup title" maxLength={60} value={v['whatsapp_popup_title'] ?? ''} onChange={e => s.set('whatsapp_popup_title', e.target.value)} /></Field>
      <Field label="Popup message text"><Textarea aria-label="Popup message text" maxLength={200} value={v['whatsapp_popup_message'] ?? ''} onChange={e => s.set('whatsapp_popup_message', e.target.value)} /></Field>
      <Field label="Greeting message (optional)" hint="Pre-filled in WhatsApp when a customer opens the chat."><Textarea aria-label="Greeting message" maxLength={300} value={v['whatsapp_greeting'] ?? ''} onChange={e => s.set('whatsapp_greeting', e.target.value)} /></Field>
      {digits && <Button variant="outline" asChild className="w-fit"><a href={whatsappLink(digits, String(v['whatsapp_greeting'] ?? '').trim())} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Test WhatsApp link</a></Button>}
    </div></Panel>
    <Panel title="Telegram" icon={<Send className="h-4 w-4" />}><p className="text-sm text-muted-foreground">Order alerts keep using the existing Telegram connection — nothing here changes it. Status: {status.isLoading ? 'checking…' : status.data?.telegram ? <Badge>Connected</Badge> : <Badge variant="outline">Not connected on this server</Badge>}</p></Panel>
    <SaveBar busy={s.busy} onSave={s.submit} />
  </div>;
}
