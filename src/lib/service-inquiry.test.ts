import { describe, expect, it } from 'vitest';
import { inquiryMessage, inquirySchema } from './service-inquiry';
const quote = { kind: 'quote', name: 'Test Customer', email: 'test@example.com', phone: '501234567', code: '+971', address: 'Dubai', message: 'Need a marine pump' };
describe('quote and service submissions', () => {
  it('retains quote identity and requirements for the admin inbox', () => {
    const row = inquiryMessage(quote);
    expect(row.email).toBe('test@example.com');
    expect(row.phone).toBe('+971 501234567');
    expect(row.message).toContain('Requirements: Need a marine pump');
  });
  it('requires service questionnaire and accepted terms before saving', () => {
    const service = { ...quote, kind: 'service', type: 'Warranty Claim', product: 'Pump', contact_pt: 'Online Store', details: 'Motor stopped', q1: 'Yes', q2: 'No', q3: 'Not Aware', q4: 'No', q5: 'Purchased from Captain Marine', accept: 'on' };
    expect(inquirySchema.safeParse(service).success).toBe(true);
    expect(inquirySchema.safeParse({ ...service, accept: '' }).success).toBe(false);
    expect(inquirySchema.safeParse({ ...service, q1: '' }).success).toBe(false);
    expect(inquiryMessage(service).subject).toBe('Warranty Claim — Test Customer');
  });
});