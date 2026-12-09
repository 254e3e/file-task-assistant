/** Preserve valid existing page URLs; reject non-finite and fractional input. */
export function catalogPage(value: string | null) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}