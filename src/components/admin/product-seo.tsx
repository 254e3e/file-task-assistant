import { useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field } from './kit';
import { plainText, seoChecklist } from '@/lib/product-seo';

function Keywords({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const add = () => { const next = draft.split(',').map(v => v.trim()).filter(Boolean); onChange([...new Set([...value, ...next])].slice(0, 30)); setDraft(''); };
  return <fieldset className="min-w-0 space-y-2"><legend className="mb-2 text-sm font-medium">{label}</legend>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><Input aria-label={label} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><Button type="button" size="icon" variant="outline" title={`Add ${label}`} onClick={add}><Plus /></Button></div>
    <ul className="flex flex-wrap gap-2">{value.map(v => <li key={v} className="flex max-w-full items-center gap-1 rounded-md border bg-secondary px-2 text-sm"><span className="min-w-0 break-words">{v}</span><Button type="button" size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter(k => k !== v))}><X /></Button></li>)}</ul>
  </fieldset>;
}
export function ProductSeo({ value, set, category }: { value: Record<string, any>; set: (key: string, v: unknown) => void; category: string }) {
  const checks = seoChecklist(value);
  const suggestions = [...new Set([value['name'], category.split(' › ').at(-1), value['brand'] && `${value['brand']} ${value['name']}`, value['name'] && `${value['name']} UAE`].filter(Boolean))] as string[];
  function suggest() {
    const focus = value['focus_keyword'] || value['name'] || '';
    if (!value['focus_keyword']) set('focus_keyword', focus);
    if (!value['seo_title']) set('seo_title', `${focus} | Captain Marine UAE`);
    if (!value['meta_description']) set('meta_description', plainText(value['short_description'] || `Shop ${focus} from Captain Marine in Dubai, UAE. Marine equipment for boats and yachts, with UAE delivery and international quotations.`).slice(0, 160));
    if (!value['image_alt']) set('image_alt', value['name'] || focus);
    if (!value['seo_description']) set('seo_description', plainText(value['description'] || value['short_description']));
  }
  return <fieldset className="min-w-0 space-y-4 border-t pt-5 sm:col-span-2"><legend className="text-base font-semibold">Product SEO</legend>
    <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm font-semibold">Checklist: {checks.filter(c => c.pass).length}/{checks.length}</span><Button type="button" variant="outline" size="sm" onClick={suggest}><Search className="h-4 w-4" />Fill empty SEO fields</Button></div>
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
      <Field label="SEO Title"><Input aria-label="SEO Title" maxLength={200} value={value['seo_title'] || ''} onChange={e => set('seo_title', e.target.value)} /></Field>
      <Field label="Focus Keyword"><Input aria-label="Focus Keyword" maxLength={100} value={value['focus_keyword'] || ''} onChange={e => set('focus_keyword', e.target.value)} /></Field>
      <Field label="Meta Description" className="sm:col-span-2"><Textarea aria-label="Meta Description" maxLength={500} value={value['meta_description'] || ''} onChange={e => set('meta_description', e.target.value)} /></Field>
      <Keywords label="Related Keywords" value={value['related_keywords'] || []} onChange={v => set('related_keywords', v)} />
      <Keywords label="Product Search Keywords" value={value['search_keywords'] || []} onChange={v => set('search_keywords', v)} />
      <Field label="Image Alt Text" className="sm:col-span-2"><Input aria-label="Image Alt Text" maxLength={300} value={value['image_alt'] || ''} onChange={e => set('image_alt', e.target.value)} /></Field>
      <Field label="Product SEO Description" className="sm:col-span-2"><Textarea aria-label="Product SEO Description" rows={4} maxLength={10000} value={value['seo_description'] || ''} onChange={e => set('seo_description', e.target.value)} /></Field>
    </div>
    <div className="space-y-2"><p className="text-sm font-medium">Keyword suggestions</p><div className="flex flex-wrap gap-2">{suggestions.map(k => <Button type="button" key={k} variant="outline" size="sm" onClick={() => set('related_keywords', [...new Set([...(value['related_keywords'] || []), k])].slice(0, 30))}><Plus className="h-3 w-3" />{k}</Button>)}</div></div>
    <ul className="grid gap-2 text-xs sm:grid-cols-2">{checks.map(c => <li key={c.label} className={c.pass ? 'flex items-center gap-2 text-success' : 'flex items-center gap-2 text-muted-foreground'}>{c.pass ? <Check className="h-4 w-4 shrink-0" /> : <span className="h-2 w-2 shrink-0 rounded-full bg-warning" />}{c.label}</li>)}</ul>
  </fieldset>;
}