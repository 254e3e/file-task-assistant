import { z } from 'zod';

/** Global attributes live in the site setting below, so both hosting versions share them without new tables. */
export const ATTRIBUTES_SETTING = 'product_attributes';
export type AttributeDisplay = 'buttons' | 'dropdown' | 'swatch';
export type AttributeTerm = { id: string; name: string; color: string };
/** `label` is the optional name customers see (falls back to `name`); `description` is an admin-only note. */
export type GlobalAttribute = { id: string; name: string; label?: string; description?: string; display: AttributeDisplay; terms: AttributeTerm[] };

const id = z.string().trim().min(1).max(60).regex(/^[\w-]+$/);
const term = z.object({ id, name: z.string().trim().min(1, 'Every value needs a name.').max(120), color: z.string().trim().regex(/^(#[0-9a-fA-F]{6})?$/, 'Use a colour like #1e3a8a.').default('') });
const attribute = z.object({ id, name: z.string().trim().min(1, 'Every attribute needs a name.').max(80), label: z.string().trim().max(80).default(''), description: z.string().trim().max(300).default(''), display: z.enum(['buttons', 'dropdown', 'swatch']).default('buttons'), terms: z.array(term).max(500) });
export const attributesSchema = z.object({ attributes: z.array(attribute).max(300) }).superRefine((v, ctx) => {
  const names = new Set<string>(), ids = new Set<string>();
  for (const a of v.attributes) {
    const key = a.name.toLowerCase();
    if (names.has(key)) ctx.addIssue({ code: 'custom', message: `There are two attributes named "${a.name}".` });
    if (ids.has(a.id)) ctx.addIssue({ code: 'custom', message: 'Each attribute needs a different id.' });
    names.add(key); ids.add(a.id);
    const terms = new Set<string>();
    for (const t of a.terms) { const k = t.name.toLowerCase(); if (terms.has(k)) ctx.addIssue({ code: 'custom', message: `"${a.name}" has the value "${t.name}" twice.` }); terms.add(k); }
  }
});

/** Reads the saved setting; never throws. */
export function globalAttributes(value: unknown): GlobalAttribute[] {
  const parsed = attributesSchema.safeParse(value ?? { attributes: [] });
  return parsed.success ? (parsed.data.attributes as GlobalAttribute[]) : [];
}

export const findAttribute = (list: GlobalAttribute[], name: string) => list.find(a => a.name.toLowerCase() === name.trim().toLowerCase());

/** Name customers see on the product page. */
export const attributeLabel = (a: Pick<GlobalAttribute, 'name' | 'label'>) => (a.label ?? '').trim() || a.name;

/** Colour-like attribute names get colour swatches; everything else gets buttons. Only a suggestion — admins may change it. */
export function suggestDisplay(name: string): AttributeDisplay {
  return /\b(colou?rs?|shades?|finish(es)?)\b/i.test(name.trim()) ? 'swatch' : 'buttons';
}

/**
 * Splits typed values into separate values. Commas, new lines and "|" all separate values,
 * except when the text contains "|": then only "|" separates, so values like "1,200 lbs" stay whole.
 * Blank entries and repeated names (ignoring case) are dropped.
 */
export function splitValues(text: string): string[] {
  const parts = text.includes('|') ? text.split(/[|\n]/) : text.split(/[,\n]/);
  const seen = new Set<string>(), out: string[] = [];
  for (const raw of parts) { const v = raw.trim().replace(/\s+/g, ' '); const k = v.toLowerCase(); if (v && !seen.has(k)) { seen.add(k); out.push(v); } }
  return out;
}

const COLOURS: Record<string, string> = {
  black: '#111111', white: '#ffffff', silver: '#c0c0c0', grey: '#808080', gray: '#808080', red: '#dc2626', blue: '#2563eb', navy: '#1e3a8a', 'navy blue': '#1e3a8a',
  green: '#16a34a', yellow: '#facc15', orange: '#f97316', brown: '#8b5a2b', beige: '#e8dcc4', gold: '#d4af37', pink: '#ec4899', purple: '#7c3aed', teal: '#0d9488',
  chrome: '#dbe2e9', 'stainless steel': '#b4bcc2', bronze: '#a97142', copper: '#b87333', clear: '#f1f5f9', transparent: '#f1f5f9', ivory: '#fffff0', cream: '#fffdd0',
  'light blue': '#93c5fd', 'dark blue': '#1e3a8a', 'sky blue': '#38bdf8', 'dark grey': '#4b5563', 'dark gray': '#4b5563', 'light grey': '#d1d5db', 'light gray': '#d1d5db', 'dark green': '#166534', maroon: '#7f1d1d',
  'warm white': '#fff1cc', 'warm-white': '#fff1cc', 'cool white': '#f0f8ff', 'cool-white': '#f0f8ff',
};
/** Best-guess swatch colour for a colour name, e.g. "Navy Blue" -> #1e3a8a; empty when unknown. */
export function guessColor(name: string): string {
  const k = name.trim().toLowerCase();
  if (COLOURS[k]) return COLOURS[k];
  const last = k.split(/\s+/).at(-1) ?? '';
  return COLOURS[last] ?? '';
}

/** Customer-facing names keyed by lower-case attribute name, only for attributes with their own display name. */
export function attributeLabelMap(siteSettings: { key?: unknown; value?: unknown }[] | undefined): Map<string, string> {
  const raw = siteSettings?.find(s => s?.key === ATTRIBUTES_SETTING)?.value;
  return new Map(globalAttributes(raw).filter(a => (a.label ?? '').trim()).map(a => [a.name.toLowerCase(), attributeLabel(a)]));
}

const slugId = (v: string) => v.toLowerCase().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'value';
/** Attributes already used by products (imported or older per-product ones) appear in the global list, so the Attributes page and the editor show them; saving keeps them. */
export function withProductAttributes(globals: GlobalAttribute[], products: Record<string, any>[]): GlobalAttribute[] {
  const out = globals.map(g => ({ ...g, terms: [...g.terms] }));
  const add = (name: unknown, value: unknown, attrId?: unknown) => {
    const n = String(name ?? '').trim().slice(0, 80), v = String(value ?? '').trim().slice(0, 120);
    if (!n) return;
    let g = findAttribute(out, n);
    if (!g) { let gid = typeof attrId === 'string' && /^[\w-]{1,60}$/.test(attrId) ? attrId : 'attr-' + slugId(n); while (out.some(x => x.id === gid)) gid += '-1'; g = { id: gid, name: n, label: '', description: '', display: 'buttons', terms: [] }; out.push(g); }
    if (v && !g.terms.some(t => t.name.toLowerCase() === v.toLowerCase()) && g.terms.length < 500) { let tid = slugId(v); while (g.terms.some(t => t.id === tid)) tid += '-1'; g.terms.push({ id: tid, name: v, color: '' }); }
  };
  for (const p of products) {
    if (p?.['_deleted']) continue;
    for (const a of Array.isArray(p?.['product_attributes']) ? p['product_attributes'] : []) { add(a?.name, '', a?.id); for (const v of Array.isArray(a?.values) ? a.values : []) add(a?.name, v); }
    for (const r of Array.isArray(p?.['variations']) ? p['variations'] : []) for (const a of Array.isArray(r?.attributes) ? r.attributes : []) add(a?.name, a?.value);
  }
  return out;
}
