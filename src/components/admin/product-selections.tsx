import { memo, useDeferredValue, useMemo, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ImageUpload } from './image-upload';
import { ArrowUp, ArrowDown, Trash2, Plus, X } from 'lucide-react';
export const ProductSelections = memo(function ProductSelections({label, options, value, onChange, enhanced = false}:{label:string; options:{id:string;name:string;sku?:string;image?:string}[];value:string[];onChange:(v:string[])=>void;enhanced?:boolean}) {
  const [q,setQ]=useState('');
  const [limit,setLimit]=useState(24);
  const selected = useMemo(() => new Set(value), [value]);
  const term = useDeferredValue(q.trim().toLowerCase());
  const matches = useMemo(() => options.filter(o=>`${o.name} ${o.sku ?? ''}`.toLowerCase().includes(term)), [options, term]);
  const visible = enhanced ? [...matches].sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id))).slice(0,limit) : matches;
  return <fieldset className="space-y-3 sm:col-span-2"><legend className="text-sm font-medium">{label}</legend>
    {enhanced && value.length > 0 && <div className="grid gap-2 sm:grid-cols-2" aria-label={`Selected ${label}`}>{[...selected].map(id=>{const item=options.find(o=>o.id===id);return <div key={id} className="flex min-w-0 items-center gap-2 rounded-md border bg-secondary/40 p-2">{item?.image && <img src={item.image} alt="" className="h-9 w-9 shrink-0 rounded object-contain"/>}<span className="min-w-0 flex-1 break-words text-sm">{item?.name ?? 'Unavailable selection'}</span><Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label={`Remove ${label}: ${item?.name ?? id}`} title={`Remove ${item?.name ?? 'selection'}`} onClick={()=>onChange(value.filter(v=>v!==id))}><X className="h-4 w-4"/></Button></div>;})}</div>}
    <Input aria-label={`Search ${label}`} placeholder={enhanced && options.some(o=>o.sku)?'Search name or SKU…':'Search…'} value={q} onChange={e=>{setQ(e.target.value);setLimit(24);}}/>
    <div className="grid max-h-56 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">{visible.map(o=><label key={o.id} className="flex min-w-0 items-center gap-2 text-sm"><Checkbox aria-label={`${label}: ${o.name}`} checked={selected.has(o.id)} onCheckedChange={checked=>onChange(checked?[...new Set([...value,o.id])]:value.filter(id=>id!==o.id))}/>{enhanced && o.image && <img src={o.image} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded object-contain"/>}<span className="min-w-0 break-words">{o.name}{enhanced && o.sku && <span className="block text-xs text-muted-foreground">{o.sku}</span>}</span></label>)}{!visible.length && <p className="text-sm text-muted-foreground">No matches</p>}</div>
    {enhanced && matches.length>limit && <Button type="button" size="sm" variant="outline" onClick={()=>setLimit(limit+24)}><Plus className="h-4 w-4"/>Show more</Button>}
  </fieldset>;
});
export function ProductGallery({value,onChange}:{value:string[];onChange:(v:string[])=>void}) {
  const move=(i:number,d:number)=>{const next=[...value],a=next[i],b=next[i+d];if(a===undefined||b===undefined)return;next[i]=b;next[i+d]=a;onChange(next);};
  return <fieldset className="space-y-3 sm:col-span-2"><legend className="text-sm font-medium">Gallery images</legend>{value.map((url,i)=><div key={i} className="space-y-2 rounded-lg border p-3"><ImageUpload product value={url} onChange={v=>onChange(value.map((x,j)=>j===i?v:x))}/><div className="flex justify-end gap-1"><Button type="button" size="icon" variant="ghost" title="Move image up" disabled={!i} onClick={()=>move(i,-1)}><ArrowUp/></Button><Button type="button" size="icon" variant="ghost" title="Move image down" disabled={i===value.length-1} onClick={()=>move(i,1)}><ArrowDown/></Button><Button type="button" size="icon" variant="ghost" title="Remove gallery image" onClick={()=>onChange(value.filter((_,j)=>j!==i))}><Trash2/></Button></div></div>)}<Button type="button" variant="outline" disabled={value.length>=30} onClick={()=>onChange([...value,''])}><Plus/>Add gallery image</Button></fieldset>;
}