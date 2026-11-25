import { createFileRoute } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { defaultHeroSlider, newHeroSlide, type HeroSlide, type HeroSlider } from '@/lib/hero-slider';
import { useSetting, SaveBar, TableSkeleton } from '@/components/admin/settings-form';
import { Field, PageHeader, Panel } from '@/components/admin/kit';
import { ImageUpload } from '@/components/admin/image-upload';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';

export const Route = createFileRoute('/admin/hero-slider')({
  head:()=>({meta:[{title:'Hero Slider | Captain Marine Admin'},{name:'description',content:'Manage Captain Marine homepage slider images, links, text and colors.'},{property:'og:title',content:'Hero Slider | Captain Marine Admin'},{property:'og:description',content:'Edit Captain Marine homepage slides.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
  component:HeroEditor,
});
function HeroEditor(){
  const s=useSetting<HeroSlider>('hero_slider',defaultHeroSlider);
  if(s.loading||!s.value)return <TableSkeleton/>;
  const v=s.value;
  const update=(id:string,patch:Partial<HeroSlide>)=>s.setValue({...v,slides:v.slides.map(x=>x.id===id?{...x,...patch}:x)});
  const move=(i:number,d:number)=>{const slides=[...v.slides],a=slides[i],b=slides[i+d];if(!a||!b)return;slides[i]=b;slides[i+d]=a;s.setValue({...v,slides});};
  return <div className="space-y-5"><PageHeader title="Hero Slider" crumbs={[{label:'Hero Slider'}]}/>
    <Panel><div className="grid items-center gap-4 sm:grid-cols-2"><label className="flex items-center gap-3 text-sm"><Switch aria-label="Automatic slides" checked={v.autoplay} onCheckedChange={autoplay=>s.setValue({...v,autoplay})}/>Automatic slides</label><Field label="Interval (seconds)"><Input aria-label="Interval (seconds)" type="number" min={1} max={60} value={v.seconds} onChange={e=>s.setValue({...v,seconds:Number(e.target.value)})}/></Field></div></Panel>
    {v.slides.map((x,i)=><Panel key={x.id} title={`Slide ${i+1}`}><div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><label className="flex min-w-0 items-center gap-2 text-sm"><Switch aria-label={`Slide ${i+1} visible`} checked={x.enabled} onCheckedChange={enabled=>update(x.id,{enabled})}/>Visible</label><div className="flex shrink-0"><Button variant="ghost" size="icon" title="Move slide up" disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp/></Button><Button variant="ghost" size="icon" title="Move slide down" disabled={i===v.slides.length-1} onClick={()=>move(i,1)}><ArrowDown/></Button><Button variant="ghost" size="icon" title="Remove slide" onClick={()=>s.setValue({...v,slides:v.slides.filter(a=>a.id!==x.id)})}><Trash2/></Button></div></div>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Image" className="sm:col-span-2"><ImageUpload value={x.image} onChange={image=>update(x.id,{image})}/></Field>
        {(['image_alt','image_link','eyebrow','title','button_text','button_link'] as const).map(key=><Field key={key} label={{image_alt:'Image description',image_link:'Image link',eyebrow:'Small heading',title:'Heading',button_text:'Button text',button_link:'Button link'}[key]}><Input aria-label={`${key} ${i+1}`} value={x[key]} onChange={e=>update(x.id,{[key]:e.target.value})}/></Field>)}
        <Field label="Description" className="sm:col-span-2"><Textarea aria-label={`Description ${i+1}`} value={x.text} onChange={e=>update(x.id,{text:e.target.value})}/></Field>
        {(['text_color','eyebrow_color','button_color','button_text_color'] as const).map(key=><Field key={key} label={{text_color:'Text color',eyebrow_color:'Small heading color',button_color:'Button background',button_text_color:'Button text color'}[key]}><Input aria-label={`${key} ${i+1}`} type="color" className="h-10 w-16 cursor-pointer p-1" value={x[key]} onChange={e=>update(x.id,{[key]:e.target.value})}/></Field>)}
        <Field label="Image shading (%)" className="sm:col-span-2"><Input aria-label={`Image shading ${i+1}`} type="range" min={0} max={80} value={x.overlay} onChange={e=>update(x.id,{overlay:Number(e.target.value)})}/></Field>
      </div></Panel>)}
    <Button variant="outline" disabled={v.slides.length>=20} onClick={()=>s.setValue({...v,slides:[...v.slides,{...newHeroSlide,id:crypto.randomUUID()}]})}><Plus/>Add slide</Button>
    <div className="sticky bottom-0 z-10 border-t bg-background py-3"><SaveBar busy={s.busy} onSave={s.submit}/></div>
  </div>;
}