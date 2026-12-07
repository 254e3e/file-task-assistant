import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CircleHelp, List, Loader2, MousePointerClick, Palette, Plus, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { type AttributeDisplay, type AttributeTerm, type GlobalAttribute, guessColor, splitValues, suggestDisplay } from '@/lib/product-attributes';

export const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const DISPLAY: Record<AttributeDisplay, { label: string; text: string; icon: typeof List }> = {
  buttons: { label: 'Buttons', text: 'Customers tap a button for each option. Best for a few short options like 50 HP or Small.', icon: MousePointerClick },
  dropdown: { label: 'Dropdown', text: 'A compact list. Best when there are many options, like 20 sizes.', icon: List },
  swatch: { label: 'Color Swatches', text: 'Round colour circles. Best for colours and finishes.', icon: Palette },
};

export function DisplayBadge({ display }: { display: AttributeDisplay }) {
  const D = DISPLAY[display];
  return <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground"><D.icon className="h-3 w-3" aria-hidden="true" />{D.label}</span>;
}

/** Small (?) icon that explains a control on hover, focus or tap. */
export function HelpTip({ children, label = 'More information' }: { children: ReactNode; label?: string }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild><button type="button" aria-label={label} className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"><CircleHelp className="h-3.5 w-3.5" /></button></TooltipTrigger>
        <TooltipContent className="max-w-64 bg-foreground text-background">{children}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Swatch circles for colour values; a bordered dot when no colour is set. */
export function Swatch({ color, className = 'h-6 w-6' }: { color: string; className?: string }) {
  return <span aria-hidden="true" className={`inline-block shrink-0 rounded-full border bg-muted ring-2 ring-inset ring-card ${className}`} style={color ? { backgroundColor: color } : undefined} />;
}

/** The picker and typed hex code edit the same saved term colour. */
export function ColorField({ name, color, onChange }: { name: string; color: string; onChange: (color: string) => void }) {
  const [text, setText] = useState(color);
  useEffect(() => setText(color), [color]);
  const valid = /^#[0-9a-f]{6}$/i.test(text);
  return <span className="inline-flex min-w-0 items-center gap-2">
    <label className="relative inline-flex shrink-0 cursor-pointer"><Swatch color={color} className="h-8 w-8" /><input type="color" aria-label={`Colour for ${name}`} value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#000000'} onChange={e => { setText(e.target.value); onChange(e.target.value); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" /></label>
    <Input aria-label={`Colour code for ${name}`} value={text} placeholder="#RRGGBB" maxLength={7} aria-invalid={!!text && !valid} className="h-8 w-24 font-mono text-xs" onChange={e => { const next = e.target.value; setText(next); if (/^#[0-9a-f]{6}$/i.test(next) || !next) onChange(next); }} onBlur={() => { if (text && !valid) { setText(color); toast.error('Use a six-digit colour code, such as #2563EB.'); } }} />
  </span>;
}

/**
 * Type one or several values (commas, or "|" when values contain commas), preview them and add them in one click.
 * Colour attributes get an automatic colour guess and a picker per value.
 */
export function ValueComposer({ attribute, existing, busy, onAdd, compact = false }: { attribute: Pick<GlobalAttribute, 'name' | 'display'>; existing: AttributeTerm[]; busy: boolean; onAdd: (terms: AttributeTerm[]) => Promise<boolean> | boolean; compact?: boolean }) {
  const swatch = attribute.display === 'swatch';
  const [text, setText] = useState('');
  const [colors, setColors] = useState<Record<string, string>>({});
  const staged = useMemo(() => splitValues(text), [text]);
  const dupes = staged.filter(n => existing.some(t => t.name.toLowerCase() === n.toLowerCase()));
  const fresh = staged.filter(n => !dupes.includes(n));
  const colorOf = (n: string) => colors[n.toLowerCase()] ?? (guessColor(n) || '#1e3a8a');
  const submit = async () => {
    if (!fresh.length) { toast.error(dupes.length ? `${dupes.join(', ')} already ${dupes.length === 1 ? 'exists' : 'exist'} in ${attribute.name}.` : 'Type at least one value.'); return; }
    const ok = await onAdd(fresh.map(n => ({ id: uid('term'), name: n, color: swatch ? colorOf(n) : '' })));
    if (ok) { setText(''); setColors({}); }
  };
  const example = swatch ? 'Black, White, Silver, Red, Blue' : /power|hp/i.test(attribute.name) ? '50 HP, 100 HP, 150 HP' : 'Small, Medium, Large';
  return (
    <div className={`min-w-0 rounded-xl border border-dashed border-primary/40 bg-primary/[0.03] ${compact ? 'p-3' : 'p-3 sm:p-4'}`}>
      <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Input aria-label={`Add ${attribute.name} values`} placeholder={`Type values separated by commas, e.g. ${example}`} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void submit(); } }} className="bg-card" />
        <Button type="button" disabled={busy || !fresh.length} onClick={() => void submit()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{fresh.length > 1 ? `Add ${fresh.length} values` : 'Add value'}</Button>
      </div>
      {staged.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Values to add">
          {staged.map(n => { const dup = dupes.includes(n); return (
            <span key={n} className={`inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card py-1 pl-1.5 pr-2 text-sm ${dup ? 'border-destructive/40 text-destructive line-through' : ''}`} title={dup ? 'Already exists — it will be skipped' : undefined}>
              {swatch && !dup && <ColorField name={n} color={colorOf(n)} onChange={color => setColors(c => ({ ...c, [n.toLowerCase()]: color }))} />}
              <span className="truncate">{n}</span>
            </span>); })}
        </div>
      ) : <p className="mt-2 text-xs text-muted-foreground">Tip: paste a whole list at once. If a value itself has a comma (like 1,200 lbs), separate values with | instead.{swatch ? ' Colours are guessed from the name — tap a circle to change it.' : ''}</p>}
    </div>
  );
}

/** Add or edit a global attribute: name, optional customer-facing name, selection type (with a recommendation) and an optional note. New attributes can get their first values right away. */
export function AttributeDialog({ value, existing, busy, onClose, onSave }: { value: GlobalAttribute; existing: GlobalAttribute[]; busy: boolean; onClose: () => void; onSave: (a: GlobalAttribute) => void }) {
  const isNew = !existing.some(a => a.id === value.id);
  const [name, setName] = useState(value.name);
  const [label, setLabel] = useState(value.label ?? '');
  const [description, setDescription] = useState(value.description ?? '');
  const [display, setDisplay] = useState<AttributeDisplay>(value.display);
  const [touched, setTouched] = useState(!isNew);
  const [values, setValues] = useState('');
  const [colors, setColors] = useState<Record<string, string>>({});
  const colorOf = (n: string) => colors[n.toLowerCase()] ?? (guessColor(n) || '#1e3a8a');
  const recommended = suggestDisplay(name);
  useEffect(() => { if (!touched) setDisplay(recommended); }, [recommended, touched]);
  const staged = splitValues(values);
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); e.stopPropagation();
    const clean = name.trim();
    if (!clean) { toast.error('Enter an attribute name.'); return; }
    if (existing.some(a => a.id !== value.id && a.name.toLowerCase() === clean.toLowerCase())) { toast.error(`An attribute named "${clean}" already exists.`); return; }
    const terms = isNew ? staged.map(n => ({ id: uid('term'), name: n, color: display === 'swatch' ? colorOf(n) : '' })) : value.terms;
    onSave({ ...value, name: clean, label: label.trim(), description: description.trim(), display, terms });
  };
  return (
    <Dialog open onOpenChange={o => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add Attribute' : `Edit “${value.name}”`}</DialogTitle>
          <DialogDescription>An attribute is a choice customers make, like Color or Engine Power. Create it once and reuse it on any product.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="min-w-0 space-y-4">
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5 text-sm"><label htmlFor="attr-name" className="font-medium">Attribute name</label><Input id="attr-name" autoFocus value={name} maxLength={80} placeholder="e.g. Color, Engine Power" onChange={e => setName(e.target.value)} /></div>
            <div className="min-w-0 space-y-1.5 text-sm"><span className="flex items-center gap-1"><label htmlFor="attr-label" className="font-medium">Display name <span className="font-normal text-muted-foreground">(optional)</span></label><HelpTip>What customers see on the product page. Leave empty to show the attribute name.</HelpTip></span><Input id="attr-label" value={label} maxLength={80} placeholder={name.trim() || 'Same as name'} onChange={e => setLabel(e.target.value)} /></div>
          </div>
          <fieldset className="min-w-0 space-y-2">
            <legend className="text-sm font-medium">How customers choose it</legend>
            <div className="grid min-w-0 gap-2 sm:grid-cols-3">
              {(Object.keys(DISPLAY) as AttributeDisplay[]).map(k => { const D = DISPLAY[k]; const on = display === k; return (
                <label key={k} className={`relative flex min-w-0 cursor-pointer flex-col gap-1 rounded-xl border p-3 text-sm transition-colors ${on ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:border-primary/50'}`}>
                  <input type="radio" name="attr-display" className="sr-only" checked={on} onChange={() => { setDisplay(k); setTouched(true); }} />
                  <span className="flex items-center gap-2 font-semibold"><D.icon className={`h-4 w-4 ${on ? 'text-primary' : 'text-muted-foreground'}`} />{D.label}</span>
                  <span className="text-xs text-muted-foreground">{D.text}</span>
                  {k === recommended && name.trim() && <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary"><Sparkles className="h-3 w-3" />Recommended</span>}
                </label>); })}
            </div>
          </fieldset>
          {isNew && (
            <div className="min-w-0 space-y-1.5 text-sm">
              <label htmlFor="attr-values" className="font-medium">Values <span className="font-normal text-muted-foreground">(optional — you can add more later)</span></label>
              <Input id="attr-values" value={values} placeholder={display === 'swatch' ? 'Black, White, Silver' : '50 HP, 100 HP, 150 HP'} onChange={e => setValues(e.target.value)} />
              {staged.length > 0 && <div className="flex flex-wrap gap-2 pt-1">{staged.map(n => <span key={n} className="inline-flex max-w-full items-center gap-2 rounded-md border bg-secondary p-2 text-xs">{display === 'swatch' && <ColorField name={n} color={colorOf(n)} onChange={color => setColors(c => ({ ...c, [n.toLowerCase()]: color }))} />}<span className="min-w-0 truncate">{n}</span></span>)}</div>}
            </div>
          )}
          <div className="min-w-0 space-y-1.5 text-sm"><label htmlFor="attr-desc" className="font-medium">Description <span className="font-normal text-muted-foreground">(optional, only staff see it)</span></label><Textarea id="attr-desc" rows={2} maxLength={300} value={description} placeholder="e.g. Outboard engine power in horsepower" onChange={e => setDescription(e.target.value)} /></div>
          {!isNew && value.name !== name.trim() && name.trim() && <p className="rounded-lg bg-secondary p-3 text-xs text-muted-foreground">Products already using “{value.name}” keep their saved options under the old name until you edit them.</p>}
          <DialogFooter className="gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}><X className="h-4 w-4" />Cancel</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{isNew ? (staged.length ? `Create with ${staged.length} value${staged.length === 1 ? '' : 's'}` : 'Create Attribute') : 'Save Changes'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
