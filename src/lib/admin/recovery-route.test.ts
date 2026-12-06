import { describe, expect, it } from 'vitest';
import { recoveryRecipient } from './recovery-route';

const official = 'info@captainmarineuae.com';
describe('admin recovery delivery', () => {
  it('sends the owner link to the official inbox when the owner has no own email', () => expect(recoveryRecipient({ role: 'super_admin', email: 'd1@admin.captainmarine.local' }, official)).toBe(official));
  it('never sends a staff link to the shared official inbox', () => expect(recoveryRecipient({ role: 'staff', email: 'x@admin.captainmarine.local' }, official)).toBeNull());
  it('sends a staff link only to that person’s own email', () => expect(recoveryRecipient({ role: 'staff', email: 'Sam@Gmail.com' }, official)).toBe('sam@gmail.com'));
  it('prefers the owner’s own email over the shared inbox', () => expect(recoveryRecipient({ role: 'super_admin', email: 'owner@gmail.com' }, official)).toBe('owner@gmail.com'));
});
