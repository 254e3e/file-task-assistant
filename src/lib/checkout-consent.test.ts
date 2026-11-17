import { describe, expect, it } from 'vitest';
import { checkoutConsentSchema } from './checkout-consent';

describe('customer checkout privacy acceptance', () => {
  it('blocks an unchecked or missing privacy checkbox', () => {
    expect(checkoutConsentSchema.safeParse({ privacy_accepted: false }).success).toBe(false);
    expect(checkoutConsentSchema.safeParse({}).success).toBe(false);
  });
  it('allows checkout only with explicit true acceptance', () => {
    expect(checkoutConsentSchema.safeParse({ privacy_accepted: true }).success).toBe(true);
    expect(checkoutConsentSchema.safeParse({ privacy_accepted: 'true' }).success).toBe(false);
  });
});