import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { chromeDefaults, resolveChrome, validChrome, type ChromeSettings, type ChromeLink } from '../../public/storefront-chrome-config.js';
import { PageHeader, Field } from '@/components/admin/kit';
import { useSetting, SaveBar, TableSkeleton } from '@/components/admin/settings-form';
import { ImageUpload } from '@/components/admin/image-upload';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { BUSINESS_CONTACT } from '@/lib/business-contact';

export const Route = createFileRoute('/admin/header-footer')({head:()=>({meta:[{title:'Header & Footer | Captain Marine Admin'},{name:'description',content:'Manage Captain Marine website logos, navigation, footer links and contact details.'},{property:'og:title',content:'Header & Footer | Captain Marine Admin'},{property:'og:description',content:'Edit the store header and footer.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),component:Editor});

function Editor(){
 const [tab,setTab]=useState<'header'|'footer'|'contact'>('header');
 const s=useSetting<ChromeSettings>('header_footer',chromeDefaults);
 if(s.loading||!s.value)return <TableSkeleton />;
 const v=resolveChrome(s.value);
 const update=(area:'header'|'footer',key:string,value:unknown)=>s.set(area,{...v[area],[key]:value});
 const field=(area:'header'|'footer',key:string,label:string,multiline=false)=>{const value=String((v[area] as unknown as Record<string,unknown>)[key]??'');return <Field key={key} label={label}>{multiline?<Textarea aria-label={label} value={value} onChange={e=>update(area,key,e.target.value)} rows={3}/>:<Input aria-label={label} value={value} onChange={e=>update(area,key,e.target.value)}/>}</Field>;};
 return <div className="min-w-0 space-y-6"><PageHeader title="Header & Footer" crumbs={[{label:'Header & Footer'}]} actions={<Button asChild variant="outline"><a href="/" target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4"/>View website</a></Button>}/>
 <div role="tablist" aria-label="Header and footer" className="flex flex-wrap gap-2 border-b pb-4">{(['header','footer','contact'] as const).map(t=><Button key={t} role="tab" aria-selected={tab===t} variant={tab===t?'default':'outline'} onClick={()=>setTab(t)}>{t==='header'?'Header':t==='footer'?'Footer':'Contact & social'}</Button>)}</div>
 {tab==='contact'?<Contacts/>:<><section className="space-y-6">
 {tab==='header'?<><h2 className="border-b pb-3 text-lg font-semibold">Logo & search</h2><Field label="Header logo"><ImageUpload value={v.header.logo} onChange={url=>update('header','logo',url)}/></Field><div className="grid gap-4 sm:grid-cols-2">{field('header','logo_alt','Logo description')}{field('header','search','Search placeholder')}</div><h2 className="border-b pb-3 text-lg font-semibold">Top bar</h2><label className="flex items-center gap-3 text-sm font-medium"><Switch aria-label="Show top bar" checked={v.header.show_topbar} onCheckedChange={x=>update('header','show_topbar',x)}/>Show top bar</label><div className="grid gap-4 sm:grid-cols-2">{field('header','shipping','Shipping message')}{field('header','whatsapp_label','WhatsApp label')}{field('header','quote_label','Quote button text')}{field('header','quote_link','Quote button link')}</div><h2 className="border-b pb-3 text-lg font-semibold">Navigation labels</h2><div className="grid gap-4 sm:grid-cols-2">{field('header','home_label','Home menu label')}{field('header','shop_label','Shop menu label')}{field('header','categories_label','Categories menu label')}{field('header','brands_label','Brands menu label')}</div></>:<><h2 className="border-b pb-3 text-lg font-semibold">Brand & description</h2><Field label="Footer logo"><ImageUpload value={v.footer.logo} onChange={url=>update('footer','logo',url)}/></Field>{field('footer','description','Footer description',true)}<div className="grid gap-6 lg:grid-cols-2"><LinkEditor title={v.footer.quick_title} titleLabel="Quick links heading" onTitle={x=>update('footer','quick_title',x)} links={v.footer.quick_links} onChange={x=>update('footer','quick_links',x)}/><LinkEditor title={v.footer.service_title} titleLabel="Customer service heading" onTitle={x=>update('footer','service_title',x)} links={v.footer.service_links} onChange={x=>update('footer','service_links',x)}/></div><h2 className="border-b pb-3 text-lg font-semibold">Contact heading & bottom bar</h2>{field('footer','contact_title','Contact heading')}{field('footer','copyright','Copyright text')}{field('footer','credit','Bottom right text')}</>}
 </section><div className="sticky bottom-0 z-10 border-t bg-background/95 py-3"><SaveBar busy={s.busy} onSave={()=>{if(!validChrome(v)){toast.error('Use a secure https:// or local / link.');return;}s.submit();}}/></div></>}
 </div>;
}
function LinkEditor({title,titleLabel,onTitle,links,onChange}:{title:string;titleLabel:string;onTitle:(s:string)=>void;links:ChromeLink[];onChange:(s:ChromeLink[])=>void}){
 const update=(i:number,key:keyof ChromeLink,value:string)=>onChange(links.map((x,j)=>j===i?{...x,[key]:value}:x));
 const move=(i:number,d:number)=>{const next=[...links],a=next[i],b=next[i+d];if(!a||!b)return;next[i]=b;next[i+d]=a;onChange(next);};
 return <section className="min-w-0 space-y-4"><Field label={titleLabel}><Input aria-label={titleLabel} value={title} onChange={e=>onTitle(e.target.value)}/></Field>{links.map((x,i)=><div key={i} className="space-y-3 rounded-lg border bg-card p-3"><div className="flex items-center justify-between"><span className="text-sm font-medium">Link {i+1}</span><div className="flex"><Button size="icon" variant="ghost" title="Move up" aria-label={`${title} link ${i+1} move up`} disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp className="h-4 w-4"/></Button><Button size="icon" variant="ghost" title="Move down" aria-label={`${title} link ${i+1} move down`} disabled={i===links.length-1} onClick={()=>move(i,1)}><ArrowDown className="h-4 w-4"/></Button><Button size="icon" variant="ghost" title="Remove link" aria-label={`${title} link ${i+1} remove`} onClick={()=>onChange(links.filter((_,j)=>j!==i))}><Trash2 className="h-4 w-4"/></Button></div></div><Input aria-label={`${title} link ${i+1} label`} value={x.label} onChange={e=>update(i,'label',e.target.value)}/><Input aria-label={`${title} link ${i+1} URL`} value={x.url} onChange={e=>update(i,'url',e.target.value)}/></div>)}<Button variant="outline" onClick={()=>onChange([...links,{label:'',url:'/'}])}><Plus className="h-4 w-4"/>Add link</Button></section>;
}
function Contacts(){
 const s=useSetting<Record<string,any>>('contact',BUSINESS_CONTACT);
 if(s.loading||!s.value)return <TableSkeleton/>;
 const v=s.value;
 return <section className="space-y-5"><h2 className="border-b pb-3 text-lg font-semibold">Contact & social</h2><div className="grid gap-4 sm:grid-cols-2">{[{key:'phone',label:'Phone'},{key:'whatsapp',label:'WhatsApp number'},{key:'email',label:'Public contact email'},{key:'address',label:'Office address'},{key:'hours',label:'Opening hours'},{key:'facebook',label:'Facebook link'},{key:'instagram',label:'Instagram link'},{key:'youtube',label:'YouTube link'}].map(x=><Field key={x.key} label={x.label}><Input aria-label={x.label} value={v[x.key]??''} onChange={e=>s.set(x.key,e.target.value)}/></Field>)}</div><SaveBar busy={s.busy} onSave={s.submit}/></section>;
}