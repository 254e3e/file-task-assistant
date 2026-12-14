import { useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { uploadCatalogImage } from '@/lib/admin/store-admin.functions';
import { prepareImageUpload } from '@/lib/image-upload';
import { normalizeLogo, normalizeProductImage } from '@/lib/logo-normalize';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function ImageUpload({ value, onChange, allowLink = true, emptyNote, logo = false, product = false }: { value: string; onChange: (url: string) => void; allowLink?: boolean; emptyNote?: string; logo?: boolean; product?: boolean }) {
  const up = useServerFn(uploadCatalogImage);
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const pick = async (f?: File) => {
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { toast.error('Image must be under 20 MB.'); return; }
    setBusy(true);
    try { const r = await up({ data: await prepareImageUpload(logo ? await normalizeLogo(f).catch(() => f) : product ? await normalizeProductImage(f).catch(() => f) : f) }); onChange(r.url); toast.success('Image uploaded'); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Upload failed'); } finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  };
  return (
    <div
      className={`flex items-center gap-3 rounded-xl transition-colors ${over ? 'bg-primary/10 ring-2 ring-primary' : ''}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault(); setOver(false);
        if (busy) return;
        const f = Array.from(e.dataTransfer.files).find((x) => /^image\/(jpeg|png|webp|gif)$/.test(x.type));
        if (!f) { toast.error('Please drop a JPG, PNG, WEBP or GIF image.'); return; }
        void pick(f);
      }}
    >
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-secondary">
        {value ? <img src={value} alt="" className="h-full w-full object-contain" /> : <ImagePlus className="h-6 w-6 text-muted-foreground" />}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => ref.current?.click()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}{busy ? 'Optimizing & uploading…' : value ? 'Replace' : 'Upload'}</Button>
          {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}><X className="h-4 w-4" />Remove</Button>}
        </div>
        {allowLink ? <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="drag an image here, or paste image link" className="h-8 text-xs" /> : <p className="text-xs text-muted-foreground">{!value && emptyNote ? emptyNote : 'Drag an image here or press ' + (value ? 'Replace' : 'Upload') + '. JPG, PNG or WEBP up to 20 MB; GIF up to 5 MB. Photos are optimized before upload.'}</p>}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
