import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { changeCatalogTrash, listCatalogTrash } from '@/lib/admin/catalog-trash.functions';
import { removeFromCatalog, refreshLater } from '@/lib/admin/catalog-cache';

export function CatalogBulk({kind,items,selected,setSelected}:{kind:'brands'|'categories';items:{id:string}[];selected:Set<string>;setSelected:(s:Set<string>)=>void}) {
  const [trash,setTrash]=useState(false), [busy,setBusy]=useState(false);
  const [restore,setRestore]=useState<Set<string>>(new Set());
  const [pending,setPending]=useState<{ids:string[];action:'trash'|'restore'}|null>(null);
  const list=useServerFn(listCatalogTrash), change=useServerFn(changeCatalogTrash), qc=useQueryClient();
  const query=useQuery({queryKey:['admin','catalog-trash',kind],queryFn:()=>list({data:{kind}}),enabled:trash});
  const execute=async()=>{
    if(!pending)return;setBusy(true);
    try { let count=0;for(let i=0;i<pending.ids.length;i+=100){const r=await change({data:{kind,action:pending.action,ids:pending.ids.slice(i,i+100)}});count+=r.count;if(pending.action==='trash')removeFromCatalog(qc,kind,r.ids);else qc.setQueryData<{id:string}[]>(['admin','catalog-trash',kind],old=>old?.filter(x=>!r.ids.includes(x.id)));}
      toast.success(`${count} ${kind} ${pending.action==='trash'?'moved to Trash':'restored'}`);setSelected(new Set());setRestore(new Set());setPending(null);
    } catch(e){toast.error((e as Error).message);} finally{setBusy(false);refreshLater(qc,['admin','catalog'],['admin','catalog-trash',kind]);}
  };
  return <div className="mb-5 space-y-3">
    <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold">{selected.size} selected</span><Button variant="outline" size="sm" disabled={busy || !items.length} onClick={()=>setSelected(new Set(items.map(r=>r.id)))}>Select all matching ({items.length})</Button><Button variant="ghost" size="sm" onClick={()=>setSelected(new Set())}>Clear selection</Button><Button variant="destructive" size="sm" disabled={!selected.size || busy} onClick={()=>setPending({action:'trash',ids:[...selected]})}><Trash2 className="h-4 w-4"/>Move to Trash</Button><Button variant="outline" size="sm" onClick={()=>setTrash(!trash)}><Trash2 className="h-4 w-4"/>{trash?'Close Trash':'Trash'}</Button></div>
    {trash && <section className="space-y-3 border-y py-4" aria-label={`${kind} Trash`}><h2 className="font-semibold">Trash ({query.data?.length ?? 0})</h2>{query.isLoading?<Loader2 className="h-4 w-4 animate-spin"/>:query.error?<p role="alert">{query.error.message}</p>:<><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>setRestore(new Set((query.data ?? []).map(r=>r.id)))}>Select all in Trash</Button><Button size="sm" disabled={!restore.size || busy} onClick={()=>setPending({action:'restore',ids:[...restore]})}><RotateCcw className="h-4 w-4"/>Restore selected</Button></div><ul className="grid gap-2 sm:grid-cols-2">{query.data?.map(r=><li key={r.id} className="flex min-w-0 items-center gap-3 border-b py-2"><Checkbox aria-label={`Restore selection ${r['name']}`} checked={restore.has(r.id)} onCheckedChange={v=>{const s=new Set(restore);if(v===true)s.add(r.id);else s.delete(r.id);setRestore(s);}}/><span className="min-w-0 flex-1 break-words">{r['name']}</span><Button variant="ghost" size="icon" title="Restore" onClick={()=>setPending({action:'restore',ids:[r.id]})}><RotateCcw className="h-4 w-4"/></Button></li>)}</ul></>}</section>}
    <Dialog open={!!pending} onOpenChange={o=>{if(!o&&!busy)setPending(null);}}><DialogContent><DialogHeader><DialogTitle>{pending?.action==='restore'?'Restore':'Move to Trash'} {pending?.ids.length} {kind}?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">Products and their original associations are kept. Subcategories follow their parent into Trash; restoring a subcategory also restores its parents.</p><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setPending(null)}>Cancel</Button><Button variant={pending?.action==='restore'?'default':'destructive'} disabled={busy} onClick={execute}>{busy&&<Loader2 className="h-4 w-4 animate-spin"/>}Confirm</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}