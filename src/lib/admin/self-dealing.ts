import { normalizeEmail, normalizePhone } from '@/lib/blocklist';

/** Contact details that identify one person (a staff member or a buyer). */
export type Identity = { ids: string[]; emails: string[]; phones: string[] };

const clean = (i: Partial<Identity>) => ({
  ids: new Set((i.ids ?? []).filter(Boolean)),
  emails: new Set((i.emails ?? []).map((e) => normalizeEmail(String(e))).filter(Boolean)),
  phones: new Set((i.phones ?? []).map((p) => normalizePhone(String(p))).filter((p) => p.length >= 6)),
});

/** True when the two identities share an account, email or phone number. */
export function sameIdentity(a: Partial<Identity>, b: Partial<Identity>): boolean {
  const x = clean(a), y = clean(b);
  return [...x.ids].some((v) => y.ids.has(v)) || [...x.emails].some((v) => y.emails.has(v)) || [...x.phones].some((v) => y.phones.has(v));
}

/** The buyer identity recorded on an order. */
export function orderIdentity(order: { user_id?: string | null; billing?: any; shipping_address?: any }): Identity {
  return {
    ids: order.user_id ? [order.user_id] : [],
    emails: [order.billing?.email, order.shipping_address?.email].filter(Boolean),
    phones: [order.billing?.phone, order.shipping_address?.phone].filter(Boolean),
  };
}

/** Checkout reasons a staff buyer's order is refused: staff cannot discount their own orders. */
export function staffCheckoutProblem(isStaffBuyer: boolean, order: { discount: number; items: { price: number }[] }): string | null {
  if (!isStaffBuyer) return null;
  if (order.discount > 0) return 'Coupons cannot be used on orders placed by store staff.';
  if (order.items.some((i) => !(Number(i.price) > 0))) return 'This item needs a price before store staff can order it.';
  return null;
}
