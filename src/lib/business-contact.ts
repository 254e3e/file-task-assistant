import { z } from 'zod';
// Defaults shared by the archived public contact adapters; saved settings take priority.
export const BUSINESS_CONTACT = {
  email: 'captainmarinedmc@gmail.com',
  whatsapp: '0555538760',
  whatsappDigits: '971555538760',
  address: 'Dubai Maritime City\nShop No.: W100C\nWarehouse No.: W177\nDubai, United Arab Emirates\nPostal Code: 32111',
  public_url: 'https://captainmarineuae.com',
};

export function whatsappDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits.startsWith('00') ? digits.slice(2) : digits.startsWith('0') ? `971${digits.slice(1)}` : digits;
}

export const contactSettingsSchema = z.object({
  email: z.string().trim().email().max(200),
  owner_email: z.string().trim().email().max(200).optional(),
  whatsapp: z.string().trim().min(6).max(30).refine(v => /^[1-9]\d{7,14}$/.test(whatsappDigits(v)), 'Enter a valid WhatsApp number including country code, or a UAE local number.'),
  address: z.string().trim().min(5).max(1000),
  public_url: z.string().trim().max(300).refine(v => /^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(v), 'Use the public website HTTPS address without a page path.').optional(),
}).passthrough();

export function resolveBusinessContact(settings: Record<string, unknown> = {}) {
  const email = typeof settings['email'] === 'string' && settings['email'] ? settings['email'] : BUSINESS_CONTACT.email;
  const whatsapp = typeof settings['whatsapp'] === 'string' && settings['whatsapp'] ? settings['whatsapp'] : BUSINESS_CONTACT.whatsapp;
  return {
    email,
    whatsapp,
    whatsappDigits: whatsappDigits(whatsapp),
    address: typeof settings['address'] === 'string' && settings['address'] ? settings['address'] : BUSINESS_CONTACT.address,
    public_url: typeof settings['public_url'] === 'string' && settings['public_url'] ? settings['public_url'] : BUSINESS_CONTACT.public_url,
  };
}