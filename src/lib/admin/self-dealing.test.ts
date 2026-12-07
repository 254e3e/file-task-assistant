import { describe, expect, it } from 'vitest';
import { orderIdentity, sameIdentity, staffCheckoutProblem } from './self-dealing';

describe('staff self-dealing rules', () => {
  const staff = { ids: ['u1'], emails: ['Staff@Shop.com'], phones: ['+971 50 123 4567'] };
  it('recognises a staff member\'s own order by account, email or phone', () => {
    expect(sameIdentity(staff, orderIdentity({ user_id: 'u1' }))).toBe(true);
    expect(sameIdentity(staff, orderIdentity({ billing: { email: 'staff@shop.com' } }))).toBe(true);
    expect(sameIdentity(staff, orderIdentity({ billing: { phone: '971501234567' } }))).toBe(true);
  });
  it('does not treat a customer order as the staff member\'s own', () => {
    expect(sameIdentity(staff, orderIdentity({ user_id: 'c9', billing: { email: 'buyer@mail.com', phone: '0559999999' } }))).toBe(false);
  });
  it('refuses coupons on staff orders', () => {
    expect(staffCheckoutProblem(true, { discount: 10, items: [{ price: 5 }] })).toMatch(/Coupons/);
  });
  it('refuses zero-priced items on staff orders', () => {
    expect(staffCheckoutProblem(true, { discount: 0, items: [{ price: 0 }] })).toMatch(/price/);
  });
  it('leaves customer orders unchanged', () => {
    expect(staffCheckoutProblem(false, { discount: 10, items: [{ price: 0 }] })).toBeNull();
  });
});
