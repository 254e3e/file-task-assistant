import { z } from 'zod';

/** One numbered specification row; the number is its position, never stored. */
export type SpecRow = { label: string; value: string };

/** Reads older "Label: Value" lines into rows. Lines without a colon keep their text as the value. */
export function parseSpecText(text: unknown): SpecRow[] {
  return String(text ?? '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
    const at = line.indexOf(':');
    return at > 0 && at < 80 ? { label: line.slice(0, at).trim(), value: line.slice(at + 1).trim() } : { label: '', value: line };
  });
}

export function productSpecRows(product: Record<string, any> | null | undefined): SpecRow[] {
  const rows = product?.['spec_rows'];
  if (Array.isArray(rows)) return rows.map((r: any) => ({ label: String(r?.label ?? ''), value: String(r?.value ?? '') })).filter(r => r.label || r.value);
  return parseSpecText(product?.['specifications']);
}

const rowSchema = z.object({ label: z.string().trim().max(200).default(''), value: z.string().trim().max(2000).default('') });
export function validateSpecRows(raw: unknown): SpecRow[] {
  return z.array(rowSchema).max(300).parse(raw ?? []).filter(r => r.label || r.value);
}

export const specRowsToText = (rows: SpecRow[]) => rows.map(r => (r.label ? `${r.label}: ${r.value}` : r.value)).join('\n');
