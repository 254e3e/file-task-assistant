import { describe, expect, it } from 'vitest';
import { inquiryType, inquiryStatus } from './inquiries';
describe('customer inquiries', () => {
  it('identifies quotation, warranty and service form submissions', () => {
    expect(inquiryType('Quote Request — Ali')).toBe('quote');
    expect(inquiryType('Warranty Claim — Ali')).toBe('warranty');
    expect(inquiryType('Service Request — Ali')).toBe('service');
  });
  it('treats other contact form subjects as general contact', () => expect(inquiryType('Opening hours?')).toBe('contact'));
  it('new submissions start as New and saved statuses are kept', () => {
    expect(inquiryStatus(undefined, false)).toBe('new');
    expect(inquiryStatus('completed', false)).toBe('completed');
    expect(inquiryStatus('bogus', true)).toBe('in_progress');
  });
});
