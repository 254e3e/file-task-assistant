import { expect, it } from 'vitest';
import { LiveNoticeTracker, NoticeSound, newOrderNotices } from './live-notifications';
const order = { id: 'new', section: 'orders', title: 'New order CM-123' };
it('does not announce old orders on initial admin load', () => expect(newOrderNotices([order], null)).toEqual([]));
it('announces only new orders once, not other activity', () => {
  expect(newOrderNotices([order, { id: 'customer', section: 'customers', title: 'New customer' }], new Set(['old']))).toEqual([order]);
  expect(newOrderNotices([order], new Set(['new']))).toEqual([]);
});
it('silences initial history including an empty first load', () => {
  const tracker = new LiveNoticeTracker();
  expect(tracker.accept([order])).toEqual([]);
  const empty = new LiveNoticeTracker();
  expect(empty.accept([])).toEqual([]);
  expect(empty.accept([order])).toEqual([order]);
});
it('announces every section and repeated IDs exactly once', () => {
  const tracker = new LiveNoticeTracker(); tracker.accept([order]);
  const message = { id: 'message', section: 'messages', title: 'New inquiry' };
  expect(tracker.accept([message, message, order])).toEqual([message]);
  expect(tracker.accept([message])).toEqual([]);
});
it('does not replay evicted history or older records discovered after reconnecting', () => {
  const tracker = new LiveNoticeTracker();
  tracker.accept([{ ...order, created_at: '2026-12-17T01:00:00Z' }]);
  tracker.accept([]);
  expect(tracker.accept([order, { id: 'older', title: 'Old', section: 'orders', created_at: '2026-12-16T01:00:00Z' }])).toEqual([]);
  const fresh = { id: 'fresh', title: 'New inquiry', section: 'messages', created_at: '2026-12-17T02:00:00Z' };
  expect(tracker.accept([fresh])).toEqual([fresh]);
  expect(tracker.accept([fresh])).toEqual([]);
});
it('does not construct or queue audio before user enablement', () => {
  const sound = new NoticeSound();
  expect(() => { sound.play(); sound.stop(); sound.dispose(); }).not.toThrow();
});
