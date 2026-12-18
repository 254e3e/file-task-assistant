import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { changeProductBrand } from '@/lib/admin/store-admin.functions';
import { upsertInCatalog, refreshLater } from '@/lib/admin/catalog-cache';
import { sortedBrandNames } from '@/lib/brand-assignment';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Row = Record<string, any>;
export function BrandAddedProducts({ brand, products, brands, disabled, onMoved, onMoving }: { brand: { id?: string; name: string }; products: Row[]; brands: Row[]; disabled: boolean; onMoved: (id: string) => void; onMoving: (pending: boolean) => void }) {
  const qc = useQueryClient();
  const change = useServerFn(changeProductBrand);
  const [targets, setTargets] = useState<Record<string, string>>({});
  const names = useMemo(() => sortedBrandNames(brands.map(b => String(b['name']))), [brands]);
  const options = names.flatMap(name => { const b = brands.find(b => b['name'] === name); return b && b['id'] !== brand.id ? [{ id: String(b['id']), name }] : []; });
  const assigned = brand.id ? products.filter(p => p['brand'] === brand.name) : [];
  const mutation = useMutation({
    mutationFn: (input: { data: { productId: string; fromBrandId: string; toBrandId: string } }) => change(input),
    onMutate: () => onMoving(true),
    onSettled: () => onMoving(false),
    onSuccess: (result, variables) => {
      upsertInCatalog(qc, 'products', result.item);
      onMoved(variables.data.productId);
      refreshLater(qc, ['admin', 'catalog']);
      toast.success('Product brand updated');
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return <fieldset className="space-y-3 rounded-lg border p-3" disabled={disabled || mutation.isPending}>
    <legend className="px-1 text-sm font-semibold">Added Products ({assigned.length})</legend>
    <p className="text-xs text-muted-foreground">Currently assigned to {brand.name || 'this brand'}. Choose another brand and save each change separately.</p>
    {!assigned.length ? <p className="text-sm text-muted-foreground">No products assigned to this brand.</p> : <div className="max-h-96 space-y-3 overflow-y-auto">{assigned.map(p => { const id = String(p['id']); return <article key={id} aria-label={`Added product ${p['sku'] || p['name']}`} className="space-y-2 rounded-md border p-3">
      <div className="flex items-center gap-3">{p['image_url'] && <img src={p['image_url']} alt="" width="48" height="48" loading="lazy" className="h-12 w-12 shrink-0 rounded object-contain" />}<div className="min-w-0"><p className="text-sm font-medium">{p['name']}</p><p className="text-xs text-muted-foreground">{p['sku'] || id} · {p['brand']}</p></div></div>
      <div className="flex items-center gap-2"><Select value={targets[id] ?? ''} disabled={disabled || mutation.isPending} onValueChange={target => setTargets(old => ({ ...old, [id]: target }))}><SelectTrigger className="min-w-0 flex-1" aria-label={`New brand for ${p['sku'] || p['name']}`}><SelectValue placeholder="Choose new brand" /></SelectTrigger><SelectContent>{options.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent></Select><Button type="button" size="sm" disabled={disabled || mutation.isPending || !targets[id]} onClick={() => mutation.mutate({ data: { productId: id, fromBrandId: String(brand.id), toBrandId: targets[id]! } })}>Save change</Button></div>
    </article>; })}</div>}
  </fieldset>;
}