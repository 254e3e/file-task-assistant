import { useMemo, useState } from 'react';
import { sortedBrandNames, matchingBrandNames } from '@/lib/brand-assignment';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function BrandSelector({ brands, value, onChange, label = 'Brand', disabled = false }: { brands: string[]; value: string; onChange: (value: string) => void; label?: string; disabled?: boolean }) {
  const [search, setSearch] = useState('');
  const names = useMemo(() => sortedBrandNames(brands, value), [brands, value]);
  const matches = matchingBrandNames(names, search);
  return <div className="min-w-0 space-y-2">
    <div className="flex gap-2"><Input aria-label={`Search ${label.toLowerCase()}`} placeholder="Search brands" value={search} disabled={disabled} onChange={e => setSearch(e.target.value)} />{search && <Button type="button" variant="outline" disabled={disabled} onClick={() => setSearch('')}>Clear search</Button>}</div>
    <Select value={value || '__none'} disabled={disabled} onValueChange={v => { onChange(v === '__none' ? '' : v); setSearch(''); }}><SelectTrigger aria-label={label}><SelectValue placeholder="Choose brand">{value || 'No brand'}</SelectValue></SelectTrigger><SelectContent><SelectItem value="__none">No brand</SelectItem>{matches.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select>
    {search && !matches.length && <p role="status" className="text-sm text-muted-foreground">No brands found</p>}
  </div>;
}