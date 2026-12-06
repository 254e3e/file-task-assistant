import type { QueryClient } from '@tanstack/react-query';

// Admin catalog writes update the cached ['admin','catalog'] list at once and refresh it in the background,
// so dialogs close immediately instead of waiting for the whole catalog to download again.
export const CATALOG_KEY = ['admin', 'catalog'] as const;
type Row = Record<string, any>;
type CachedCatalog = { categories: Row[]; products: Row[]; brands: Row[]; settings: Record<string, any> };
export type CatalogListKind = 'products' | 'categories' | 'brands';

export function withoutIds<T extends Row>(rows: T[], ids: Iterable<string>): T[] {
  const drop = new Set(ids);
  return rows.filter((r) => !drop.has(String(r['id'])));
}

export function withItem<T extends Row>(rows: T[], item: Row): T[] {
  const id = String(item['id'] ?? '');
  const at = rows.findIndex((r) => String(r['id']) === id);
  if (at < 0) return [...rows, item as T];
  const next = rows.slice();
  next[at] = { ...rows[at], ...item } as T;
  return next;
}

export function removeFromCatalog(qc: QueryClient, kind: CatalogListKind, ids: Iterable<string>) {
  const list = [...ids];
  qc.setQueryData<CachedCatalog>(CATALOG_KEY, (old) => (old ? { ...old, [kind]: withoutIds(old[kind], list) } : old));
}

export function upsertInCatalog(qc: QueryClient, kind: CatalogListKind | 'site_settings', item: Row | undefined) {
  if (!item) return;
  qc.setQueryData<CachedCatalog>(CATALOG_KEY, (old) => {
    if (!old) return old;
    if (kind === 'site_settings') return { ...old, settings: { ...old.settings, [String(item['key'])]: item['value'] } };
    return { ...old, [kind]: withItem(old[kind], item) };
  });
}

/** Background refresh of only the lists a change touches; never awaited by the UI. */
export function refreshLater(qc: QueryClient, ...keys: readonly unknown[][]) {
  for (const queryKey of keys.length ? keys : [[...CATALOG_KEY]]) void qc.invalidateQueries({ queryKey });
}
