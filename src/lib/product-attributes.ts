import { z } from 'zod';

/** Global attributes live in the site setting below, so both hosting versions share them without new tables. */
export const ATTRIBUTES_SETTING = 'product_attributes';
export type AttributeDisplay = 'buttons' | 'dropdown' | 'swatch';
export type AttributeTerm = { id: string; name: string; color: string };
export type GlobalAttribute = { id: string; name: string; display: AttributeDisplay; terms: AttributeTerm[] };

const id = z.string().trim().min(1).max(60).regex(/^[\w-]+$/);
const term = z.object({ id, name: z.string().trim().min(1, 'Every value needs a name.').max(120), color: z.string().trim().regex(/^(#[0-9a-fA-F]{6})?$/, 'Use a colour like #1e3a8a.').default('') });
const attribute = z.object({ id, name: z.string().trim().min(1, 'Every attribute needs a name.').max(80), display: z.enum(['buttons', 'dropdown', 'swatch']).default('buttons'), terms: z.array(term).max(500) });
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
