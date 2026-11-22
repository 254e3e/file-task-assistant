import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { getMyAdminLogin, saveMyAdminLogin } from '@/lib/admin/login.functions';
import { Field, Panel } from './kit';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

function PasswordField({ label, value, onChange, required = false }: { label: string; value: string; onChange: (value: string) => void; required?: boolean }) {
  const [visible, setVisible] = useState(false);
  return <div className="relative"><Input aria-label={label} required={required} type={visible ? 'text' : 'password'} autoComplete={required ? 'current-password' : 'new-password'} minLength={required ? undefined : 8} value={value} onChange={e => onChange(e.target.value)} className="pr-12" /><Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-10 w-10" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible} title={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button></div>;
}

export function LoginSettings() {
  const get = useServerFn(getMyAdminLogin), save = useServerFn(saveMyAdminLogin);
  const q = useQuery({ queryKey: ['admin', 'own-login'], queryFn: () => get() });
  const [username, setUsername] = useState<string | null>(null), [current, setCurrent] = useState(''), [next, setNext] = useState(''), [busy, setBusy] = useState(false);
  return <Panel title="My administrator login"><form className="grid gap-4 sm:grid-cols-2" onSubmit={async e => {
    e.preventDefault(); setBusy(true);
    try {
      await save({ data: { username: username ?? q.data?.username ?? '', current_password: current, new_password: next } });
      setCurrent(''); setNext(''); await q.refetch(); toast.success(next ? 'Password changed and verified' : 'Login updated');
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }}><Field label="Username"><Input aria-label="Admin username" required value={username ?? q.data?.username ?? ''} placeholder="Your username" onChange={e => setUsername(e.target.value)} /></Field><Field label="Current password"><PasswordField label="Current admin password" required value={current} onChange={setCurrent} /></Field><Field label="New password (optional)"><PasswordField label="New admin password" value={next} onChange={setNext} /></Field><div className="self-end"><Button disabled={busy || q.isLoading}>Save login</Button></div>{q.error && <p role="alert" className="text-sm text-destructive">Unable to load login settings.</p>}</form></Panel>;
}