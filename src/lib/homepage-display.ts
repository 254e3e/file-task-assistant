// One place that says which stored switch puts an item on the homepage.
// The Homepage Display page and the product/category edit forms read and write these same fields.
type Row = { id: string; name?: string; parent_id?: string | null; sort_order?: number; top_order?: number; top_enabled?: boolean; show_on_home?: boolean; featured?: boolean; [k: string]: unknown };

export const HOME_DISPLAY_AREAS = ['top', 'main', 'products'] as const;
export type HomeDisplayArea = (typeof HOME_DISPLAY_AREAS)[number];
export const HOME_DISPLAY_FIELD = { top: 'top_enabled', main: 'show_on_home', products: 'featured' } as const;
export const HOME_DISPLAY_KIND = { top: 'categories', main: 'categories', products: 'products' } as const;

/** Same rule as the storefront Top Categories row: unset subcategories count as on. */
export const inTopCategories = (c: Row) => c.top_enabled ?? Boolean(c.parent_id);
/** Main categories are top-level categories with "Show on home page" on. */
export const inMainCategories = (c: Row) => !c.parent_id && c.show_on_home === true;

export function homeDisplayLists<C extends Row, P extends Row>(categories: C[], products: P[]) {
  const order = (c: Row) => c.sort_order ?? 0;
  return {
    top: categories.filter(inTopCategories).sort((a, b) => (a.top_order ?? order(a)) - (b.top_order ?? order(b))),
    main: categories.filter(inMainCategories).sort((a, b) => order(a) - order(b)),
    products: products.filter(p => p.featured === true).sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''))),
  };
}
