import { FilterXSS } from 'xss';
import { looksLikeHtml } from './rich-text-format';
export { looksLikeHtml, plainToHtml } from './rich-text-format';

/** Formatting the product editors may store; everything else (scripts, events, images, iframes, unknown styles) is removed. */
const align = ['style'];
const filter = new FilterXSS({
  whiteList: {
    p: align, h1: align, h2: align, h3: align, h4: align, blockquote: align, li: align, br: [], hr: [],
    strong: [], b: [], em: [], i: [], u: [], s: [], del: [], strike: [], sub: [], sup: [], code: [],
    ul: [], ol: ['start'], a: ['href', 'target', 'rel'], span: ['style'], mark: ['style', 'data-color'],
    table: [], thead: [], tbody: [], tr: [], colgroup: [], col: ['style'], th: ['colspan', 'rowspan', 'style'], td: ['colspan', 'rowspan', 'style'],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template'],
  css: { whiteList: { color: true, 'background-color': true, 'text-align': true, width: true, 'min-width': true } },
  onTagAttr(tag, name, value) {
    if (tag === 'a' && name === 'href') return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(value.trim()) ? `href="${value.trim().replace(/"/g, '&quot;')}"` : '';
    if (tag === 'a' && name === 'target') return value === '_blank' ? 'target="_blank"' : '';
    if (tag === 'a' && name === 'rel') return 'rel="noopener noreferrer nofollow"';
    if ((name === 'colspan' || name === 'rowspan' || name === 'start') && !/^\d{1,3}$/.test(value)) return '';
    return undefined;
  },
});

export const MAX_RICH_TEXT = 60000;
/** Server-side cleaning for saved descriptions. Plain text (older products) is kept as it is. */
export function sanitizeRichText(value: unknown): string {
  const text = String(value ?? '').slice(0, MAX_RICH_TEXT).trim();
  if (!looksLikeHtml(text)) return text;
  const clean = filter.process(text).trim().replace(/(<p>(\s|<br>)*<\/p>)+$/, '');
  return /^<p>\s*<\/p>$/.test(clean) ? '' : clean;
}

