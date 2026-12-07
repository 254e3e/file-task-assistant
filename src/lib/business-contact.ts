import { normalizeSocialUrl } from '../../public/storefront-chrome-config.js';
import { z } from 'zod';
// Defaults shared by the archived public contact adapters; saved settings take priority.
export const BUSINESS_CONTACT = {
  email: 'info@captainmarineuae.com',
  whatsapp: '0555538760',
  whatsappDigits: '971555538760',
  address: 'Dubai Maritime City\nShop No.: W100C\nWarehouse No.: W177\nDubai, United Arab Emirates\nPostal Code: 32111',
  public_url: 'https://captainmarineuae.com',
};

export const COMMUNICATION_DEFAULTS = {
  email_links_enabled: true,
  whatsapp_float_enabled: true,
  whatsapp_popup_enabled: true,
  whatsapp_popup_message: 'Need help choosing marine parts? Chat with Captain Marine on WhatsApp.',
  whatsapp_greeting: '',
  whatsapp_popup_title: 'Captain Marine',
  whatsapp_position: 'right' as 'right' | 'left',
};

export function whatsappDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits.startsWith('00') ? digits.slice(2) : digits.startsWith('0') ? `971${digits.slice(1)}` : digits;
}

/** Footer social links saved in the Contact setting; an empty link hides that icon. */
export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'youtube', 'tiktok', 'linkedin'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
const socialLink = z.preprocess(v => typeof v === 'string' && v.trim() ? (normalizeSocialUrl(v) || v) : v, z.string().trim().max(500).refine(v => !v || /^https:\/\/[^\s\\]+$/i.test(v), 'Use a full https:// link, or leave it empty.')).optional();

export const contactSettingsSchema = z.object({
  email: z.string().trim().email().max(200),
  owner_email: z.string().trim().email().max(200).optional(),
  whatsapp: z.string().trim().min(6).max(30).refine(v => /^[1-9]\d{7,14}$/.test(whatsappDigits(v)), 'Enter a valid WhatsApp number including country code, or a UAE local number.'),
  address: z.string().trim().min(5).max(1000),
  public_url: z.string().trim().max(300).refine(v => /^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(v), 'Use the public website HTTPS address without a page path.').optional(),
  email_links_enabled: z.boolean().optional(),
  whatsapp_float_enabled: z.boolean().optional(),
  whatsapp_popup_enabled: z.boolean().optional(),
  whatsapp_popup_message: z.string().trim().max(200).optional(),
  whatsapp_greeting: z.string().trim().max(300).optional(),
  whatsapp_popup_title: z.string().trim().max(60).optional(),
  whatsapp_position: z.enum(['right', 'left']).optional(),
  ...Object.fromEntries(SOCIAL_PLATFORMS.map(p => [p, socialLink])) as Record<SocialPlatform, typeof socialLink>,
}).passthrough();

const flag = (settings: Record<string, unknown>, key: keyof typeof COMMUNICATION_DEFAULTS) => typeof settings[key] === 'boolean' ? settings[key] as boolean : COMMUNICATION_DEFAULTS[key] as boolean;
const words = (settings: Record<string, unknown>, key: 'whatsapp_popup_message' | 'whatsapp_greeting') => typeof settings[key] === 'string' ? (settings[key] as string).trim() : COMMUNICATION_DEFAULTS[key];

/** WhatsApp chat link for the official number, with the optional greeting pre-filled. */
export function whatsappLink(digits: string, greeting = '') {
  return `https://wa.me/${digits}${greeting ? `?text=${encodeURIComponent(greeting)}` : ''}`;
}

export function resolveBusinessContact(settings: Record<string, unknown> = {}) {
  const email = typeof settings['email'] === 'string' && settings['email'] ? settings['email'] : BUSINESS_CONTACT.email;
  const whatsapp = typeof settings['whatsapp'] === 'string' && settings['whatsapp'] ? settings['whatsapp'] : BUSINESS_CONTACT.whatsapp;
  return {
    email,
    whatsapp,
    whatsappDigits: whatsappDigits(whatsapp),
    address: typeof settings['address'] === 'string' && settings['address'] ? settings['address'] : BUSINESS_CONTACT.address,
    public_url: typeof settings['public_url'] === 'string' && settings['public_url'] ? settings['public_url'] : BUSINESS_CONTACT.public_url,
    email_links_enabled: flag(settings, 'email_links_enabled'),
    whatsapp_float_enabled: flag(settings, 'whatsapp_float_enabled'),
    whatsapp_popup_enabled: flag(settings, 'whatsapp_popup_enabled'),
    whatsapp_popup_message: words(settings, 'whatsapp_popup_message') || COMMUNICATION_DEFAULTS.whatsapp_popup_message,
    whatsapp_greeting: words(settings, 'whatsapp_greeting'),
    whatsapp_popup_title: typeof settings['whatsapp_popup_title'] === 'string' && settings['whatsapp_popup_title'].trim() ? settings['whatsapp_popup_title'].trim() : COMMUNICATION_DEFAULTS.whatsapp_popup_title,
    whatsapp_position: settings['whatsapp_position'] === 'left' ? 'left' as const : 'right' as const,
  };
}