import { expect, it } from 'vitest';
import { newOrderNotices } from './live-notifications';
const order = { id: 'new', section: 'orders', title: 'New order CM-123' };
it('does not announce old orders on initial admin load', () => expect(newOrderNotices([order], null)).toEqual([]));
it('announces only new orders once, not other activity', () => {
  expect(newOrderNotices([order, { id: 'customer', section: 'customers', title: 'New customer' }], new Set(['old']))).toEqual([order]);
  expect(newOrderNotices([order], new Set(['new']))).toEqual([]);
});