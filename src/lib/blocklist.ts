export type BlockKind = 'phone' | 'email';

/** Canonical phone form: digits only with country code (UAE 971 / Bangladesh 880 inferred from local formats). */
export function normalizePhone(input: string): string {
  let d = String(input ?? '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('971') || d.startsWith('880')) return d;
  if (d.length === 10 && d.startsWith('05')) return '971' + d.slice(1);
  if (d.length === 9 && d.startsWith('5')) return '971' + d;
  if (d.length === 11 && d.startsWith('01')) return '880' + d.slice(1);
  if (d.length === 10 && d.startsWith('1')) return '880' + d;
  return d;
}

/** Canonical email: lowercase, trimmed; Gmail dots and +tags removed. */
export function normalizeEmail(input: string): string {
  const e = String(input ?? '').trim().toLowerCase();
  const at = e.lastIndexOf('@');
  if (at < 1) return e;
  let local = e.slice(0, at);
  let domain = e.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  local = local.split('+')[0] ?? local;
  if (domain === 'gmail.com') local = local.replace(/\./g, '');
  return `${local}@${domain}`;
}

export function normalizeContact(kind: BlockKind, value: string) {
  return kind === 'phone' ? normalizePhone(value) : normalizeEmail(value);
}

export function isBlockActive(entry: { active: boolean; expires_at: string | null }, now = new Date()) {
  return entry.active && (!entry.expires_at || new Date(entry.expires_at) > now);
}

export function blockedCheckoutMessage(publicReason: string) {
  const reason = publicReason.trim();
  return `We're sorry, we can't process this order.${reason ? ` Reason: ${reason}` : ''} Please contact our support team if you think this is a mistake.`;
}
