import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Loader2, Mail, Send } from 'lucide-react';
import { PageHeader, Panel, Field, TableSkeleton } from '@/components/admin/kit';
import { getNotificationSettings, saveNotificationSettings, testEmailNotification, testTelegramNotification } from '@/lib/admin/notification-settings.functions';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/admin/notification-settings')({ head: () => ({ meta: [{ title: 'Notification Settings | Captain Marine Admin' }, { name: 'description', content: 'Telegram and email notification settings.' }, { property: 'og:title', content: 'Notification Settings | Captain Marine Admin' }, { property: 'og:description', content: 'Telegram and email notification settings.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }), component: NotificationSettingsPage });

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-start justify-between gap-4 rounded-lg border p-3"><span className="min-w-0"><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span><Switch aria-label={label} checked={checked} onCheckedChange={onChange} className="shrink-0" /></label>;
}

function NotificationSettingsPage() {
  const getFn = useServerFn(getNotificationSettings), saveFn = useServerFn(saveNotificationSettings), tgFn = useServerFn(testTelegramNotification), mailFn = useServerFn(testEmailNotification);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'notification-settings'], queryFn: () => getFn() });
  const [v, setV] = useState<any>(null); const [clear, setClear] = useState<{ bot_token?: boolean | undefined; smtp_password?: boolean | undefined }>({});
  useEffect(() => { if (q.data && !v) setV(q.data.settings); }, [q.data, v]);
  const save = useMutation({ mutationFn: () => saveFn({ data: { telegram: { enabled: v.telegram.enabled, order_alerts: v.telegram.order_alerts, bot_token: v.telegram.bot_token, chat_id: v.telegram.chat_id }, email: { enabled: v.email.enabled, order_alerts: v.email.order_alerts, contact_alerts: v.email.contact_alerts, business_email: v.email.business_email, smtp_host: v.email.smtp_host, smtp_port: Number(v.email.smtp_port) || 465, smtp_user: v.email.smtp_user, smtp_password: v.email.smtp_password, encryption: v.email.encryption, from_email: v.email.from_email }, clear } }), onSuccess: (r) => { setV(r.settings); setClear({}); qc.invalidateQueries({ queryKey: ['admin', 'notification-settings'] }); toast.success('Notification settings saved'); }, onError: (e: Error) => toast.error(e.message.includes('[') ? 'Please check the highlighted values.' : e.message) });
  const tg = useMutation({ mutationFn: () => tgFn(), onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(r.message)) });
  const mail = useMutation({ mutationFn: () => mailFn(), onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(r.message)) });
  if (q.isLoading || !v) return <TableSkeleton />;
  const set = (group: 'telegram' | 'email', key: string, value: unknown) => setV({ ...v, [group]: { ...v[group], [key]: value } });
  const fb = q.data?.fallback;
  return <div className="space-y-6 pb-24">
    <PageHeader title="Notification Settings" subtitle="Choose where new order and contact form alerts are sent. Save first, then use the test buttons." crumbs={[{ label: 'Notification Settings' }]} />
    <Panel title="Telegram" icon={<Send className="h-4 w-4" />}><div className="grid gap-4">
      <Toggle label="Telegram notifications" hint="Master switch for all Telegram alerts." checked={v.telegram.enabled} onChange={x => set('telegram', 'enabled', x)} />
      <Toggle label="Send new order alerts" hint="A message with full order details for every new order." checked={v.telegram.order_alerts} onChange={x => set('telegram', 'order_alerts', x)} />
      <Field label="Bot Token" hint={v.telegram.bot_token_saved && !clear.bot_token ? `Saved (${v.telegram.bot_token_hint}). Leave empty to keep it.` : fb?.telegram ? 'Empty: the current Telegram setup keeps working. Enter a token only to change the bot.' : 'From @BotFather, e.g. 123456789:ABC…'}><Input aria-label="Bot Token" type="password" autoComplete="off" value={v.telegram.bot_token} onChange={e => set('telegram', 'bot_token', e.target.value)} placeholder={v.telegram.bot_token_saved && !clear.bot_token ? '•••••••• (saved)' : ''} /></Field>
      {v.telegram.bot_token_saved && !clear.bot_token && <Button type="button" variant="ghost" size="sm" className="w-fit" onClick={() => setClear({ ...clear, bot_token: true })}>Remove saved token</Button>}
      <Field label="Chat ID" hint={fb?.telegram ? 'Empty: the current chat keeps receiving alerts.' : 'The chat, group or channel that receives alerts.'}><Input aria-label="Chat ID" value={v.telegram.chat_id} onChange={e => set('telegram', 'chat_id', e.target.value)} placeholder="-1001234567890" /></Field>
      <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={tg.isPending} onClick={() => tg.mutate()}>{tg.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Send test message</Button><span className="text-xs text-muted-foreground">Uses the saved settings.</span></div>
    </div></Panel>
    <Panel title="Email" icon={<Mail className="h-4 w-4" />}><div className="grid gap-4">
      <Toggle label="Email notifications" hint="Master switch for alert emails to the business email." checked={v.email.enabled} onChange={x => set('email', 'enabled', x)} />
      <Toggle label="New order emails" hint="Email the business when a new order arrives. Customer receipts are not affected." checked={v.email.order_alerts} onChange={x => set('email', 'order_alerts', x)} />
      <Toggle label="Contact form emails" hint="Email the business for contact, quote and other website forms." checked={v.email.contact_alerts} onChange={x => set('email', 'contact_alerts', x)} />
      <Field label="Business email address" hint="Where alerts are sent. Empty uses the official email from Contact & Communication."><Input aria-label="Business email address" type="email" value={v.email.business_email} onChange={e => set('email', 'business_email', e.target.value)} placeholder="info@captainmarineuae.com" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="SMTP host" hint={fb?.smtp ? 'Empty: your current mail server settings keep working.' : 'e.g. mail.captainmarineuae.com'}><Input aria-label="SMTP host" value={v.email.smtp_host} onChange={e => set('email', 'smtp_host', e.target.value)} /></Field>
        <Field label="Port" hint="465 for SSL, 587 for TLS."><Input aria-label="Port" type="number" min={1} max={65535} value={v.email.smtp_port} onChange={e => set('email', 'smtp_port', e.target.value)} /></Field>
        <Field label="Username"><Input aria-label="SMTP username" autoComplete="off" value={v.email.smtp_user} onChange={e => set('email', 'smtp_user', e.target.value)} /></Field>
        <Field label="Password" hint={v.email.smtp_password_saved && !clear.smtp_password ? 'Saved. Leave empty to keep it.' : ''}><Input aria-label="SMTP password" type="password" autoComplete="new-password" value={v.email.smtp_password} onChange={e => set('email', 'smtp_password', e.target.value)} placeholder={v.email.smtp_password_saved && !clear.smtp_password ? '•••••••• (saved)' : ''} /></Field>
        <Field label="Encryption"><div className="flex flex-wrap gap-2">{(['ssl', 'tls', 'none'] as const).map(x => <Button key={x} type="button" size="sm" variant={v.email.encryption === x ? 'default' : 'outline'} onClick={() => set('email', 'encryption', x)}>{x === 'ssl' ? 'SSL' : x === 'tls' ? 'TLS (STARTTLS)' : 'None'}</Button>)}</div></Field>
        <Field label="Sender email (optional)" hint="Empty uses the username."><Input aria-label="Sender email" type="email" value={v.email.from_email} onChange={e => set('email', 'from_email', e.target.value)} /></Field>
      </div>
      {v.email.smtp_password_saved && !clear.smtp_password && <Button type="button" variant="ghost" size="sm" className="w-fit" onClick={() => setClear({ ...clear, smtp_password: true })}>Remove saved password</Button>}
      <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={mail.isPending} onClick={() => mail.mutate()}>{mail.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Send test email</Button><Badge variant="outline">Email is sent from your cPanel website</Badge></div>
    </div></Panel>
    <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 p-3 backdrop-blur"><div className="mx-auto flex max-w-5xl justify-end"><Button disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Save settings</Button></div></div>
  </div>;
}
