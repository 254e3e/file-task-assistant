export type CatalogRecord = Record<string, any> & { id: string };
/** Descendants follow a trashed parent; restoring a child restores its stored ancestors. */
export function catalogTrashIds(records: CatalogRecord[], selected: string[], action: 'trash' | 'restore', categories: boolean) {
  const ids = new Set(selected);
  if (categories) for (let grew = true; grew;) {
    grew = false;
    for (const r of records) {
      const parent = String(r['parent_id'] || '');
      const add = action === 'trash' ? parent && ids.has(parent) ? r.id : '' : ids.has(r.id) && parent ? parent : '';
      if (add && !ids.has(add)) { ids.add(add); grew = true; }
    }
  }
  return records.filter(r => ids.has(r.id));
}
export function catalogTrashTransition(record: CatalogRecord, action: 'trash' | 'restore', at: string): CatalogRecord {
  const next = { ...record };
  if (action === 'trash') { next['_deleted'] = true; next['_trashed_at'] = record['_trashed_at'] || at; }
  else { delete next['_deleted']; delete next['_trashed_at']; }
  return next;
}