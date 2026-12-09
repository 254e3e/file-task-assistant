// The storefront top bar (WhatsApp, email, shipping message, quote, language) rendered once, identically,
// by the server document and by the archived SiteChrome header, so nothing is inserted or moved after load.
import { escapeHtml } from '@/lib/storefront-performance';

export type TopbarHeader = { shipping: string; whatsapp_label: string; quote_label: string; quote_link: string; show_topbar: boolean };
export type TopbarContact = { email: string; whatsappDigits: string };

const WA_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.4-.2Z"/></svg>';
const MAIL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/></svg>';
const FLAG = '<svg class="cm-tb-flag" viewBox="0 0 60 30" aria-hidden="true"><clipPath id="cmf"><path d="M0 0v30h60V0z"/></clipPath><g clip-path="url(#cmf)"><path d="M0 0v30h60V0z" fill="#012169"/><path d="M0 0l60 30m0-30L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30m0-30L0 30" stroke="#C8102E" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/></g></svg>';
const CHEVRON = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>';

const safeLink = (url: string) => (/^\/(?!\/)/.test(url) || /^https:\/\//i.test(url)) && !/[\u0000-\u0020\\]/.test(url) ? url : '/get-a-quote';

/** Inner HTML of `.top-inner`. */
export function topbarInnerHtml(h: TopbarHeader, c: TopbarContact): string {
  const wa = `https://wa.me/${c.whatsappDigits.replace(/\D/g, '')}`;
  return `<a class="cm-tb cm-tb-wa" href="${escapeHtml(wa)}" target="_blank" rel="noopener">${WA_ICON}<span>${escapeHtml(h.whatsapp_label)}</span></a>`
    + `<a class="cm-tb cm-tb-mail" href="mailto:${escapeHtml(c.email)}">${MAIL_ICON}<span>${escapeHtml(c.email)}</span></a>`
    + `<span class="cm-tb cm-tb-ship"><span>${escapeHtml(h.shipping)}</span></span>`
    + `<a class="cm-tb cm-tb-quote" href="${escapeHtml(safeLink(h.quote_link))}"><span>${escapeHtml(h.quote_label)}</span></a>`
    + `<span class="language">${FLAG}<select class="language-select" aria-label="Language"><option value="en" selected>English</option><option value="ar-AE">العربية (UAE)</option></select>${CHEVRON}</span>`;
}

/** Full header top: phone shipping line + desktop/tablet strip. */
export function topbarHtml(h: TopbarHeader, c: TopbarContact): string {
  if (!h.show_topbar) return '<div class="top-strip cm-topbar-ready" hidden style="display:none"><div class="store-container top-inner" data-cm-topbar="static"></div></div>';
  return `<div class="cm-mobile-hero-shipping">${escapeHtml(h.shipping)}</div><div class="top-strip cm-topbar-ready"><div class="store-container top-inner" data-cm-topbar="static">${topbarInnerHtml(h, c)}</div></div>`;
}
