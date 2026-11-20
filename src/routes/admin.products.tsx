import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { Search, Download, Eye, Star, Plus, Pencil, Trash2, Upload, Loader2, Package, ImageIcon, FileText, Settings2, Tag, Anchor, Save } from 'lucide-react';
import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { deleteCatalogItem, importProducts, saveCatalogItem } from '@/lib/admin/store-admin.functions';
import { Field, parseCsv } from '@/components/admin/kit';
import { ImageUpload } from '@/components/admin/image-upload';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import type { CatProduct, CatCategory } from '@/lib/admin/admin.functions';
import { getCatalog } from '@/lib/admin/admin.functions';
import { PageHeader, Panel, Empty, TableSkeleton, Tone, aed, downloadCsv } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ProductGallery, ProductSelections } from '@/components/admin/product-selections';
import { productCategories } from '@/lib/product-options';
import { ProductSeo } from '@/components/admin/product-seo';

export const Route = createFileRoute('/admin/products')({
  validateSearch: z.object({ stock: z.string().optional() }),
  head: () => ({ meta: [{ title: 'Products | Captain Marine Admin' }, { name: 'description', content: 'Store product catalog.' }, { property: 'og:title', content: 'Products | Captain Marine Admin' }, { property: 'og:description', content: 'Store product catalog.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: Products,
});

const PAGE = 24;
const stockLabel: Record<string, [string, string]> = { in: ['In stock', 'green'], low: ['Low stock', 'yellow'], out: ['Out of stock', 'red'] };

function Products() {
  const s = Route.useSearch();
  const fn = useServerFn(getCatalog);
  const q = useQuery({ queryKey: ['admin', 'catalog'], queryFn: () => fn(), staleTime: 10000 });
  const [term, setTerm] = useState(''); const [cat, setCat] = useState('all'); const [stock, setStock] = useState(s.stock ?? 'all'); const [page, setPage] = useState(1);
  const cats = q.data?.categories ?? [];
  const byId = useMemo(() => new Map(cats.map((c) => [c.id, c] as const)), [cats]);
  const path = (id: string) => { const out: string[] = []; let c = byId.get(id); while (c) { out.unshift(c.name); c = c.parent_id ? byId.get(c.parent_id) : undefined; } return out.join(' › '); };
  const under = (id: string, root: string): boolean => { let c = byId.get(id); while (c) { if (c.id === root) return true; c = c.parent_id ? byId.get(c.parent_id) : undefined; } return false; };
  const list = (q.data?.products ?? []).filter((p) => (!term || `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(term.toLowerCase())) && (cat === 'all' || productCategories(p).some(id=>under(id, cat))) && (stock === 'all' || (stock === 'low' ? p.stock !== 'in' : p.stock === stock)));
  const [edit, setEdit] = useState<Partial<CatProduct> | null>(null);
  const qc = useQueryClient(); const del = useServerFn(deleteCatalogItem); const imp = useServerFn(importProducts);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'catalog'] });
  const remove = async (p: CatProduct) => { if (!confirm(`Delete "${p.name}" from the store?`)) return; try { await del({ data: { kind: 'products', id: p.id } }); toast.success('Product deleted'); refresh(); } catch (e) { toast.error((e as Error).message); } };
  const importCsv = async (f?: File) => {
    if (!f) return;
    const rows = parseCsv(await f.text()).map((r) => { const c = cats.find((x) => x.id === r['category_id'] || x.name.toLowerCase() === String(r['category'] ?? '').split('›').pop()?.trim().toLowerCase());
      return { name: r['name'], sku: r['sku'], brand: r['brand'] ?? '', price: Number(r['price'] || 0), old_price: r['old_price'] || null, stock: r['stock'] || 'in', featured: r['featured'] === 'true', image_url: r['image_url'] ?? '', short_description: r['short_description'] ?? '', description: r['description'] ?? '', category_id: c?.id ?? r['category_id'] ?? '' }; }).filter((r) => r.name);
    if (rows.some((r) => !r.category_id)) { toast.error('Every row needs a category or category_id column that matches an existing category.'); return; }
    try { const r = await imp({ data: { rows } }); toast.success(`${r.count} products imported`); refresh(); } catch (e) { toast.error((e as Error).message); } finally { if (fileRef.current) fileRef.current.value = ''; }
  };
  const rows = list.slice((page - 1) * PAGE, page * PAGE); const pages = Math.max(1, Math.ceil(list.length / PAGE));
  return (
    <div>
      <PageHeader title="Product Catalog" subtitle={`${q.data?.products.length ?? 0} products in your store`} crumbs={[{ label: 'Products' }]} actions={<><Button onClick={() => setEdit({ stock: 'in', featured: false, price: 0 })}><Plus className="h-4 w-4" />Add product</Button><Button variant="outline" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" />Import CSV</Button><input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => importCsv(e.target.files?.[0])} /><Button variant="outline" onClick={() => downloadCsv('products.csv', list.map((p) => ({ name: p.name, sku: p.sku, category_id: p.category_id, image_url: p.image_url, brand: p.brand, category: path(p.category_id), price: p.price, old_price: p.old_price ?? '', stock: p.stock, featured: p.featured })))}><Download className="h-4 w-4" />Export CSV</Button></>} />
      <Panel>
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} placeholder="Search name, SKU or brand" className="pl-9" /></div>
          <Select value={cat} onValueChange={(v) => { setCat(v); setPage(1); }}><SelectTrigger className="w-56"><SelectValue placeholder="All categories" /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem>{cats.filter((c) => !c.parent_id).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
          <Select value={stock} onValueChange={(v) => { setStock(v); setPage(1); }}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All stock</SelectItem><SelectItem value="in">In stock</SelectItem><SelectItem value="low">Low / out</SelectItem><SelectItem value="out">Out of stock</SelectItem></SelectContent></Select>
        </div>
        {q.isLoading ? <TableSkeleton /> : !rows.length ? <Empty title="No products match" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-sm">
            <thead><tr className="border-b bg-secondary text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="p-3">Image</th><th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3 text-right">Actions</th></tr></thead>
            <tbody>{rows.map((p) => { const [l, t] = stockLabel[p.stock] ?? [p.stock, 'slate']; return (
              <tr key={p.id} className="border-b hover:bg-secondary/60">
                <td className="p-3"><img src={p.image_url} alt="" loading="lazy" className="h-12 w-12 rounded-lg border bg-card object-contain" /></td>
                <td className="p-3"><p className="flex items-center gap-1 font-semibold">{p.name}{p.featured && <Star className="h-3.5 w-3.5 fill-primary text-primary" />}</p><p className="text-xs text-muted-foreground">SKU {p.sku} · {p.brand}</p></td>
                <td className="p-3 text-muted-foreground">{path(p.category_id)}</td>
                <td className="p-3 font-semibold">{aed(p.price)}{p.old_price ? <p className="text-xs font-normal text-muted-foreground line-through">{aed(p.old_price)}</p> : null}</td>
                <td className="p-3"><Tone tone={t} className="rounded-full px-2 py-0.5 text-xs font-semibold">{l}</Tone></td>
                <td className="p-3 text-right"><div className="flex justify-end gap-1"><Button size="icon" variant="outline" title="Edit" onClick={() => setEdit(p)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="outline" title="Delete" onClick={() => remove(p)}><Trash2 className="h-4 w-4 text-destructive" /></Button><Button size="icon" variant="outline" asChild><a href={`/product/${p.slug}`} target="_blank" rel="noreferrer" title="Preview"><Eye className="h-4 w-4" /></a></Button></div></td>
              </tr>); })}</tbody></table></div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground"><span>Showing {rows.length} of {list.length}</span><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button></div></div>
      </Panel>
      {edit && <ProductDialog value={edit} products={q.data?.products??[]} cats={cats} path={path} brands={(q.data?.brands ?? []).map((b: any) => b.name)} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refresh(); }} />}
    </div>
  );
}

function ProductDialog({ value, products, cats, path, brands, onClose, onSaved }: { value: Partial<CatProduct>; products:CatProduct[]; cats: CatCategory[]; path: (id: string) => string; brands: string[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Record<string, any>>({ ...value, category_ids:productCategories(value),gallery_urls:value['gallery_urls']??[],setup_category_ids:value['setup_category_ids']??[],setup_product_ids:value['setup_product_ids']??[],manual_review_count:value['manual_review_count']??0,manual_rating:value['manual_rating']??0 });
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveCatalogItem);
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { await save({ data: { kind: 'products', data: { ...f,category_id:f['category_ids'][0],gallery_urls:f['gallery_urls'].filter(Boolean) } } }); toast.success('Product saved — the website shows it now'); onSaved(); }
    catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  };
  const [activeSection, setActiveSection] = useState('basics');
  const sections = [{id:'basics',title:'Product basics',icon:Package},{id:'pricing',title:'Pricing & stock',icon:Tag},{id:'images',title:'Product images',icon:ImageIcon},{id:'setup',title:'Anchor Setup',icon:Anchor},{id:'details',title:'Descriptions & reviews',icon:FileText},{id:'seo',title:'Search & visibility',icon:Settings2}];
  const goTo = (id:string) => { setActiveSection(id); const section=document.getElementById('product-editor-'+id); const container=section?.parentElement; if(!section||!container)return; container.scrollTop+=section.getBoundingClientRect().top-container.getBoundingClientRect().top-24; };
  const options = [...cats].sort((a, b) => path(a.id).localeCompare(path(b.id)));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-describedby={undefined} className="admin-theme product-editor-dialog flex h-[92dvh] max-h-[960px] w-[calc(100%-24px)] max-w-6xl flex-col gap-0 overflow-clip p-0 sm:rounded-lg">
        <DialogHeader className="shrink-0 border-b bg-card px-5 py-5 text-left sm:px-7"><div className="flex items-center gap-3 pr-6"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Package className="h-6 w-6" /></span><div className="min-w-0"><p className="mb-1 text-xs font-medium uppercase text-muted-foreground">Product catalog</p><DialogTitle className="text-xl">{value.id ? 'Edit product' : 'Add product'}</DialogTitle></div></div></DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col"><div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)] lg:grid-rows-1"><nav aria-label="Product form sections" className="flex min-w-0 shrink-0 gap-1 overflow-x-auto border-b bg-secondary/40 p-3 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-4">{sections.map(sec=><Button key={sec.id} type="button" variant={activeSection===sec.id?'secondary':'ghost'} className="h-auto min-h-10 shrink-0 justify-start gap-3 whitespace-nowrap px-3 py-3 lg:whitespace-normal lg:text-left" aria-current={activeSection===sec.id?'location':undefined} onClick={()=>goTo(sec.id)}><sec.icon className={activeSection===sec.id?'h-4 w-4 shrink-0 text-primary':'h-4 w-4 shrink-0 text-muted-foreground'} /><span>{sec.title}</span></Button>)}</nav><div className="min-h-0 min-w-0 space-y-9 overflow-y-auto px-5 py-6 sm:px-7" onScroll={e=>{const root=e.currentTarget;const near=sections.filter(sec=>{const el=document.getElementById('product-editor-'+sec.id);return el&&el.getBoundingClientRect().top<=root.getBoundingClientRect().top+100;}).at(-1);if(near)setActiveSection(near.id);}}>
          <EditorSection id="basics" title="Product basics" icon={Package}>
          <Field label="Product name" className="sm:col-span-2"><Input aria-label="Product name" className="h-12 text-base" required value={f['name'] ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
          <ProductSelections label="Main categories & subcategories" options={options.map(c=>({id:c.id,name:path(c.id)}))} value={f['category_ids']} onChange={v=>{set('category_ids',v);set('category_id',v[0]??'');}}/>
          <Field label="Brand"><Select value={f['brand'] || '__none'} onValueChange={(v) => set('brand', v === '__none' ? '' : v)}><SelectTrigger><SelectValue placeholder="Choose brand" /></SelectTrigger><SelectContent><SelectItem value="__none">No brand</SelectItem>{[...new Set([...brands, ...(f['brand'] ? [String(f['brand'])] : [])])].map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent></Select></Field>
          </EditorSection>
          <EditorSection id="pricing" title="Pricing & stock" icon={Tag}>
          <Field label="Price (AED)"><Input aria-label="Price (AED)" required type="number" min="0" step="0.01" value={f['price'] ?? ''} onChange={(e) => set('price', e.target.value)} /></Field>
          <Field label="Old price (AED)" hint="Shown crossed out — leave empty for no sale"><Input type="number" min="0" step="0.01" value={f['old_price'] ?? ''} onChange={(e) => set('old_price', e.target.value)} /></Field>
          <Field label="SKU"><Input value={f['sku'] ?? ''} onChange={(e) => set('sku', e.target.value)} /></Field>
          <Field label="Stock"><Select value={f['stock'] ?? 'in'} onValueChange={(v) => set('stock', v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="in">In stock</SelectItem><SelectItem value="low">Low stock</SelectItem><SelectItem value="out">Out of stock</SelectItem></SelectContent></Select></Field>
          <Field label="Unit" hint="e.g. per meter, per piece"><Input value={f['unit'] ?? ''} onChange={(e) => set('unit', e.target.value)} /></Field>
          <Field label="Badge" hint="e.g. New, Hot, Sale"><Input value={f['badge'] ?? ''} onChange={(e) => set('badge', e.target.value)} /></Field>
          </EditorSection>
          <EditorSection id="images" title="Product images" icon={ImageIcon}>
          <Field label="Main image" className="sm:col-span-2"><ImageUpload value={f['image_url'] ?? ''} onChange={(v) => set('image_url', v)} /></Field>
          <ProductGallery value={f['gallery_urls']} onChange={v=>set('gallery_urls',v)}/>
          </EditorSection>
          <EditorSection id="setup" title="Anchor Setup" icon={Anchor}>
          <ProductSelections enhanced label="Anchor Setup categories" options={options.map(c=>({id:c.id,name:path(c.id)}))} value={f['setup_category_ids']} onChange={v=>set('setup_category_ids',v)}/>
          <ProductSelections enhanced label="Anchor Setup products" options={products.filter(p=>p.id!==value.id).map(p=>({id:p.id,name:p.name,sku:p.sku,image:p.image_url}))} value={f['setup_product_ids']} onChange={v=>set('setup_product_ids',v)}/>
          </EditorSection>
          <EditorSection id="details" title="Descriptions & reviews" icon={FileText}>
          <Field label="Existing review count"><Input aria-label="Existing review count" type="number" min="0" step="1" value={f['manual_review_count']} onChange={e=>set('manual_review_count',e.target.value)}/></Field>
          <Field label="Existing average rating (0–5)"><Input aria-label="Existing average rating" type="number" min="0" max="5" step="0.1" value={f['manual_rating']} onChange={e=>set('manual_rating',e.target.value)}/></Field>
          <Field label="Short description" className="sm:col-span-2"><Textarea rows={2} value={f['short_description'] ?? ''} onChange={(e) => set('short_description', e.target.value)} /></Field>
          <Field label="Full description" className="sm:col-span-2"><Textarea rows={4} value={f['description'] ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
          <Field label="Specifications" className="sm:col-span-2"><Textarea rows={3} value={f['specifications'] ?? ''} onChange={(e) => set('specifications', e.target.value)} /></Field>
          </EditorSection>
          <EditorSection id="seo" title="Search & visibility" icon={Settings2}>
          <Field label="SEO-Friendly URL / Slug" hint="Changing an existing link creates a redirect from its old address"><Input aria-label="SEO-Friendly URL / Slug" value={f['slug'] ?? ''} onChange={(e) => set('slug', e.target.value)} /></Field>
          <label className="flex items-center gap-3 self-end pb-2 text-sm font-medium"><Switch checked={!!f['featured']} onCheckedChange={(v) => set('featured', v)} />Featured on home page</label>
          <ProductSeo value={f} set={set} category={f['category_id'] ? path(f['category_id']) : ''} />
          </EditorSection></div></div><DialogFooter className="shrink-0 flex-row items-center justify-between gap-3 border-t bg-card px-5 py-4 sm:justify-between sm:px-7"><span className="hidden min-w-0 truncate text-sm text-muted-foreground sm:block">{f['name'] || 'New product'}</span><div className="flex w-full justify-end gap-2 sm:w-auto"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save product</Button></div></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditorSection({id,title,icon:Icon,children}:{id:string;title:string;icon:typeof Package;children:ReactNode}){
 return <section id={'product-editor-'+id} className="min-w-0 scroll-mt-6"><div className="mb-5 flex items-center gap-3 border-b pb-3"><Icon className="h-5 w-5 shrink-0 text-primary"/><h2 className="text-base font-semibold">{title}</h2></div><div className="grid min-w-0 gap-5 sm:grid-cols-2">{children}</div></section>;
}
