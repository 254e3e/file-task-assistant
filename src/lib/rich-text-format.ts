/** Browser-safe helpers for formatted descriptions (the cleaning itself is server-side in rich-text.ts). */
export const looksLikeHtml = (value: string) => /<\/?(p|h[1-6]|ul|ol|li|strong|em|b|i|u|s|a|br|table|blockquote|span|mark|hr|div)\b[^>]*>/i.test(value);

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Converts older plain-text descriptions into paragraphs so the editor can open them. */
export function plainToHtml(text: string): string {
  if (looksLikeHtml(text)) return text;
  return text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`).join('');
}
