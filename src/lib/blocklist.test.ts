import { describe, it, expect } from 'vitest';
import { normalizePhone, normalizeEmail, isBlockActive, blockedCheckoutMessage } from './blocklist';

describe('blocklist normalisation', () => {
  it('treats UAE local, +971 and 00971 formats as the same number', () => {
    const forms = ['050 123 4567', '+971 50 123 4567', '00971501234567', '501234567'];
    expect(new Set(forms.map(normalizePhone))).toEqual(new Set(['971501234567']));
  });
  it('treats Bangladesh local and +880 formats as the same number', () => {
    expect(normalizePhone('01828-525386')).toBe('8801828525386');
    expect(normalizePhone('+8801828525386')).toBe('8801828525386');
  });
  it('ignores case, Gmail dots and +tags in emails', () => {
    expect(normalizeEmail(' John.Doe+shop@Gmail.com ')).toBe('johndoe@gmail.com');
    expect(normalizeEmail('a+x@company.ae')).toBe('a@company.ae');
  });
  it('temporary block stops applying after its expiry date', () => {
    const now = new Date('2026-11-12T00:00:00Z');
    expect(isBlockActive({ active: true, expires_at: '2026-11-11T00:00:00Z' }, now)).toBe(false);
    expect(isBlockActive({ active: true, expires_at: '2026-12-01T00:00:00Z' }, now)).toBe(true);
    expect(isBlockActive({ active: true, expires_at: null }, now)).toBe(true);
    expect(isBlockActive({ active: false, expires_at: null }, now)).toBe(false);
  });
  it('customer message shows only the public reason', () => {
    expect(blockedCheckoutMessage('Previous fraudulent orders.')).toContain('Reason: Previous fraudulent orders.');
  });
});
