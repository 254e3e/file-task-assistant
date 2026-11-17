import { describe, expect, it } from 'vitest';
import { BUSINESS_CONTACT, resolveBusinessContact, contactSettingsSchema } from './business-contact';
describe('official business contact routing', () => {
  it('uses the requested owner inbox', () => expect(BUSINESS_CONTACT.email).toBe('captainmarinedmc@gmail.com'));
  it('routes the local WhatsApp number internationally', () => {
    expect(BUSINESS_CONTACT.whatsapp).toBe('0555538760');
    expect(BUSINESS_CONTACT.whatsappDigits).toBe('971555538760');
  });
  it('retains the supplied shop, warehouse and postal code', () => {
    expect(BUSINESS_CONTACT.address.split('\n')).toEqual(['Dubai Maritime City','Shop No.: W100C','Warehouse No.: W177','Dubai, United Arab Emirates','Postal Code: 32111']);
  });
  it('uses saved admin contact settings instead of defaults', () => {
    const contact = resolveBusinessContact({email:'updated@example.com', whatsapp:'0501234567', address:'Updated office address'});
    expect(contact.email).toBe('updated@example.com');
    expect(contact.whatsappDigits).toBe('971501234567');
    expect(contact.address).toBe('Updated office address');
  });
  it('normalizes international numbers without assuming UAE for foreign numbers', () => {
    expect(resolveBusinessContact({whatsapp:'+8801828525386'}).whatsappDigits).toBe('8801828525386');
    expect(resolveBusinessContact({whatsapp:'00971555538760'}).whatsappDigits).toBe('971555538760');
  });
  it('rejects malformed email recipients and public website origins', () => {
    expect(contactSettingsSchema.safeParse({...BUSINESS_CONTACT,email:'not-an-email'}).success).toBe(false);
    expect(contactSettingsSchema.safeParse({...BUSINESS_CONTACT,public_url:'javascript:alert(1)'}).success).toBe(false);
    expect(contactSettingsSchema.safeParse({...BUSINESS_CONTACT,public_url:'https://captainmarineuae.com'}).success).toBe(true);
  });
});