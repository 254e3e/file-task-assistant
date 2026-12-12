export type LiveNotice = { id: string; section: string; title: string };
export function newOrderNotices(rows: LiveNotice[], seen: Set<string> | null) {
  return seen === null ? [] : rows.filter(row => !seen.has(row.id) && row.section === 'orders' && /^New order\b/i.test(row.title));
}