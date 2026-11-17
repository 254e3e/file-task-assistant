import { useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { getCatalog } from '@/lib/admin/admin.functions';
import { saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/admin/kit';

/** Loads one store setting, lets the page edit it, and saves it back so the website updates. */
export function useSetting<T extends Record<string, any> | any[]>(key: string, fallback: T) {
  const fn = useServerFn(getCatalog); const save = useServerFn(saveCatalogItem); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'catalog'], queryFn: () => fn(), staleTime: 10000 });
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => { if (q.data && value === null) setValue(Array.isArray(fallback) ? (q.data.settings[key] ?? fallback) : { ...fallback, ...(q.data.settings[key] ?? {}) }); }, [q.data]);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await save({ data: { kind: 'site_settings', data: { key, value } } }); toast.success('Saved — the website uses it now'); qc.invalidateQueries({ queryKey: ['admin', 'catalog'] }); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const set = (k: string, v: unknown) => setValue((x) => ({ ...(x as any), [k]: v }));
  return { value, set, setValue, submit, busy, loading: q.isLoading || value === null };
}

export function SaveBar({ busy, onSave, children }: { busy: boolean; onSave: () => void; children?: ReactNode }) {
  return <div className="mt-4 flex justify-end gap-2">{children}<Button onClick={onSave} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save changes</Button></div>;
}
export { TableSkeleton };
