import { describe, expect, it } from 'vitest';
import { BUSINESS_CONTACT, resolveBusinessContact, contactSettingsSchema, whatsappLink } from './business-contact';
describe('official business contact routing', () => {
  it('uses the requested owner inbox', () => expect(BUSINESS_CONTACT.email).toBe('info@captainmarineuae.com'));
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
  it('opens WhatsApp chats at wa.me/971555538760', () => {
    expect(whatsappLink(resolveBusinessContact({}).whatsappDigits)).toBe('https://wa.me/971555538760');
    expect(whatsappLink('971555538760', 'Hi there')).toBe('https://wa.me/971555538760?text=Hi%20there');
  });
  it('shows the floating WhatsApp button and popup unless the admin turns them off', () => {
    const on = resolveBusinessContact({});
    expect([on.whatsapp_float_enabled, on.whatsapp_popup_enabled, on.email_links_enabled]).toEqual([true, true, true]);
    const off = resolveBusinessContact({ whatsapp_float_enabled: false, whatsapp_popup_enabled: false, email_links_enabled: false });
    expect([off.whatsapp_float_enabled, off.whatsapp_popup_enabled, off.email_links_enabled]).toEqual([false, false, false]);
  });
});

describe('WhatsApp button admin details', () => {
  it('defaults to bottom right with Captain Marine title', () => {
    const c = resolveBusinessContact({});
    expect(c.whatsapp_position).toBe('right');
    expect(c.whatsapp_popup_title).toBe('Captain Marine');
  });
  it('uses saved left position and title', () => {
    const c = resolveBusinessContact({ whatsapp_position: 'left', whatsapp_popup_title: 'Sales Team' });
    expect(c.whatsapp_position).toBe('left');
    expect(c.whatsapp_popup_title).toBe('Sales Team');
  });
});
